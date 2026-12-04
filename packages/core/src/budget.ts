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
