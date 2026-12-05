// Device settings in device_kv. Device-local by design: a new phone starts from defaults until sync (v1.1).

import { money } from '@munshi/core';
import { eq, sql } from 'drizzle-orm';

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
  /** App language; null follows the phone. */
  language: 'en' | 'hi' | null;
};

export const DEFAULT_SETTINGS: Settings = {
  myName: null,
  myUpiId: null,
  paidLeaves: 2,
  currency: 'INR',
  appearance: 'system',
  language: null,
};

const optionalText = (v: unknown) => v === null || typeof v === 'string';

/** A value from an old version, a hand-edited backup or a bad write is ignored, never trusted. */
const VALID: { [K in keyof Settings]: (v: unknown) => boolean } = {
  myName: optionalText,
  myUpiId: optionalText,
  paidLeaves: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 31,
  currency: money.isCurrency,
  appearance: (v) => v === 'system' || v === 'light' || v === 'dark',
  language: (v) => v === null || v === 'en' || v === 'hi',
};

const PREFIX = 'setting.';

export function getSettings(db: Db): Settings {
  // Read as text so one unreadable row can't stop the app from opening.
  const rows = db
    .select({ key: deviceKv.key, raw: sql<string>`${deviceKv.value}` })
    .from(deviceKv)
    .all();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!r.key.startsWith(PREFIX)) continue;
    const key = r.key.slice(PREFIX.length) as keyof Settings;
    if (!(key in VALID)) continue;
    let value: unknown;
    try {
      value = JSON.parse(r.raw);
    } catch {
      continue;
    }
    if (VALID[key](value)) (out as Record<string, unknown>)[key] = value;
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
