// The salary plan and spending against it (ADR 0018). One plan per space, applied to every month.

import {
  addDays,
  instantToLocal,
  localToInstant,
  money,
  planBudget,
  sumPaise,
  toIso,
  type BudgetPart,
  goalProgress,
  type BudgetPlan,
  type GoalProgress,
  type PartRole,
  type Paise,
} from '@munshi/core';
import { and, asc, eq, gte, isNull, lt } from 'drizzle-orm';

import type { Db, WriteContext } from './client';
import { addLogEntry, type LogEntry } from './items';
import { monthBounds, moneyMonth, type MoneyOptions, type Month } from './money';
import { budgetParts, budgets, logEntries } from './schema';
import { insertRow, softDelete, updateRow, type Row } from './write';

export type Budget = Row<'budgets'>;
export type BudgetPartRow = Row<'budget_parts'>;
export type PartDraft = {
  name: string;
  role: PartRole;
  share: 'amount' | 'percent';
  amountPaise: number | null;
  percentBp: number | null;
  /** Savings parts only: a goal to reach. */
  targetPaise?: number | null;
  targetOn?: string | null;
};

export function getBudget(db: Db): { budget: Budget; parts: BudgetPartRow[] } | null {
  const budget = db.select().from(budgets).where(isNull(budgets.deletedAt)).get();
  if (!budget) return null;
  const parts = db
    .select()
    .from(budgetParts)
    .where(and(eq(budgetParts.budgetId, budget.id), isNull(budgetParts.deletedAt)))
    .orderBy(asc(budgetParts.sortOrder), asc(budgetParts.id))
    .all();
  return { budget, parts };
}

/** Creates the plan on first save, then updates it. */
export function saveIncome(
  db: Db,
  ctx: WriteContext,
  income: { incomePaise: number; payDay: number },
): Budget {
  const payDay = Math.min(31, Math.max(1, Math.round(income.payDay)));
  const current = getBudget(db)?.budget;
  return current
    ? updateRow(db, ctx, 'budgets', current.id, { incomePaise: income.incomePaise, payDay })
    : insertRow(db, ctx, 'budgets', { incomePaise: income.incomePaise, payDay });
}

export function addPart(db: Db, ctx: WriteContext, budgetId: string, draft: PartDraft): BudgetPartRow {
  const last = getBudget(db)?.parts.at(-1)?.sortOrder ?? 0;
  return insertRow(db, ctx, 'budget_parts', { ...clean(draft), budgetId, sortOrder: last + 10 });
}

export const updatePart = (db: Db, ctx: WriteContext, id: string, draft: PartDraft): BudgetPartRow =>
  updateRow(db, ctx, 'budget_parts', id, clean(draft));

export const deletePart = (db: Db, ctx: WriteContext, id: string): BudgetPartRow =>
  softDelete(db, ctx, 'budget_parts', id);

/** A part keeps only the value its share uses. */
function clean(d: PartDraft): PartDraft {
  const goal =
    d.role === 'savings' && d.targetPaise
      ? { targetPaise: d.targetPaise, targetOn: d.targetOn ?? null }
      : { targetPaise: null, targetOn: null };
  return d.share === 'percent'
    ? { ...d, ...goal, amountPaise: null, percentBp: d.percentBp ?? 0 }
    : { ...d, ...goal, percentBp: null, amountPaise: d.amountPaise ?? 0 };
}

export function addExpense(
  db: Db,
  ctx: WriteContext,
  e: { partId: string; amountPaise: number; occurredAt: string; note: string | null },
): LogEntry {
  return addLogEntry(db, ctx, {
    itemId: null,
    occurrenceOn: null,
    occurredAt: e.occurredAt,
    kind: 'expense',
    amountPaise: e.amountPaise,
    quantity: null,
    category: null,
    method: null,
    note: e.note,
    partId: e.partId,
  });
}

export type BudgetMonth = {
  budget: Budget;
  parts: BudgetPartRow[];
  plan: BudgetPlan;
  /** Bills, EMIs and home help that fall in this month, paid or not. */
  committedPaise: Paise;
  expenses: LogEntry[];
  /** Savings goals by part id, counting everything ever logged to the part. */
  goals: Map<string, GoalProgress>;
};

const asPart = (p: BudgetPartRow): BudgetPart => ({
  id: p.id,
  name: p.name,
  role: p.role,
  share: p.share,
  amountPaise: p.amountPaise,
  percentBp: p.percentBp,
});

export function budgetMonth(db: Db, month: Month, options: MoneyOptions): BudgetMonth | null {
  const found = getBudget(db);
  if (!found) return null;
  const { first, last } = monthBounds(month);
  const start = toIso(localToInstant(first, '00:00', options.tz));
  const end = toIso(localToInstant(addDays(last, 1), '00:00', options.tz));
  const expenses = db
    .select()
    .from(logEntries)
    .where(
      and(
        eq(logEntries.kind, 'expense'),
        isNull(logEntries.deletedAt),
        gte(logEntries.occurredAt, start),
        lt(logEntries.occurredAt, end),
      ),
    )
    .all()
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const spent = new Map<string, Paise>();
  for (const e of expenses) {
    if (!e.partId) continue;
    spent.set(e.partId, money.add(spent.get(e.partId) ?? money.paise(0), money.paise(e.amountPaise ?? 0)));
  }
  const m = moneyMonth(db, month, options);
  const committed = sumPaise([
    ...m.bills.map((b) => b.amountPaise),
    ...m.homeHelp.map((h) => h.duePaise + h.paidPaise),
  ]);
  const goals = new Map<string, GoalProgress>();
  const goalParts = found.parts.filter((p) => p.targetPaise);
  if (goalParts.length > 0) {
    const today = instantToLocal(options.now, options.tz).date;
    const all = db
      .select({ partId: logEntries.partId, amount: logEntries.amountPaise })
      .from(logEntries)
      .where(and(eq(logEntries.kind, 'expense'), isNull(logEntries.deletedAt)))
      .all();
    for (const p of goalParts) {
      const saved = sumPaise(all.filter((e) => e.partId === p.id).map((e) => e.amount));
      goals.set(p.id, goalProgress(money.paise(p.targetPaise!), saved, p.targetOn, today));
    }
  }
  return {
    goals,
    budget: found.budget,
    parts: found.parts,
    plan: planBudget(money.paise(found.budget.incomePaise), found.parts.map(asPart), spent),
    committedPaise: committed,
    expenses,
  };
}

/** The local date an expense was spent on, for lists. */
export const expenseDate = (e: LogEntry, tz: string) => instantToLocal(Date.parse(e.occurredAt), tz).date;
