import { describe, expect, it } from 'vitest';

import { addExpense, addPart, saveIncome } from './budget';
import { exportCsv } from './csv';
import { addLogEntry, undoLogEntry } from './items';
import { addFromTemplate, setup, TZ } from './test/fixtures';

describe('csv export', () => {
  it('lists live log entries oldest first, named and quoted', () => {
    const { db, ctx } = setup();
    const item = addFromTemplate(db, ctx, 'dates.birthday', { name: 'Amma', date: '1960-12-20' });
    const budget = saveIncome(db, ctx, { incomePaise: 50_000_00, payDay: 1 });
    const food = addPart(db, ctx, budget.id, {
      name: 'Food',
      role: 'needs',
      share: 'amount',
      amountPaise: 10_000_00,
      percentBp: null,
    });
    addExpense(db, ctx, {
      partId: food.id,
      amountPaise: 450_50,
      occurredAt: '2026-12-03T06:00:00.000Z',
      note: 'Milk, eggs',
    });
    addLogEntry(db, ctx, {
      itemId: item.id,
      occurrenceOn: '2026-12-20',
      occurredAt: '2026-12-20T03:00:00.000Z',
      kind: 'done',
    });
    const wrong = addLogEntry(db, ctx, {
      itemId: item.id,
      occurrenceOn: '2026-12-21',
      occurredAt: '2026-12-21T03:00:00.000Z',
      kind: 'done',
    });
    undoLogEntry(db, ctx, wrong.id);
    expect(exportCsv(db, TZ).trim().split('\n')).toEqual([
      'date,for,what,amount,note',
      '2026-12-03,Food,expense,450.50,"Milk, eggs"',
      "2026-12-20,Amma's birthday,done,,",
    ]);
  });

  it('keeps a title from running as a formula', () => {
    const { db, ctx } = setup();
    const budget = saveIncome(db, ctx, { incomePaise: 50_000_00, payDay: 1 });
    const part = addPart(db, ctx, budget.id, {
      name: '=HYPERLINK("x")',
      role: 'wants',
      share: 'amount',
      amountPaise: 1_000_00,
      percentBp: null,
    });
    addExpense(db, ctx, {
      partId: part.id,
      amountPaise: 100,
      occurredAt: '2026-12-03T06:00:00.000Z',
      note: '-5',
    });
    expect(exportCsv(db, TZ).trim().split('\n')[1]).toBe(`2026-12-03,"'=HYPERLINK(""x"")",expense,1.00,-5`);
  });
});
