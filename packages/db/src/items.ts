import { instantToLocal, nextOccurrence, type ItemDraft, type LocalDate } from '@munshi/core';
import { and, asc, eq, isNull } from 'drizzle-orm';

import type { Db, WriteContext } from './client';
import { items, logEntries, logKinds } from './schema';
import { insertRow, softDelete, updateRow, type NewRow, type Row } from './write';

export type Item = Row<'items'>;
export type LogEntry = Row<'log_entries'>;
export type LogKind = (typeof logKinds)[number];

/** Log kinds that answer an occurrence, so its remaining alerts stop. */
export const CLOSING_KINDS: ReadonlySet<LogKind> = new Set<LogKind>([
  'done',
  'paid',
  'received',
  'came',
  'half_day',
  'leave',
  'holiday',
  'delivered',
  'skipped',
  'taken',
  'renewed',
]);

const today = (ctx: WriteContext, tz: string): LocalDate => instantToLocal(ctx.now(), tz).date;

const dueOn = (draft: Pick<ItemDraft, 'schedule'>, from: LocalDate) =>
  nextOccurrence(draft.schedule, from)?.on ?? null;

export function createItem(db: Db, ctx: WriteContext, draft: ItemDraft & { notes?: string | null }): Item {
  return insertRow(db, ctx, 'items', { ...draft, nextDueOn: dueOn(draft, today(ctx, draft.schedule.tz)) });
}

export function updateItem(db: Db, ctx: WriteContext, id: string, patch: Partial<NewRow<'items'>>): Item {
  const full = { ...patch };
  if (patch.schedule) full.nextDueOn = dueOn({ schedule: patch.schedule }, today(ctx, patch.schedule.tz));
  return updateRow(db, ctx, 'items', id, full);
}

export const deleteItem = (db: Db, ctx: WriteContext, id: string): Item => softDelete(db, ctx, 'items', id);

export const getItem = (db: Db, id: string): Item | undefined =>
  db.select().from(items).where(eq(items.id, id)).get();

/** Items that should have alerts: active and not deleted, soonest first. */
export function liveItems(db: Db, spaceId?: string): Item[] {
  const where = and(
    eq(items.status, 'active'),
    isNull(items.deletedAt),
    spaceId ? eq(items.spaceId, spaceId) : undefined,
  );
  return db.select().from(items).where(where).orderBy(asc(items.nextDueOn)).all();
}

export function addLogEntry(db: Db, ctx: WriteContext, entry: NewRow<'log_entries'>): LogEntry {
  return insertRow(db, ctx, 'log_entries', entry);
}

/** Takes back a log entry tapped by mistake. The occurrence it answered opens again. */
export const undoLogEntry = (db: Db, ctx: WriteContext, id: string): LogEntry =>
  softDelete(db, ctx, 'log_entries', id);

/** Pausing keeps the item and its history but books no alerts until it is resumed. */
export const setItemStatus = (db: Db, ctx: WriteContext, id: string, status: 'active' | 'paused'): Item =>
  updateRow(db, ctx, 'items', id, { status });

/** `itemId:occurrenceOn` pairs that a log entry has answered. */
export function answeredOccurrences(db: Db, itemIds?: ReadonlySet<string>): Set<string> {
  const rows = db
    .select({ itemId: logEntries.itemId, occurrenceOn: logEntries.occurrenceOn, kind: logEntries.kind })
    .from(logEntries)
    .where(isNull(logEntries.deletedAt))
    .all();
  const out = new Set<string>();
  for (const r of rows) {
    if (!r.itemId || !r.occurrenceOn || !CLOSING_KINDS.has(r.kind)) continue;
    if (itemIds && !itemIds.has(r.itemId)) continue;
    out.add(`${r.itemId}:${r.occurrenceOn}`);
  }
  return out;
}
