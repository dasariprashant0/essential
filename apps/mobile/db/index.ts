// The app's database: opened once, migrated, and handed to screens through context.
// Screens read with `useLiveQuery` and write through @munshi/db with `ctx`.

import { hlc, newId, type RandomBytes } from '@munshi/core';
import { deviceKv, insertRow, migrate, schema, type Db, type WriteContext } from '@munshi/db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { getRandomBytes } from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';
import { createContext, useContext } from 'react';

export type AppDb = { db: Db; ctx: WriteContext };

const random: RandomBytes = (n) => getRandomBytes(n);

export function getKv<T>(db: Db, key: string): T | undefined {
  return db.select().from(deviceKv).where(eq(deviceKv.key, key)).get()?.value as T | undefined;
}

export function setKv(db: Db, key: string, value: unknown) {
  db.insert(deviceKv)
    .values({ key, value })
    .onConflictDoUpdate({ target: deviceKv.key, set: { value } })
    .run();
}

/** Opens and migrates the database, and creates this device's space, owner and clock on first run. */
export function openAppDb(): AppDb {
  const sqlite = openDatabaseSync('munshi.db', { enableChangeListener: true });
  sqlite.execSync('PRAGMA journal_mode = WAL;');
  const db = drizzle(sqlite, { schema }) as unknown as Db;
  migrate(db);

  const node = getKv<string>(db, 'hlc.node') ?? hlc.newNodeId(random);
  const clock = hlc.createClock(getKv<string>(db, 'hlc.last') ?? hlc.zero(node));
  const ctx: WriteContext = {
    spaceId: getKv<string>(db, 'space.id') ?? '',
    ownerId: getKv<string>(db, 'owner.id') ?? newId({ random }),
    clock: {
      ...clock,
      tick: () => {
        const value = clock.tick();
        setKv(db, 'hlc.last', value);
        return value;
      },
    },
    now: Date.now,
    random,
  };
  if (!ctx.spaceId) {
    setKv(db, 'hlc.node', node);
    setKv(db, 'owner.id', ctx.ownerId);
    const space = insertRow(db, ctx, 'spaces', { name: 'Only me', kind: 'personal', color: null });
    ctx.spaceId = space.id;
    setKv(db, 'space.id', space.id);
  }
  return { db, ctx };
}

export const DbContext = createContext<AppDb | null>(null);

export function useDb(): AppDb {
  const value = useContext(DbContext);
  if (!value) throw new Error('useDb outside DbContext');
  return value;
}
