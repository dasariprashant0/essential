// Device settings in device_kv. Device-local by design: a new phone starts from defaults until sync (v1.1).

import type { money } from '@munshi/core';
import { eq } from 'drizzle-orm';

import type { Db } from './client';
import { deviceKv } from './schema';

export type Settings = {
  /** Shown as the payee name in UPI links the user sends. */
  myName: string | null;
  /** The user's own UPI id, added to nudges for money lent. */
  myUpiId: string | null;
  /** Leaves per month not deducted from home help salary. */
  paidLeaves: number;
  /** Currency for every amount (ADR 0017). UPI features show only for INR. */
  currency: money.Currency;
  /** Light or dark look, or follow the phone. */
  appearance: 'system' | 'light' | 'dark';
};

export const DEFAULT_SETTINGS: Settings = {
  myName: null,
  myUpiId: null,
  paidLeaves: 2,
  currency: 'INR',
  appearance: 'system',
};

const PREFIX = 'setting.';

export function getSettings(db: Db): Settings {
  const rows = db.select().from(deviceKv).all();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!r.key.startsWith(PREFIX)) continue;
    const key = r.key.slice(PREFIX.length);
    if (key in out) (out as Record<string, unknown>)[key] = r.value;
  }
  return out;
}

export function setSetting<K extends keyof Settings>(db: Db, key: K, value: Settings[K]): void {
  const k = `${PREFIX}${key}`;
  if (value === null) {
    db.delete(deviceKv).where(eq(deviceKv.key, k)).run();
    return;
  }
  db.insert(deviceKv)
    .values({ key: k, value })
    .onConflictDoUpdate({ target: deviceKv.key, set: { value } })
    .run();
}
