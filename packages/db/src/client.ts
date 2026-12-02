import type { HlcClock, RandomBytes } from '@munshi/core';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import { journal, migrations } from './migrations.generated';
import type * as schema from './schema';

/**
 * Any synchronous Drizzle SQLite database with our schema: expo-sqlite on the phone, better-sqlite3 in tests.
 */
export type Db = BaseSQLiteDatabase<'sync', any, typeof schema>;

/** Who is writing and with which clock. Every synced write needs one. */
export type WriteContext = {
  spaceId: string;
  ownerId: string;
  clock: HlcClock;
  now: () => number;
  random?: RandomBytes;
};

type MigrationMeta = { sql: string[]; bps: boolean; folderMillis: number; hash: string };

/**
 * Applies bundled migrations. Same bookkeeping as drizzle's expo-sqlite `useMigrations`, so either can
 * run against the same file.
 */
export function migrate(db: Db): void {
  const meta: MigrationMeta[] = journal.entries.map((e) => {
    const sql = migrations[`m${String(e.idx).padStart(4, '0')}`];
    if (sql === undefined) throw new Error(`Missing migration ${e.tag}`);
    return { sql: sql.split('--> statement-breakpoint'), bps: e.breakpoints, folderMillis: e.when, hash: '' };
  });
  const internal = db as unknown as {
    dialect: { migrate(m: MigrationMeta[], session: unknown, config: object): void };
    session: unknown;
  };
  internal.dialect.migrate(meta, internal.session, {});
}
