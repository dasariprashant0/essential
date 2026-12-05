// Backup to a file: everything the user entered, as JSON. Restoring replaces this phone's data and the
// planner then re-books every alarm (docs/architecture/data-model.md). Device state (booked alerts, fire
// log, clock) is not exported: it belongs to the phone, not the household.

import { isNull, like } from 'drizzle-orm';

import type { Db } from './client';
import {
  alerts,
  budgetParts,
  budgets,
  changeLog,
  deviceKv,
  fireLog,
  items,
  logEntries,
  people,
  spaces,
} from './schema';

export const BACKUP_FORMAT = 'munshi-backup';
export const BACKUP_VERSION = 2;

export type Backup = {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  identity: { spaceId: string; ownerId: string };
  tables: {
    spaces: (typeof spaces.$inferSelect)[];
    people: (typeof people.$inferSelect)[];
    items: (typeof items.$inferSelect)[];
    log_entries: (typeof logEntries.$inferSelect)[];
    /** Added in version 2. */
    budgets?: (typeof budgets.$inferSelect)[];
    budget_parts?: (typeof budgetParts.$inferSelect)[];
  };
  settings: { key: string; value: unknown }[];
};

export function exportBackup(db: Db, identity: Backup['identity'], now: number): Backup {
  const liveItemRows = db.select().from(items).where(isNull(items.deletedAt)).all();
  const liveIds = new Set(liveItemRows.map((i) => i.id));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    identity,
    tables: {
      spaces: db.select().from(spaces).all(),
      // What the user deleted or undid stays out of the file: a backup gets shared around, and a restore
      // replaces everything anyway, so tombstones have nothing to tell it.
      people: db.select().from(people).where(isNull(people.deletedAt)).all(),
      items: liveItemRows,
      log_entries: db
        .select()
        .from(logEntries)
        .where(isNull(logEntries.deletedAt))
        .all()
        .filter((l) => !l.itemId || liveIds.has(l.itemId)),
      budgets: db.select().from(budgets).all(),
      budget_parts: db.select().from(budgetParts).all(),
    },
    settings: db.select().from(deviceKv).where(like(deviceKv.key, 'setting.%')).all(),
  };
}

export type BackupError = 'not_a_backup' | 'newer_version';

/** Checks a parsed file before anything is deleted. */
export function readBackup(data: unknown): { ok: true; value: Backup } | { ok: false; error: BackupError } {
  const b = data as Partial<Backup> | null;
  if (!b || b.format !== BACKUP_FORMAT || !b.tables || !b.identity || !Array.isArray(b.tables.items))
    return { ok: false, error: 'not_a_backup' };
  if ((b.version ?? 0) > BACKUP_VERSION) return { ok: false, error: 'newer_version' };
  return { ok: true, value: b as Backup };
}

const CHUNK = 200;
function insertAll<T>(rows: T[], insert: (chunk: T[]) => void) {
  for (let i = 0; i < rows.length; i += CHUNK) insert(rows.slice(i, i + CHUNK));
}

/** Replaces everything the user entered with the backup's contents. Run the planner afterwards. */
export function restoreBackup(db: Db, backup: Backup): { items: number } {
  db.transaction((tx) => {
    for (const table of [budgetParts, budgets, logEntries, items, people, spaces, alerts, fireLog, changeLog])
      tx.delete(table).run();
    tx.delete(deviceKv).where(like(deviceKv.key, 'setting.%')).run();
    insertAll(backup.tables.spaces, (c) => tx.insert(spaces).values(c).run());
    insertAll(backup.tables.people, (c) => tx.insert(people).values(c).run());
    insertAll(backup.tables.items, (c) => tx.insert(items).values(c).run());
    insertAll(backup.tables.log_entries, (c) => tx.insert(logEntries).values(c).run());
    insertAll(backup.tables.budgets ?? [], (c) => tx.insert(budgets).values(c).run());
    insertAll(backup.tables.budget_parts ?? [], (c) => tx.insert(budgetParts).values(c).run());
    insertAll(backup.settings, (c) => tx.insert(deviceKv).values(c).run());
  });
  return { items: backup.tables.items.length };
}

/** Deletes everything the user entered on this phone. Run the planner afterwards to cancel alarms. */
export function deleteAllData(db: Db): void {
  db.transaction((tx) => {
    for (const table of [budgetParts, budgets, logEntries, items, people, alerts, fireLog, changeLog])
      tx.delete(table).run();
    tx.delete(deviceKv).where(like(deviceKv.key, 'setting.%')).run();
  });
}
