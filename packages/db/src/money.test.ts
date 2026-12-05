import { describe, expect, it } from 'vitest';

import { addLogEntry, updateItem } from './items';
import { monthBounds, moneyMonth, shiftMonth } from './money';
import { addFromTemplate, setup, TZ } from './test/fixtures';
import { insertRow } from './write';

const DEC = { year: 2026, month: 12 };

function log(
  db: Parameters<typeof addLogEntry>[0],
  ctx: Parameters<typeof addLogEntry>[1],
  itemId: string,
  kind: Parameters<typeof addLogEntry>[2]['kind'],
  on: string,
  amountPaise: number | null = null,
) {
  return addLogEntry(db, ctx, {
    itemId,
    occurrenceOn: on,
    occurredAt: `${on}T06:00:00.000Z`,
    kind,
    amountPaise,
    quantity: null,
    category: null,
    method: null,
    note: null,
  });
}

describe('month helpers', () => {
  it('finds bounds and shifts across years', () => {
    expect(monthBounds({ year: 2027, month: 2 })).toEqual({ first: '2027-02-01', last: '2027-02-28' });
    expect(shiftMonth(DEC, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual(DEC);
  });
});

describe('moneyMonth', () => {
  it('lists bills as due, overdue or paid and totals them', () => {
    const { db, ctx, clock } = setup();
    const card = addFromTemplate(
      db,
      ctx,
      'bills.credit_card',
      {
        card: 'HDFC',
        firstDue: '2026-11-20',
        amount: 1200000,
      },
      '2026-11-01',
    );
    const rent = addFromTemplate(db, ctx, 'bills.rent', { ...rentValues() }, '2026-11-01');
    log(db, ctx, rent.id, 'paid', '2026-12-05', 2500000);
    clock.now = Date.parse('2026-12-24T04:30:00Z');

    const m = moneyMonth(db, DEC, { tz: TZ, now: clock.now });
    const states = Object.fromEntries(m.bills.map((b) => [b.item.id, b.state]));
    expect(states[card.id]).toBe('overdue');
    expect(states[rent.id]).toBe('paid');
    expect(m.totals.duePaise).toBe(1200000);
    expect(m.totals.paidPaise).toBe(2500000);
  });

  it('tracks lent and borrowed money until it is settled', () => {
    const { db, ctx } = setup();
    const friend = insertRow(db, ctx, 'people', {
      name: 'Rahul',
      relation: 'friend',
      phone: '+919876543210',
      upiId: null,
      userId: null,
    });
    const lent = addFromTemplate(db, ctx, 'lent.money_lent', {
      person: friend.id,
      amount: 200000,
      dueOn: '2026-12-15',
    });
    log(db, ctx, lent.id, 'received', '2026-12-10', 50000);
    const m = moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-20T04:30:00Z') });
    expect(m.owedToYou).toHaveLength(1);
    expect(m.owedToYou[0]).toMatchObject({
      outstandingPaise: 150000,
      overdue: true,
      person: { name: 'Rahul' },
    });
    expect(m.totals.owedToYouPaise).toBe(150000);

    log(db, ctx, lent.id, 'received', '2026-12-21', 150000);
    expect(moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-21T10:00:00Z') }).owedToYou).toEqual([]);
  });

  it('keeps an overdue loan overdue after its date passes', () => {
    const { db, ctx } = setup();
    const lent = addFromTemplate(db, ctx, 'lent.money_lent', {
      person: 'Ravi',
      amount: 50000,
      dueOn: '2026-12-03',
    });
    updateItem(db, ctx, lent.id, { nextDueOn: null });
    const row = moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-10T10:00:00Z') }).owedToYou[0]!;
    expect(row).toMatchObject({ dueOn: '2026-12-03', overdue: true });
  });

  it('works out home help salary from the month log', () => {
    const { db, ctx } = setup();
    const maid = addFromTemplate(
      db,
      ctx,
      'home_help.maid',
      {
        person: '0193a1b2-0000-7000-8000-000000000001',
        salary: 780000,
      },
      '2026-11-01',
    );
    for (const d of ['2026-12-03', '2026-12-04', '2026-12-05']) log(db, ctx, maid.id, 'leave', d);
    log(db, ctx, maid.id, 'advance', '2026-12-10', 50000);
    log(db, ctx, maid.id, 'came', '2026-11-30');

    const m = moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-31T04:30:00Z') });
    const row = m.homeHelp[0]!;
    expect(row.kind).toBe('salary');
    expect(row.attendance).toEqual({ leave: 3 });
    // December 2026 has 27 Mon-Sat days; one unpaid leave: 7800 / 27 = 288.89
    expect(row.slip).toMatchObject({ unpaidDays: 1, deduction: 28889, advances: 50000 });
    expect(row.duePaise).toBe(780000 - 28889 - 50000);
    expect(m.totals.duePaise).toBe(row.duePaise);
  });

  it('pays a maid who joined mid-month only for her days, and nothing before she started', () => {
    const { db, ctx } = setup();
    const maid = addFromTemplate(db, ctx, 'home_help.maid', { person: 'x', salary: 810000 }, '2026-12-16');
    const dec = moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-31T04:30:00Z') }).homeHelp[0]!;
    // 14 Mon-Sat days from 16 Dec, out of 27 in December.
    expect(dec.duePaise).toBe(Math.round((810000 * 14) / 27));
    const nov = moneyMonth(
      db,
      { year: 2026, month: 11 },
      { tz: TZ, now: Date.parse('2026-12-31T04:30:00Z') },
    );
    expect(nov.homeHelp.find((h) => h.item.id === maid.id)).toBeUndefined();
  });

  it('takes an advance bigger than the salary off the next months too', () => {
    const { db, ctx } = setup();
    const maid = addFromTemplate(db, ctx, 'home_help.maid', { person: 'x', salary: 800000 }, '2026-10-01');
    log(db, ctx, maid.id, 'advance', '2026-11-05', 2000000);
    const now = { tz: TZ, now: Date.parse('2027-01-31T04:30:00Z') };
    expect(moneyMonth(db, { year: 2026, month: 11 }, now).homeHelp[0]!.duePaise).toBe(0);
    // 20,000 advance against 8,000 a month: 12,000 left after November, 4,000 after December.
    expect(moneyMonth(db, DEC, now).homeHelp[0]!.slip!.advances).toBe(1200000);
    expect(moneyMonth(db, DEC, now).homeHelp[0]!.duePaise).toBe(0);
    expect(moneyMonth(db, { year: 2027, month: 1 }, now).homeHelp[0]!.slip!.advances).toBe(400000);
  });

  it('counts one mark per scheduled day, the latest one', () => {
    const { db, ctx } = setup();
    const maid = addFromTemplate(db, ctx, 'home_help.maid', { person: 'x', salary: 780000 }, '2026-11-01');
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) log(db, ctx, maid.id, 'leave', d);
    log(db, ctx, maid.id, 'leave', '2026-12-03');
    log(db, ctx, maid.id, 'leave', '2026-12-06'); // a Sunday: not a working day
    addLogEntry(db, ctx, {
      itemId: maid.id,
      occurrenceOn: '2026-12-01',
      occurredAt: '2026-12-01T12:00:00.000Z',
      kind: 'came',
    });
    const row = moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-31T04:30:00Z') }).homeHelp[0]!;
    expect(row.attendance).toEqual({ leave: 2, came: 1 });
  });
});

describe('deliveries', () => {
  it('bills milk per packet delivered, less what was paid', () => {
    const { db, ctx } = setup();
    const milk = addFromTemplate(db, ctx, 'home_help.milk', { rate: 3200, quantity: 2 }, '2026-11-01');
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) log(db, ctx, milk.id, 'delivered', d);
    log(db, ctx, milk.id, 'skipped', '2026-12-04');
    log(db, ctx, milk.id, 'paid', '2026-12-05', 6400);
    const row = moneyMonth(db, DEC, { tz: TZ, now: Date.parse('2026-12-06T04:30:00Z') }).homeHelp[0]!;
    expect(row).toMatchObject({ kind: 'delivery', duePaise: 3 * 2 * 3200 - 6400, paidPaise: 6400 });
  });
});

function rentValues() {
  return { landlord: '0193a1b2-0000-7000-8000-000000000002', firstDue: '2026-11-05', amount: 2500000 };
}
