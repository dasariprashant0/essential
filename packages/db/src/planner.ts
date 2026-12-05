// The planner: make the OS match what should be booked (docs/architecture/overview.md#the-scheduling-pipeline).
// Idempotent: a second run with nothing changed books and cancels nothing.

import {
  addDays,
  assignRequestCodes,
  diffAlarms,
  instantToLocal,
  nextNag,
  nextOccurrence,
  parseAlertKey,
  planAlerts,
  toIso,
  toRequests,
  type AlarmDiff,
  type AlarmRequest,
  type AlarmsPort,
  type LocalTime,
  type PlannedAlert,
} from '@munshi/core';
import { and, eq, inArray, like } from 'drizzle-orm';

import type { Db, WriteContext } from './client';
import { addLogEntry, answeredOccurrences, getItem, liveItems, type Item, type LogEntry } from './items';
import { alerts, fireLog, items } from './schema';
import type { NewRow } from './write';

type Reason = 'boot' | 'update' | 'time_change' | 'watchdog' | 'user' | 'planner';

export type PlannerOptions = {
  now: number;
  windowDays?: number;
  defaultAt?: LocalTime;
  reason?: Reason;
  /** Notification text for an alert. Screens pass localised text; the default is the item title. */
  text?: (item: Item, alert: PlannedAlert) => { title: string; body: string };
};

const defaultText = (item: Item) => ({ title: item.title, body: '' });

function recordBooked(db: Db, booked: AlarmRequest[], cancelled: AlarmRequest[], at: string, reason: Reason) {
  db.transaction((tx) => {
    for (const a of cancelled) {
      tx.update(alerts).set({ state: 'cancelled' }).where(eq(alerts.key, a.key)).run();
      tx.insert(fireLog).values({ alertKey: a.key, event: 'cancelled', at, reason }).run();
    }
    for (const a of booked) {
      const { occurrenceOn } = parseAlertKey(a.key);
      const row = {
        itemId: a.itemId,
        occurrenceOn,
        fireAt: a.fireAt,
        level: a.level,
        osRequestCode: a.requestCode,
        state: 'booked' as const,
        bookedAt: at,
      };
      tx.insert(alerts)
        .values({ key: a.key, ...row })
        .onConflictDoUpdate({ target: alerts.key, set: { ...row, firedAt: null, acknowledgedAt: null } })
        .run();
      tx.insert(fireLog).values({ alertKey: a.key, event: 'booked', at, reason }).run();
    }
  });
}

/** Cancels first, then books, so a request code freed by a cancel can be reused safely. */
async function apply(port: AlarmsPort, diff: AlarmDiff) {
  for (const a of diff.cancel) await port.cancel(a.requestCode);
  for (const a of diff.book) await port.book(a);
}

export async function runPlanner(db: Db, port: AlarmsPort, options: PlannerOptions): Promise<AlarmDiff> {
  const at = toIso(options.now);
  const reason = options.reason ?? 'planner';
  const text = options.text ?? defaultText;
  const live = liveItems(db);
  const liveIds = new Set(live.map((i) => i.id));
  const answered = answeredOccurrences(db, liveIds);
  const byId = new Map(live.map((i) => [i.id, i]));

  const planned = live
    .flatMap((item) =>
      planAlerts(item, { now: options.now, windowDays: options.windowDays, defaultAt: options.defaultAt }),
    )
    .filter((a) => !answered.has(`${a.itemId}:${a.occurrenceOn}`));
  const booked = await port.list();
  const requests = toRequests(planned, (a) => text(byId.get(a.itemId)!, a), booked);
  const diff = diffAlarms(requests, booked, liveIds);
  // A nag chain kept for a live item still stops once its occurrence is answered.
  const isAnswered = (a: AlarmRequest) => answered.has(`${a.itemId}:${parseAlertKey(a.key).occurrenceOn}`);
  diff.cancel.push(...diff.keep.filter(isAnswered));
  diff.keep = diff.keep.filter((a) => !isAnswered(a));

  await apply(port, diff);
  recordBooked(db, diff.book, diff.cancel, at, reason);

  // next_due_on is derived on each device, so it is written without an HLC bump or change log entry.
  for (const item of live) {
    const next = nextOpenOccurrence(item, instantToLocal(options.now, item.schedule.tz).date, answered);
    if (next !== item.nextDueOn) db.update(items).set({ nextDueOn: next }).where(eq(items.id, item.id)).run();
  }
  return diff;
}

/** First occurrence on or after `from` that no log entry has answered. */
function nextOpenOccurrence(item: Item, from: string, answered: Set<string>): string | null {
  let cursor = from;
  for (let i = 0; i < 400; i++) {
    const occ = nextOccurrence(item.schedule, cursor);
    if (!occ) return null;
    if (!answered.has(`${item.id}:${occ.on}`)) return occ.on;
    cursor = addDays(occ.on, 1);
  }
  return null;
}

/**
 * The OS reported an alarm firing. Records it and, for a nag whose occurrence is still open, books the
 * next repeat (nags are chained one-shots).
 */
export async function handleFired(
  db: Db,
  port: AlarmsPort,
  fired: { key: string; firedAt: number },
  now: number,
  text: NonNullable<PlannerOptions['text']> = defaultText,
): Promise<AlarmRequest | undefined> {
  const row = db.select().from(alerts).where(eq(alerts.key, fired.key)).get();
  const at = toIso(now);
  db.transaction((tx) => {
    tx.update(alerts)
      .set({ state: 'fired', firedAt: toIso(fired.firedAt) })
      .where(eq(alerts.key, fired.key))
      .run();
    const lateMs = row ? fired.firedAt - Date.parse(row.fireAt) : null;
    tx.insert(fireLog)
      .values({ alertKey: fired.key, event: 'fired', at: toIso(fired.firedAt), lateMs })
      .run();
  });
  if (!row || row.level !== 'nag') return undefined;

  const { itemId, occurrenceOn, ruleIndex } = parseAlertKey(fired.key);
  const item = getItem(db, itemId);
  if (!item || item.deletedAt || item.status !== 'active') return undefined;
  if (answeredOccurrences(db, new Set([itemId])).has(`${itemId}:${occurrenceOn}`)) return undefined;
  const rule = item.alertRules[ruleIndex];
  if (!rule) return undefined;
  // Chain from the first fire of the series so the cadence doesn't drift and nag numbers stay absolute.
  const baseKey = `${itemId}:${occurrenceOn}:${ruleIndex}`;
  const base = db.select().from(alerts).where(eq(alerts.key, baseKey)).get() ?? row;
  const next = nextNag({ key: baseKey, fireAt: base.fireAt }, rule, item.schedule.tz, now);
  if (!next) return undefined;
  const booked = await port.list();
  const code = assignRequestCodes([next.key], booked).get(next.key)!;
  const words = text(item, {
    key: next.key,
    itemId,
    occurrenceOn,
    ruleIndex,
    fireAt: next.fireAt,
    level: 'nag',
  });
  const request: AlarmRequest = {
    key: next.key,
    requestCode: code,
    fireAt: next.fireAt,
    level: 'nag',
    title: words.title,
    body: words.body,
    itemId,
  };
  await port.book(request);
  recordBooked(db, [request], [], at, 'planner');
  return request;
}

/**
 * Answers an occurrence (Mark done, Mark paid, check-in): writes the log entry and cancels every alarm still
 * booked for that occurrence, including nag repeats.
 */
export async function answerOccurrence(
  db: Db,
  ctx: WriteContext,
  port: AlarmsPort,
  entry: NewRow<'log_entries'> & { itemId: string; occurrenceOn: string },
): Promise<{ entry: LogEntry; cancelled: AlarmRequest[] }> {
  const logged = addLogEntry(db, ctx, entry);
  const prefix = `${entry.itemId}:${entry.occurrenceOn}:`;
  const cancelled = (await port.list()).filter((a) => a.key.startsWith(prefix));
  for (const a of cancelled) await port.cancel(a.requestCode);
  const at = toIso(ctx.now());
  db.transaction((tx) => {
    tx.update(alerts)
      .set({ state: 'acknowledged', acknowledgedAt: at })
      .where(and(like(alerts.key, `${prefix}%`), inArray(alerts.state, ['fired'])))
      .run();
    for (const a of cancelled) {
      tx.update(alerts).set({ state: 'cancelled' }).where(eq(alerts.key, a.key)).run();
      tx.insert(fireLog).values({ alertKey: a.key, event: 'cancelled', at, reason: 'user' }).run();
    }
  });
  return { entry: logged, cancelled };
}
