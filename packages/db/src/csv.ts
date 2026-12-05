// A plain spreadsheet of everything logged: payments, attendance, expenses, renewals. Opens in Sheets
// or Excel. One-way: backups use the JSON file, not this.

import { instantToLocal, money, type Paise } from '@munshi/core';
import { asc, isNull } from 'drizzle-orm';

import type { Db } from './client';
import { budgetParts, items, logEntries } from './schema';

const cell = (v: string | number | null | undefined): string => {
  const raw = v == null ? '' : String(v);
  // A title like "=HYPERLINK(...)" would run as a formula in Sheets or Excel; numbers stay as they are.
  const s = /^[=+\-@\t\r]/.test(raw) && !/^-?\d+(\.\d+)?$/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Every live log entry, oldest first, with its item or budget part named. Amounts as plain decimals. */
export function exportCsv(db: Db, tz: string): string {
  const names = new Map<string, string>();
  for (const i of db.select({ id: items.id, title: items.title }).from(items).all()) names.set(i.id, i.title);
  for (const p of db.select({ id: budgetParts.id, name: budgetParts.name }).from(budgetParts).all())
    names.set(p.id, p.name);
  const rows = db
    .select()
    .from(logEntries)
    .where(isNull(logEntries.deletedAt))
    .orderBy(asc(logEntries.occurredAt))
    .all();
  const lines = [['date', 'for', 'what', 'amount', 'note'].join(',')];
  for (const r of rows) {
    const on = r.occurrenceOn ?? instantToLocal(Date.parse(r.occurredAt), tz).date;
    const what = names.get(r.itemId ?? r.partId ?? '') ?? '';
    const amount = r.amountPaise == null ? '' : money.toDecimalString(r.amountPaise as Paise);
    lines.push([on, what, r.kind, amount, r.note].map(cell).join(','));
  }
  return lines.join('\n') + '\n';
}
