import { hlc } from '@munshi/core';
import { asc, eq, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { migrate } from './client';
import { answeredOccurrences, deleteItem, getItem, liveItems, updateItem } from './items';
import { journal, migrations } from './migrations.generated';
import { changeLog, items, people } from './schema';
import { addFromTemplate, setup } from './test/fixtures';
import { insertRow, updateRow } from './write';
import { readFileSync } from 'node:fs';

describe('migrations', () => {
  it('creates every table and is safe to run twice', () => {
    const { sqlite, db } = setup();
    migrate(db);
    const tables = sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all()
      .map((r) => (r as { name: string }).name);
    expect(tables).toEqual([
      '__drizzle_migrations',
      'alerts',
      'budget_parts',
      'budgets',
      'change_log',
      'device_kv',
      'fire_log',
      'items',
      'log_entries',
      'people',
      'spaces',
    ]);
  });

  it('bundles exactly what drizzle-kit generated', () => {
    for (const e of journal.entries) {
      const file = readFileSync(new URL(`../drizzle/${e.tag}.sql`, import.meta.url), 'utf8');
      expect(migrations[`m${String(e.idx).padStart(4, '0')}`]).toBe(file);
    }
  });
});

describe('synced writes', () => {
  it('stamps ids, owner, space and an HLC, and logs every field', () => {
    const { db, ctx, space } = setup();
    const p = insertRow(db, ctx, 'people', {
      name: 'Sunita',
      relation: 'home_help',
      phone: '+919876543210',
      upiId: null,
      userId: null,
    });
    expect(p).toMatchObject({
      spaceId: space.id,
      ownerId: ctx.ownerId,
      createdAt: '2026-12-02T04:30:00.000Z',
      deletedAt: null,
    });
    expect(p.updatedAt > space.updatedAt).toBe(true);
    const log = db.select().from(changeLog).where(eq(changeLog.rowId, p.id)).all();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ tableName: 'people', hlc: p.updatedAt, spaceId: space.id, sentAt: null });
    expect(log[0]!.fields).toMatchObject({ name: 'Sunita', relation: 'home_help', updatedAt: p.updatedAt });
  });

  it('logs only changed fields and skips no-op updates', () => {
    const { db, ctx } = setup();
    const p = insertRow(db, ctx, 'people', {
      name: 'Raju',
      relation: 'vendor',
      phone: null,
      upiId: null,
      userId: null,
    });
    const same = updateRow(db, ctx, 'people', p.id, { name: 'Raju' });
    expect(same.updatedAt).toBe(p.updatedAt);
    const changed = updateRow(db, ctx, 'people', p.id, { name: 'Raju milk', relation: 'vendor' });
    expect(changed.name).toBe('Raju milk');
    const log = db.select().from(changeLog).where(eq(changeLog.rowId, p.id)).orderBy(asc(changeLog.id)).all();
    expect(log.map((l) => l.fields)).toEqual([
      expect.objectContaining({ name: 'Raju' }),
      { name: 'Raju milk' },
    ]);
    expect(hlc.parse(log[1]!.hlc).counter).toBeGreaterThan(0); // same ms, counter moved on
    expect(() => updateRow(db, ctx, 'people', 'missing', { name: 'x' })).toThrow(/not found/);
  });

  it('rolls back the row if the change log write fails', () => {
    const { db, ctx, sqlite } = setup();
    sqlite.exec('DROP TABLE change_log');
    expect(() =>
      insertRow(db, ctx, 'people', { name: 'Ghost', relation: null, phone: null, upiId: null, userId: null }),
    ).toThrow();
    expect(
      db
        .select({ n: sql<number>`count(*)` })
        .from(people)
        .get()?.n,
    ).toBe(0);
  });
});

describe('items', () => {
  it('creates from a template with next_due_on, edits and tombstones', () => {
    const { db, ctx, clock } = setup();
    const item = addFromTemplate(db, ctx, 'bills.credit_card', {
      card: 'HDFC',
      firstDue: '2026-12-12',
      amount: 1500000,
    });
    expect(item).toMatchObject({
      templateId: 'bills.credit_card',
      title: 'HDFC bill',
      nextDueOn: '2026-12-12',
      amountPaise: 1500000,
      moneyDirection: 'pay',
    });
    expect(getItem(db, item.id)?.schedule).toEqual({
      kind: 'repeat',
      rrule: 'FREQ=MONTHLY',
      start: '2026-12-12',
      tz: 'Asia/Kolkata',
    });

    clock.now += 1000;
    const edited = updateItem(db, ctx, item.id, {
      schedule: { ...item.schedule, start: '2026-12-20' } as typeof item.schedule,
    });
    expect(edited.nextDueOn).toBe('2026-12-20');
    expect(edited.updatedAt > item.updatedAt).toBe(true);

    deleteItem(db, ctx, item.id);
    expect(liveItems(db)).toEqual([]);
    expect(getItem(db, item.id)?.deletedAt).toBe('2026-12-02T04:30:01.000Z');
    expect(db.select().from(items).all()).toHaveLength(1); // never hard-deleted
  });

  it('lists live items soonest first, by space', () => {
    const { db, ctx, space } = setup();
    addFromTemplate(db, ctx, 'vehicle.puc', { vehicle: 'KA 05', expiresOn: '2027-05-01' });
    addFromTemplate(db, ctx, 'dates.alarm', { label: 'Flight', on: '2027-01-10', at: '05:00' });
    const paused = addFromTemplate(db, ctx, 'dates.birthday', { name: 'Amma', date: '1960-03-14' });
    updateItem(db, ctx, paused.id, { status: 'paused' });
    expect(liveItems(db).map((i) => i.title)).toEqual(['Flight', 'PUC · KA 05']);
    expect(liveItems(db, space.id)).toHaveLength(2);
    expect(liveItems(db, 'other')).toHaveLength(0);
  });

  it('tracks answered occurrences from closing log kinds only', async () => {
    const { db, ctx } = setup();
    const { addLogEntry } = await import('./items');
    addLogEntry(db, ctx, {
      itemId: 'a',
      occurrenceOn: '2026-12-12',
      occurredAt: '2026-12-10T00:00:00.000Z',
      kind: 'paid',
      amountPaise: 100,
    });
    addLogEntry(db, ctx, {
      itemId: 'a',
      occurrenceOn: '2026-12-13',
      occurredAt: '2026-12-10T00:00:00.000Z',
      kind: 'advance',
      amountPaise: 100,
    });
    addLogEntry(db, ctx, {
      itemId: 'b',
      occurrenceOn: '2026-12-12',
      occurredAt: '2026-12-10T00:00:00.000Z',
      kind: 'came',
    });
    addLogEntry(db, ctx, {
      itemId: null,
      occurrenceOn: null,
      occurredAt: '2026-12-10T00:00:00.000Z',
      kind: 'expense',
      amountPaise: 5000,
      category: 'food',
    });
    expect([...answeredOccurrences(db)].sort()).toEqual(['a:2026-12-12', 'b:2026-12-12']);
    expect([...answeredOccurrences(db, new Set(['b']))]).toEqual(['b:2026-12-12']);
  });

  it('reopens an occurrence when its answer is undone', async () => {
    const { db, ctx } = setup();
    const { addLogEntry, undoLogEntry } = await import('./items');
    const entry = addLogEntry(db, ctx, {
      itemId: 'a',
      occurrenceOn: '2026-12-12',
      occurredAt: '2026-12-10T00:00:00.000Z',
      kind: 'paid',
      amountPaise: 100,
    });
    expect(answeredOccurrences(db).has('a:2026-12-12')).toBe(true);
    undoLogEntry(db, ctx, entry.id);
    expect(answeredOccurrences(db).has('a:2026-12-12')).toBe(false);
  });

  it('pauses an item out of the live list and resumes it', async () => {
    const { db, ctx } = setup();
    const { setItemStatus } = await import('./items');
    const item = addFromTemplate(db, ctx, 'dates.birthday', { name: 'Amma', date: '1960-12-20' });
    setItemStatus(db, ctx, item.id, 'paused');
    expect(liveItems(db).map((i) => i.id)).not.toContain(item.id);
    setItemStatus(db, ctx, item.id, 'active');
    expect(liveItems(db).map((i) => i.id)).toContain(item.id);
  });
});
