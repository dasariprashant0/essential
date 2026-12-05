import { describe, expect, it } from 'vitest';

import {
  addExpense,
  addPart,
  budgetMonth,
  deletePart,
  getBudget,
  planPeriod,
  saveIncome,
  updatePart,
} from './budget';
import { exportBackup, restoreBackup } from './backup';
import { addFromTemplate, setup, START, TZ } from './test/fixtures';

const DEC = { year: 2026, month: 12 };
const opts = { tz: TZ, now: START };

describe('budget', () => {
  it('has no plan until income is saved, then keeps one plan', () => {
    const { db, ctx } = setup();
    expect(getBudget(db)).toBeNull();
    expect(budgetMonth(db, DEC, opts)).toBeNull();
    const a = saveIncome(db, ctx, { incomePaise: 80_000_00, payDay: 1 });
    const b = saveIncome(db, ctx, { incomePaise: 90_000_00, payDay: 40 });
    expect(b.id).toBe(a.id);
    expect(getBudget(db)!.budget).toMatchObject({ incomePaise: 90_000_00, payDay: 31 });
  });

  it('plans parts, tracks spending this month and counts bills as committed', () => {
    const { db, ctx } = setup();
    const budget = saveIncome(db, ctx, { incomePaise: 100_000_00, payDay: 1 });
    const rent = addPart(db, ctx, budget.id, {
      name: 'Rent',
      role: 'needs',
      share: 'amount',
      amountPaise: 30_000_00,
      percentBp: 500,
    });
    const fun = addPart(db, ctx, budget.id, {
      name: 'Fun',
      role: 'wants',
      share: 'percent',
      amountPaise: null,
      percentBp: 1000,
    });
    expect(rent.percentBp).toBeNull();
    addExpense(db, ctx, {
      partId: fun.id,
      amountPaise: 2_500_00,
      occurredAt: '2026-12-05T10:00:00.000Z',
      note: 'Movie',
    });
    addExpense(db, ctx, {
      partId: fun.id,
      amountPaise: 1_000_00,
      occurredAt: '2027-01-02T10:00:00.000Z',
      note: null,
    });
    addFromTemplate(db, ctx, 'bills.electricity', {
      board: 'BESCOM',
      firstDue: '2026-12-10',
      amount: 1_800_00,
    });

    const m = budgetMonth(db, DEC, opts)!;
    expect(m.parts.map((p) => p.name)).toEqual(['Rent', 'Fun']);
    expect(m.plan.plannedPaise).toBe(40_000_00);
    expect(m.plan.unplannedPaise).toBe(60_000_00);
    expect(m.plan.parts[1]).toMatchObject({ spentPaise: 2_500_00, leftPaise: 7_500_00 });
    expect(m.expenses).toHaveLength(1);
    expect(m.committedPaise).toBeGreaterThan(0);

    updatePart(db, ctx, fun.id, {
      name: 'Fun',
      role: 'wants',
      share: 'amount',
      amountPaise: 5_000_00,
      percentBp: null,
    });
    deletePart(db, ctx, rent.id);
    expect(budgetMonth(db, DEC, opts)!.plan.plannedPaise).toBe(5_000_00);
  });

  it('survives a backup and restore', () => {
    const { db, ctx } = setup();
    const budget = saveIncome(db, ctx, { incomePaise: 50_000_00, payDay: 7 });
    addPart(db, ctx, budget.id, {
      name: 'SIP',
      role: 'savings',
      share: 'amount',
      amountPaise: 10_000_00,
      percentBp: null,
    });
    const file = JSON.parse(
      JSON.stringify(exportBackup(db, { spaceId: ctx.spaceId, ownerId: ctx.ownerId }, START)),
    );
    const other = setup();
    restoreBackup(other.db, file);
    expect(getBudget(other.db)!.parts.map((p) => p.name)).toEqual(['SIP']);
  });
});

describe('plan period', () => {
  it('runs from pay day to the day before the next one', () => {
    expect(planPeriod({ year: 2026, month: 12 }, 1)).toEqual({ first: '2026-12-01', last: '2026-12-31' });
    expect(planPeriod({ year: 2026, month: 12 }, 25)).toEqual({ first: '2026-12-25', last: '2027-01-24' });
    expect(planPeriod({ year: 2027, month: 1 }, 31)).toEqual({ first: '2027-01-31', last: '2027-02-27' });
  });
});

describe('savings goals', () => {
  it('counts everything logged to a savings part towards its goal', () => {
    const { db, ctx } = setup();
    const budget = saveIncome(db, ctx, { incomePaise: 60_000_00, payDay: 1 });
    const trip = addPart(db, ctx, budget.id, {
      name: 'Goa trip',
      role: 'savings',
      share: 'amount',
      amountPaise: 5_000_00,
      percentBp: null,
      targetPaise: 30_000_00,
      targetOn: '2027-05-01',
    });
    const fun = addPart(db, ctx, budget.id, {
      name: 'Fun',
      role: 'wants',
      share: 'amount',
      amountPaise: 1_000_00,
      percentBp: null,
      targetPaise: 9_00,
      targetOn: null,
    });
    expect(fun.targetPaise).toBeNull();
    addExpense(db, ctx, {
      partId: trip.id,
      amountPaise: 5_000_00,
      occurredAt: '2026-11-03T10:00:00.000Z',
      note: null,
    });
    addExpense(db, ctx, {
      partId: trip.id,
      amountPaise: 5_000_00,
      occurredAt: '2026-12-03T10:00:00.000Z',
      note: null,
    });
    const g = budgetMonth(db, DEC, opts)!.goals.get(trip.id)!;
    expect(g).toMatchObject({ savedPaise: 10_000_00, remainingPaise: 20_000_00, monthsLeft: 6, percent: 33 });
    expect(budgetMonth(db, DEC, opts)!.goals.has(fun.id)).toBe(false);
  });
});
