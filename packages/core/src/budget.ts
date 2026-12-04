// Salary plan: split monthly income into parts, each a fixed amount or a share (ADR 0018).

import { paise, type Paise } from './money';
import { sumPaise } from './salary';

export type PartRole = 'needs' | 'wants' | 'savings' | 'other';

export type BudgetPart = {
  id: string;
  name: string;
  role: PartRole;
  share: 'amount' | 'percent';
  amountPaise: number | null;
  /** Basis points: 2000 is 20%. */
  percentBp: number | null;
};

export type PartPlan = {
  id: string;
  plannedPaise: Paise;
  spentPaise: Paise;
  /** Negative when spending went over the plan. */
  leftPaise: Paise;
};

export type BudgetPlan = {
  incomePaise: Paise;
  parts: PartPlan[];
  plannedPaise: Paise;
  /** Income not yet given to a part. Negative when the parts add up to more than the income. */
  unplannedPaise: Paise;
  spentPaise: Paise;
};

/** A share of income, rounded down to whole paise. */
export const shareOf = (income: Paise, percentBp: number): Paise =>
  paise(Math.floor((income * percentBp) / 10000));

export function plannedFor(income: Paise, part: BudgetPart): Paise {
  if (part.share === 'percent') return shareOf(income, part.percentBp ?? 0);
  return paise(part.amountPaise ?? 0);
}

export function planBudget(
  income: Paise,
  parts: readonly BudgetPart[],
  spentByPart: ReadonlyMap<string, Paise> = new Map(),
): BudgetPlan {
  const rows = parts.map((p) => {
    const planned = plannedFor(income, p);
    const spent = spentByPart.get(p.id) ?? paise(0);
    return { id: p.id, plannedPaise: planned, spentPaise: spent, leftPaise: paise(planned - spent) };
  });
  const planned = sumPaise(rows.map((r) => r.plannedPaise));
  return {
    incomePaise: income,
    parts: rows,
    plannedPaise: planned,
    unplannedPaise: paise(income - planned),
    spentPaise: sumPaise(rows.map((r) => r.spentPaise)),
  };
}

export type StarterId = 'balanced' | 'saver' | 'household';
export type StarterPartKey =
  'needs' | 'wants' | 'savings' | 'billsEmis' | 'groceries' | 'family' | 'spending' | 'emergency';

/** Ready-made splits. `key` names the part in i18n (`plan.starter.parts.<key>`). Each sums to 100%. */
export const STARTER_PLANS: Record<StarterId, { key: StarterPartKey; role: PartRole; percentBp: number }[]> =
  {
    balanced: [
      { key: 'needs', role: 'needs', percentBp: 5000 },
      { key: 'wants', role: 'wants', percentBp: 3000 },
      { key: 'savings', role: 'savings', percentBp: 2000 },
    ],
    saver: [
      { key: 'needs', role: 'needs', percentBp: 5000 },
      { key: 'savings', role: 'savings', percentBp: 3500 },
      { key: 'wants', role: 'wants', percentBp: 1500 },
    ],
    household: [
      { key: 'billsEmis', role: 'needs', percentBp: 3500 },
      { key: 'groceries', role: 'needs', percentBp: 1500 },
      { key: 'family', role: 'other', percentBp: 1000 },
      { key: 'savings', role: 'savings', percentBp: 2000 },
      { key: 'spending', role: 'wants', percentBp: 1500 },
      { key: 'emergency', role: 'savings', percentBp: 500 },
    ],
  };

/** Parses "20", "12.5" or "20%" into basis points, 1 to 10000. */
export function parsePercent(input: string): number | null {
  const m = /^\s*(\d{1,3})(?:\.(\d{1,2}))?\s*%?\s*$/.exec(input);
  if (!m) return null;
  const bp = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
  return bp >= 1 && bp <= 10000 ? bp : null;
}

export const formatPercent = (bp: number): string =>
  bp % 100 === 0 ? `${bp / 100}%` : `${(bp / 100).toFixed(bp % 10 === 0 ? 1 : 2)}%`;

export type GoalProgress = {
  savedPaise: Paise;
  remainingPaise: Paise;
  /** Whole months from this month to the target month, at least 1 while the date is ahead. 0 when past. */
  monthsLeft: number;
  /** What to put aside each month to reach the target on time, rounded up to whole rupees. */
  perMonthPaise: Paise;
  /** 0 to 100. */
  percent: number;
};

export function goalProgress(
  target: Paise,
  saved: Paise,
  targetOn: string | null,
  today: string,
): GoalProgress {
  const remaining = paise(Math.max(0, target - saved));
  let monthsLeft = 0;
  if (targetOn && targetOn >= today) {
    const [ty, tm] = targetOn.split('-').map(Number) as [number, number];
    const [y, m] = today.split('-').map(Number) as [number, number];
    monthsLeft = Math.max(1, (ty - y) * 12 + (tm - m) + 1);
  }
  const perMonthRaw = monthsLeft > 0 ? remaining / monthsLeft : remaining;
  return {
    savedPaise: saved,
    remainingPaise: remaining,
    monthsLeft,
    perMonthPaise: paise(Math.ceil(perMonthRaw / 100) * 100),
    percent: target > 0 ? Math.min(100, Math.floor((saved * 100) / target)) : 0,
  };
}
