import { describe, expect, it } from 'vitest';

import { formatPercent, parsePercent, planBudget, STARTER_PLANS, type BudgetPart } from './budget';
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
