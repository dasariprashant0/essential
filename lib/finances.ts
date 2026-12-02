import { newId, readJson, writeJson } from './storage';

const KEY = 'expenses.v1';

export const CATEGORIES = ['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Other'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Expense = {
  id: string;
  amount: number; // rupees
  category: Category;
  note: string;
  at: string; // ISO timestamp
};

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const formatINR = (amount: number) => inr.format(amount);

export async function loadExpenses(): Promise<Expense[]> {
  const expenses = await readJson<Expense[]>(KEY, []);
  return expenses.sort((a, b) => b.at.localeCompare(a.at));
}

export async function addExpense(amount: number, category: Category, note: string): Promise<Expense[]> {
  const expenses = await loadExpenses();
  expenses.push({ id: newId(), amount, category, note, at: new Date().toISOString() });
  await writeJson(KEY, expenses);
  return loadExpenses();
}

export async function deleteExpense(id: string): Promise<Expense[]> {
  const expenses = (await loadExpenses()).filter((e) => e.id !== id);
  await writeJson(KEY, expenses);
  return expenses;
}

export function monthTotal(expenses: Expense[], ref = new Date()): number {
  return expenses
    .filter((e) => {
      const d = new Date(e.at);
      return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
    })
    .reduce((sum, e) => sum + e.amount, 0);
}
