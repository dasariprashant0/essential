// Synced writes: every insert, update and delete stamps an HLC and appends to change_log in the same
// transaction (docs/architecture/overview.md#sync-v11). v1 writes the log and never sends it.

import { newId, toIso } from '@munshi/core';
import { eq, type InferInsertModel, type InferSelectModel } from 'drizzle-orm';

import type { Db, WriteContext } from './client';
import { changeLog, syncedTables, type SyncedTableName } from './schema';

type Table<N extends SyncedTableName> = (typeof syncedTables)[N];
type Meta = 'id' | 'spaceId' | 'ownerId' | 'createdAt' | 'updatedAt' | 'deletedAt';
export type NewRow<N extends SyncedTableName> = Omit<InferInsertModel<Table<N>>, Meta>;
export type Row<N extends SyncedTableName> = InferSelectModel<Table<N>>;

const META = new Set<string>(['id', 'spaceId', 'ownerId', 'createdAt']);

function logChange(
  tx: Db,
  ctx: WriteContext,
  tableName: SyncedTableName,
  rowId: string,
  fields: Record<string, unknown>,
  hlc: string,
) {
  tx.insert(changeLog).values({ tableName, rowId, fields, hlc, spaceId: ctx.spaceId }).run();
}

export function insertRow<N extends SyncedTableName>(
  db: Db,
  ctx: WriteContext,
  name: N,
  values: NewRow<N>,
): Row<N> {
  const table = syncedTables[name];
  return db.transaction((tx) => {
    const hlc = ctx.clock.tick();
    const row = {
      ...values,
      id: newId({ now: ctx.now(), random: ctx.random }),
      spaceId: ctx.spaceId,
      ownerId: ctx.ownerId,
      createdAt: toIso(ctx.now()),
      updatedAt: hlc,
      deletedAt: null,
    };
    // Drizzle can't narrow a union of tables from a generic key.
    const inserted = tx
      .insert(table as any)
      .values(row)
      .returning()
      .get() as Row<N>;
    logChange(
      tx,
      ctx,
      name,
      row.id,
      Object.fromEntries(Object.entries(inserted).filter(([k]) => !META.has(k))),
      hlc,
    );
    return inserted;
  });
}

/** Updates the given fields. Only fields whose value changed are stamped and logged. Returns the new row. */
export function updateRow<N extends SyncedTableName>(
  db: Db,
  ctx: WriteContext,
  name: N,
  id: string,
  patch: Partial<NewRow<N>> & { deletedAt?: string | null },
): Row<N> {
  const table = syncedTables[name] as any;
  return db.transaction((tx) => {
    const current = tx.select().from(table).where(eq(table.id, id)).get() as Row<N> | undefined;
    if (!current) throw new Error(`${name} ${id} not found`);
    const changed = Object.fromEntries(
      Object.entries(patch).filter(
        ([k, v]) => JSON.stringify((current as Record<string, unknown>)[k]) !== JSON.stringify(v),
      ),
    );
    if (Object.keys(changed).length === 0) return current;
    const hlc = ctx.clock.tick();
    const updated = tx
      .update(table)
      .set({ ...changed, updatedAt: hlc })
      .where(eq(table.id, id))
      .returning()
      .get() as Row<N>;
    logChange(tx, ctx, name, id, changed, hlc);
    return updated;
  });
}

/** Tombstones a row. Synced rows are never hard-deleted (ADR 0004). */
export const softDelete = <N extends SyncedTableName>(
  db: Db,
  ctx: WriteContext,
  name: N,
  id: string,
): Row<N> =>
  updateRow(db, ctx, name, id, { deletedAt: toIso(ctx.now()) } as Partial<NewRow<N>> & { deletedAt: string });
