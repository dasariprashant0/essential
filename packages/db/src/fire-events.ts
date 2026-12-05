// Turns what the alarms module reports (fires, Stop, Mark done, missed while off) into db writes.
// Called by the app shell on open, on resume and on each live event (docs/architecture/alarms.md).
import { parseAlertKey, toIso, type AlarmsPort } from '@munshi/core';
import { asc, eq } from 'drizzle-orm';

import type { Db, WriteContext } from './client';
import { answerOccurrence, handleFired, type PlannerOptions } from './planner';
import { alerts, fireLog } from './schema';

/** Mirrors FireEvent in @munshi/alarms, so db doesn't depend on the native package. */
export type AlarmEvent = {
  key: string;
  action: 'fired' | 'done' | 'dismissed' | 'timeout' | 'missed';
  at: number;
  firedAt: number;
};

const isAlertKey = (key: string) => {
  try {
    parseAlertKey(key);
    return true;
  } catch {
    return false;
  }
};

export async function applyAlarmEvents(
  db: Db,
  ctx: WriteContext,
  port: AlarmsPort,
  events: AlarmEvent[],
  text?: NonNullable<PlannerOptions['text']>,
): Promise<void> {
  for (const e of events) {
    if (!isAlertKey(e.key)) continue; // test alarms and anything foreign
    switch (e.action) {
      case 'fired':
        await handleFired(db, port, { key: e.key, firedAt: e.firedAt }, ctx.now(), text);
        break;
      case 'done': {
        const { itemId, occurrenceOn } = parseAlertKey(e.key);
        await answerOccurrence(db, ctx, port, {
          itemId,
          occurrenceOn,
          occurredAt: toIso(e.at),
          kind: 'done',
        });
        break;
      }
      case 'dismissed':
        db.transaction((tx) => {
          tx.update(alerts)
            .set({ state: 'acknowledged', acknowledgedAt: toIso(e.at) })
            .where(eq(alerts.key, e.key))
            .run();
          tx.insert(fireLog)
            .values({ alertKey: e.key, event: 'acknowledged', at: toIso(e.at), reason: 'user' })
            .run();
        });
        break;
      case 'missed':
        db.transaction((tx) => {
          tx.update(alerts).set({ state: 'missed' }).where(eq(alerts.key, e.key)).run();
          tx.insert(fireLog)
            .values({ alertKey: e.key, event: 'missed_detected', at: toIso(e.at), reason: 'boot' })
            .run();
        });
        break;
      case 'timeout':
        break;
    }
  }
}

/** Alerts that didn't fire because the phone was off or the app was stopped, not yet seen by the user. */
export function missedAlerts(db: Db): { key: string; itemId: string; fireAt: string }[] {
  return db
    .select({ key: alerts.key, itemId: alerts.itemId, fireAt: alerts.fireAt })
    .from(alerts)
    .where(eq(alerts.state, 'missed'))
    .orderBy(asc(alerts.fireAt))
    .all();
}

/** The user saw the missed list; it stays in the fire log. */
export function acknowledgeMissed(db: Db, at: string): void {
  const missed = missedAlerts(db);
  db.transaction((tx) => {
    for (const a of missed) {
      tx.update(alerts).set({ state: 'acknowledged', acknowledgedAt: at }).where(eq(alerts.key, a.key)).run();
      tx.insert(fireLog).values({ alertKey: a.key, event: 'acknowledged', at, reason: 'user' }).run();
    }
  });
}
