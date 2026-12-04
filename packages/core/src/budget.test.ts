import { describe, expect, it } from 'vitest';

import {
  formatPercent,
  goalProgress,
  parsePercent,
  planBudget,
  STARTER_PLANS,
  type BudgetPart,
} from './budget';
import { paise } from './money';

const part = (id: string, p: Partial<BudgetPart>): BudgetPart => ({
  id,
  name: id,
  role: 'needs',
  share: 'amount',
  amountPaise: null,
  percentBp: null,
  ...p,
});

describe('planBudget', () => {
  it('mixes fixed amounts and shares and reports what is left to plan', () => {
    const plan = planBudget(
      paise(80_000_00),
      [
        part('rent', { amountPaise: 25_000_00 }),
        part('save', { share: 'percent', percentBp: 2000, role: 'savings' }),
      ],
      new Map([['rent', paise(25_000_00)]]),
    );
    expect(plan.parts.map((p) => p.plannedPaise)).toEqual([25_000_00, 16_000_00]);
    expect(plan.plannedPaise).toBe(41_000_00);
    expect(plan.unplannedPaise).toBe(39_000_00);
    expect(plan.parts[0]!.leftPaise).toBe(0);
    expect(plan.spentPaise).toBe(25_000_00);
  });

  it('goes negative when parts or spending exceed the plan', () => {
    const plan = planBudget(
      paise(10_000_00),
      [part('a', { amountPaise: 12_000_00 })],
      new Map([['a', paise(13_000_00)]]),
    );
    expect(plan.unplannedPaise).toBe(-2_000_00);
    expect(plan.parts[0]!.leftPaise).toBe(-1_000_00);
  });

  it('rounds shares down to whole paise', () => {
    const plan = planBudget(paise(333), [part('a', { share: 'percent', percentBp: 3333 })]);
    expect(plan.parts[0]!.plannedPaise).toBe(110);
  });

  it('ships starter plans that add up to 100%', () => {
    for (const parts of Object.values(STARTER_PLANS))
      expect(parts.reduce((n, p) => n + p.percentBp, 0)).toBe(10000);
  });
});

describe('percent', () => {
  it('parses and formats', () => {
    expect(parsePercent('20')).toBe(2000);
    expect(parsePercent('12.5%')).toBe(1250);
    expect(parsePercent('0')).toBeNull();
    expect(parsePercent('101')).toBeNull();
    expect(parsePercent('abc')).toBeNull();
    expect(formatPercent(2000)).toBe('20%');
    expect(formatPercent(1250)).toBe('12.5%');
    expect(formatPercent(1234)).toBe('12.34%');
  });
});

describe('goalProgress', () => {
  it('spreads what is left over the months to the target month', () => {
    const g = goalProgress(paise(1_00_000_00), paise(10_000_00), '2027-06-15', '2026-12-04');
    expect(g.monthsLeft).toBe(7);
    expect(g.remainingPaise).toBe(90_000_00);
    expect(g.perMonthPaise).toBe(12_858_00);
    expect(g.percent).toBe(10);
  });

  it('asks for everything this month when the date is this month or past, and caps at 100%', () => {
    expect(goalProgress(paise(5_000_00), paise(1_000_00), '2026-12-31', '2026-12-04').monthsLeft).toBe(1);
    expect(goalProgress(paise(5_000_00), paise(1_000_00), '2026-11-01', '2026-12-04')).toMatchObject({
      monthsLeft: 0,
      perMonthPaise: 4_000_00,
    });
    expect(goalProgress(paise(5_000_00), paise(6_000_00), null, '2026-12-04')).toMatchObject({
      percent: 100,
      remainingPaise: 0,
    });
  });
});
