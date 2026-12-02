import { requestCodeFor } from '@munshi/core';
import { asc, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { deleteItem, getItem, updateItem } from './items';
import { answerOccurrence, handleFired, runPlanner } from './planner';
import { alerts, fireLog } from './schema';
import { addFromTemplate, setup, START } from './test/fixtures';

const keys = (list: { key: string }[]) => list.map((a) => a.key.replace(/^[^:]+:/, '')).sort();
const DAY = 86_400_000;

describe('M1 exit: template → item → 35 days of alerts → edit → exact diff', () => {
  it('books, then books and cancels exactly what the edit changed', async () => {
    const { db, ctx, clock, alarms } = setup();
    const card = addFromTemplate(db, ctx, 'bills.credit_card', {
      card: 'HDFC',
      firstDue: '2026-12-12',
      amount: 1500000,
    });

    const first = await runPlanner(db, alarms, { now: clock.now });
    // Due 12 Dec and 12 Jan; rules are -5 days notify and -1 day nag. The window ends 6 Jan, so January waits.
    expect(keys(first.book)).toEqual(['2026-12-12:0', '2026-12-12:1']);
    expect(first.cancel).toEqual([]);
    expect((await alarms.list()).map((a) => [a.fireAt, a.level, a.title])).toEqual([
      ['2026-12-07T03:30:00.000Z', 'notify', 'HDFC bill'],
      ['2026-12-11T03:30:00.000Z', 'nag', 'HDFC bill'],
    ]);

    // Idempotent: running again with nothing changed touches nothing.
    alarms.clearCalls();
    const again = await runPlanner(db, alarms, { now: clock.now });
    expect([again.book, again.cancel, alarms.calls]).toEqual([[], [], []]);
    expect(again.keep).toHaveLength(2);

    // Edit: due day moves from the 12th to the 15th, and the nag rule becomes a ring.
    clock.now += 60_000;
    updateItem(db, ctx, card.id, {
      schedule: { ...card.schedule, start: '2026-12-15' } as typeof card.schedule,
      alertRules: [card.alertRules[0]!, { ...card.alertRules[1]!, level: 'ring' }],
    });
    alarms.clearCalls();
    const edited = await runPlanner(db, alarms, { now: clock.now });
    expect(keys(edited.cancel)).toEqual(['2026-12-12:0', '2026-12-12:1']);
    expect(keys(edited.book)).toEqual(['2026-12-15:0', '2026-12-15:1']);
    expect(alarms.calls.map((c) => c.op)).toEqual(['cancel', 'cancel', 'book', 'book']);
    expect((await alarms.list()).map((a) => [a.fireAt, a.level])).toEqual([
      ['2026-12-10T03:30:00.000Z', 'notify'],
      ['2026-12-14T03:30:00.000Z', 'ring'],
    ]);

    // An edit that only touches a later month changes nothing booked today.
    alarms.clearCalls();
    updateItem(db, ctx, card.id, { amountPaise: 1600000 });
    const unrelated = await runPlanner(db, alarms, { now: clock.now });
    expect([unrelated.book, unrelated.cancel, alarms.calls]).toEqual([[], [], []]);
    expect(getItem(db, card.id)?.nextDueOn).toBe('2026-12-15');

    // A title-only edit rebooks in place with the same request code.
    updateItem(db, ctx, card.id, { title: 'HDFC Millennia bill' });
    const retitled = await runPlanner(db, alarms, { now: clock.now });
    expect(retitled.book.map((a) => a.requestCode).sort()).toEqual(
      retitled.cancel.map((a) => a.requestCode).sort(),
    );

    // The alerts table mirrors the OS and keeps history.
    const rows = db.select().from(alerts).orderBy(asc(alerts.key)).all();
    expect(rows.filter((r) => r.state === 'booked')).toHaveLength(2);
    expect(rows.filter((r) => r.state === 'cancelled')).toHaveLength(2);
  });
});

describe('planner', () => {
  it('rolls the window forward as time passes', async () => {
    const { db, ctx, clock, alarms } = setup();
    addFromTemplate(db, ctx, 'tax.advance_tax', {});
    await runPlanner(db, alarms, { now: clock.now });
    expect(keys(await alarms.list())).toEqual(['2026-12-15:0', '2026-12-15:1']);
    clock.now += 100 * DAY; // 12 Mar 2027
    alarms.fireDue(clock.now);
    await runPlanner(db, alarms, { now: clock.now });
    expect(keys(await alarms.list())).toEqual(['2027-03-15:1']);
  });

  it('cancels everything for a deleted or paused item', async () => {
    const { db, ctx, clock, alarms } = setup();
    const a = addFromTemplate(db, ctx, 'dates.alarm', { label: 'Flight', on: '2026-12-20', at: '05:00' });
    const b = addFromTemplate(db, ctx, 'vehicle.puc', { vehicle: 'KA 05', expiresOn: '2026-12-25' });
    await runPlanner(db, alarms, { now: clock.now });
    expect(await alarms.list()).toHaveLength(3);
    deleteItem(db, ctx, a.id);
    updateItem(db, ctx, b.id, { status: 'paused' });
    const diff = await runPlanner(db, alarms, { now: clock.now });
    expect(diff.cancel).toHaveLength(3);
    expect(await alarms.list()).toEqual([]);
  });

  it('skips answered occurrences, even when paid early', async () => {
    const { db, ctx, clock, alarms } = setup();
    const rent = addFromTemplate(db, ctx, 'bills.rent', { firstDue: '2026-12-05', amount: 2500000 });
    await runPlanner(db, alarms, { now: clock.now });
    expect(keys(await alarms.list())).toEqual([
      '2026-12-05:0',
      '2026-12-05:1',
      '2027-01-05:0',
      '2027-01-05:1',
    ]);
    const { cancelled } = await answerOccurrence(db, ctx, alarms, {
      itemId: rent.id,
      occurrenceOn: '2026-12-05',
      occurredAt: new Date(clock.now).toISOString(),
      kind: 'paid',
      amountPaise: 2500000,
      method: 'upi',
    });
    expect(keys(cancelled)).toEqual(['2026-12-05:0', '2026-12-05:1']);
    const diff = await runPlanner(db, alarms, { now: clock.now });
    expect([diff.book, diff.cancel]).toEqual([[], []]);
    expect(getItem(db, rent.id)?.nextDueOn).toBe('2027-01-05');
  });

  it('uses the localised text callback and custom default time', async () => {
    const { db, ctx, clock, alarms } = setup();
    addFromTemplate(db, ctx, 'vehicle.puc', { vehicle: 'KA 05', expiresOn: '2026-12-25' });
    await runPlanner(db, alarms, {
      now: clock.now,
      defaultAt: '08:00',
      text: (item, a) => ({ title: `[hi] ${item.title}`, body: a.occurrenceOn }),
    });
    expect((await alarms.list())[0]).toMatchObject({
      title: '[hi] PUC · KA 05',
      body: '2026-12-25',
      fireAt: '2026-12-10T02:30:00.000Z',
    });
  });

  it('resolves request code collisions with what the OS already holds', async () => {
    const { db, ctx, clock, alarms } = setup();
    const item = addFromTemplate(db, ctx, 'dates.alarm', { label: 'Flight', on: '2026-12-20', at: '05:00' });
    const key = `${item.id}:2026-12-20:0`;
    await alarms.book({
      key: 'other:2026-12-20:0',
      requestCode: requestCodeFor(key),
      fireAt: '2026-12-30T00:00:00.000Z',
      level: 'notify',
      title: 'x',
      body: '',
      itemId: 'other',
    });
    const diff = await runPlanner(db, alarms, { now: clock.now });
    expect(diff.book[0]?.requestCode).toBe(requestCodeFor(key, 1));
    expect(diff.cancel.map((a) => a.key)).toEqual(['other:2026-12-20:0']);
  });

  it('plans 200 items in well under a second', async () => {
    const { db, ctx, clock, alarms } = setup();
    for (let i = 0; i < 200; i++) {
      const id = ['bills.credit_card', 'vehicle.puc', 'dates.birthday', 'tax.advance_tax'][i % 4]!;
      const values: Record<string, string>[] = [
        { card: `Card ${i}`, firstDue: '2026-12-12' },
        { vehicle: `KA ${i}`, expiresOn: '2027-01-01' },
        { name: `P${i}`, date: '1990-12-20' },
        {},
      ];
      addFromTemplate(db, ctx, id, values[i % 4]!);
    }
    const t = performance.now();
    const diff = await runPlanner(db, alarms, { now: clock.now });
    expect(diff.book.length).toBeGreaterThan(300);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});

describe('nag chaining', () => {
  it('books the next nag after each fire and stops when answered', async () => {
    const { db, ctx, clock, alarms } = setup();
    const rent = addFromTemplate(db, ctx, 'bills.rent', { firstDue: '2026-12-05', amount: 2500000 });
    await runPlanner(db, alarms, { now: clock.now });
    const base = `${rent.id}:2026-12-05:1`;

    clock.now = Date.parse('2026-12-05T03:30:00Z'); // 09:00 IST, the nag fires
    expect(alarms.fireDue(clock.now).map((a) => a.key)).toContain(base);
    const n1 = await handleFired(db, alarms, { key: base, firedAt: clock.now + 2000 }, clock.now + 2000);
    expect(n1).toMatchObject({ key: `${base}:nag1`, fireAt: '2026-12-05T04:00:00.000Z', level: 'nag' });
    expect(
      db
        .select()
        .from(fireLog)
        .where(eq(fireLog.alertKey, base))
        .all()
        .map((f) => [f.event, f.lateMs]),
    ).toEqual([
      ['booked', null],
      ['fired', 2000],
    ]);

    // The planner leaves a live nag chain alone.
    const diff = await runPlanner(db, alarms, { now: clock.now + 3000 });
    expect(diff.cancel).toEqual([]);

    clock.now = Date.parse('2026-12-05T04:00:00Z');
    alarms.fireDue(clock.now);
    const n2 = await handleFired(db, alarms, { key: `${base}:nag1`, firedAt: clock.now }, clock.now);
    expect(n2?.key).toBe(`${base}:nag2`);

    const { cancelled } = await answerOccurrence(db, ctx, alarms, {
      itemId: rent.id,
      occurrenceOn: '2026-12-05',
      occurredAt: '2026-12-05T04:10:00.000Z',
      kind: 'paid',
    });
    expect(cancelled.map((a) => a.key)).toEqual([`${base}:nag2`]);
    expect(
      db
        .select()
        .from(alerts)
        .where(eq(alerts.key, `${base}:nag1`))
        .get()?.state,
    ).toBe('acknowledged');
    expect(
      await handleFired(db, alarms, { key: `${base}:nag2`, firedAt: clock.now }, clock.now),
    ).toBeUndefined();
  });

  it('cancels a nag chain at the next planner run once the occurrence is answered elsewhere', async () => {
    const { db, ctx, clock, alarms } = setup();
    const rent = addFromTemplate(db, ctx, 'bills.rent', { firstDue: '2026-12-05', amount: 2500000 });
    await runPlanner(db, alarms, { now: clock.now });
    const base = `${rent.id}:2026-12-05:1`;
    clock.now = Date.parse('2026-12-05T03:30:00Z');
    alarms.fireDue(clock.now);
    await handleFired(db, alarms, { key: base, firedAt: clock.now }, clock.now);
    // Logged without going through answerOccurrence, e.g. arriving by sync in v1.1.
    const { addLogEntry } = await import('./items');
    addLogEntry(db, ctx, {
      itemId: rent.id,
      occurrenceOn: '2026-12-05',
      occurredAt: '2026-12-05T03:40:00.000Z',
      kind: 'paid',
    });
    const diff = await runPlanner(db, alarms, { now: clock.now });
    expect(diff.cancel.map((a) => a.key)).toEqual([`${base}:nag1`]);
  });

  it('ignores fires for non-nag alerts, unknown keys and deleted items', async () => {
    const { db, ctx, clock, alarms } = setup();
    const alarm = addFromTemplate(db, ctx, 'dates.alarm', { label: 'Flight', on: '2026-12-20', at: '05:00' });
    await runPlanner(db, alarms, { now: clock.now });
    expect(
      await handleFired(db, alarms, { key: `${alarm.id}:2026-12-20:0`, firedAt: START }, START),
    ).toBeUndefined();
    expect(
      await handleFired(db, alarms, { key: 'gone:2026-12-20:0', firedAt: START }, START),
    ).toBeUndefined();
    const rent = addFromTemplate(db, ctx, 'bills.rent', { firstDue: '2026-12-05', amount: 1 });
    await runPlanner(db, alarms, { now: clock.now });
    deleteItem(db, ctx, rent.id);
    expect(
      await handleFired(db, alarms, { key: `${rent.id}:2026-12-05:1`, firedAt: START }, START),
    ).toBeUndefined();
  });
});
