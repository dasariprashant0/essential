// Test database and fixtures: an in-memory SQLite with migrations applied, a fixed clock and a seeded space.
import { createFakeAlarms, hlc, itemFromTemplate, type FieldValue } from '@munshi/core';
import { getTemplate } from '@munshi/templates';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import { migrate, type Db, type WriteContext } from '../client';
import { createItem } from '../items';
import * as schema from '../schema';
import { insertRow } from '../write';

export const TZ = 'Asia/Kolkata';

/** 2 Dec 2026, 10:00 IST. */
export const START = Date.parse('2026-12-02T04:30:00Z');

export function setup(start = START) {
  const sqlite = new Database(':memory:');
  const db: Db = drizzle(sqlite, { schema });
  migrate(db);
  const clock = { now: start };
  const ctx: WriteContext = {
    spaceId: 'space-pending',
    ownerId: '01938a2b-0000-7000-8000-000000000001',
    clock: hlc.createClock(hlc.zero('a1b2c3d4'), () => clock.now),
    now: () => clock.now,
  };
  const space = insertRow(db, ctx, 'spaces', { name: 'Only me', kind: 'personal', color: null });
  ctx.spaceId = space.id;
  const alarms = createFakeAlarms();
  return { sqlite, db, ctx, clock, alarms, space };
}

export function addFromTemplate(
  db: Db,
  ctx: WriteContext,
  templateId: string,
  values: Record<string, FieldValue>,
  today = '2026-12-02',
) {
  const template = getTemplate(templateId);
  if (!template) throw new Error(`No template ${templateId}`);
  const draft = itemFromTemplate(template, values, { tz: TZ, locale: 'en', today });
  if (!draft.ok) throw new Error(`${draft.error} ${draft.detail ?? ''}`);
  return createItem(db, ctx, draft.value);
}
