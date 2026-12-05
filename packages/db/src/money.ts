// What the Money tab shows for one month (docs/product/screens.md#money-and-home-help).

import {
  addDays,
  daysInMonth,
  deliveryBill,
  instantToLocal,
  localToInstant,
  makeDate,
  money,
  occurrences,
  salarySlip,
  sumPaise,
  toIso,
  type Attendance,
  type LocalDate,
  type Paise,
  type SalarySlip,
} from '@munshi/core';
import { and, eq, gte, inArray, isNull, lt } from 'drizzle-orm';

import type { Db } from './client';
import { answeredOccurrences, liveItems, type Item, type LogEntry } from './items';
import { logEntries, people } from './schema';

const { paise } = money;

export type Month = { year: number; month: number };
export type Person = { id: string; name: string; phone: string | null; upiId: string | null };

export type BillRow = {
  item: Item;
  occurrenceOn: LocalDate;
  amountPaise: Paise | null;
  state: 'paid' | 'due' | 'overdue';
};

export type IouRow = {
  item: Item;
  person: Person | null;
  amountPaise: Paise;
  settledPaise: Paise;
  outstandingPaise: Paise;
  dueOn: LocalDate | null;
  overdue: boolean;
};

export type HelpRow = {
  item: Item;
  person: Person | null;
  kind: 'salary' | 'delivery';
  attendance: Attendance;
  slip: SalarySlip | null;
  duePaise: Paise;
  paidPaise: Paise;
};

export type MoneyMonth = {
  month: Month;
  bills: BillRow[];
  owedToYou: IouRow[];
  youOwe: IouRow[];
  homeHelp: HelpRow[];
  totals: { duePaise: Paise; paidPaise: Paise; owedToYouPaise: Paise; youOwePaise: Paise };
};

export type MoneyOptions = {
  tz: string;
  now: number;
  /** Leaves per month that are not deducted from salary. */
  paidLeaves?: number;
};

/** Templates billed per delivery rather than a monthly salary. */
export const DELIVERY_TEMPLATES: ReadonlySet<string> = new Set([
  'home_help.milk',
  'home_help.newspaper',
  'home_help.water_can',
]);

export const DEFAULT_PAID_LEAVES = 2;

/** Money lent or borrowed: settled by part payments until nothing is left. */
const ATTENDANCE = new Set(['came', 'half_day', 'leave', 'holiday', 'delivered', 'skipped']);

export const isIou = (item: Item) => item.templateId.startsWith('lent.');

/** How much of a loan has come back (or been paid back), and what is left. */
export function iouBalance(
  item: Item,
  logs: readonly LogEntry[],
): { settledPaise: Paise; outstandingPaise: Paise } {
  const settleKind = item.moneyDirection === 'receive' ? 'received' : 'paid';
  const settled = sumPaise(
    logs.filter((l) => !l.deletedAt && l.kind === settleKind).map((l) => l.amountPaise),
  );
  return { settledPaise: settled, outstandingPaise: paise(Math.max(0, (item.amountPaise ?? 0) - settled)) };
}

export function monthBounds(m: Month): { first: LocalDate; last: LocalDate } {
  return {
    first: makeDate(m.year, m.month, 1),
    last: makeDate(m.year, m.month, daysInMonth(m.year, m.month)),
  };
}

export function shiftMonth(m: Month, by: number): Month {
  const index = m.year * 12 + (m.month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function peopleById(db: Db, ids: string[]): Map<string, Person> {
  if (ids.length === 0) return new Map();
  const rows = db
    .select({ id: people.id, name: people.name, phone: people.phone, upiId: people.upiId })
    .from(people)
    .where(inArray(people.id, ids))
    .all();
  return new Map(rows.map((p) => [p.id, p]));
}

function logsFor(db: Db, itemIds: string[]): LogEntry[] {
  if (itemIds.length === 0) return [];
  return db
    .select()
    .from(logEntries)
    .where(and(inArray(logEntries.itemId, itemIds), isNull(logEntries.deletedAt)))
    .all();
}

export function moneyMonth(db: Db, month: Month, options: MoneyOptions): MoneyMonth {
  const { first, last } = monthBounds(month);
  const today = instantToLocal(options.now, options.tz).date;
  const all = liveItems(db).filter((i) => i.moneyDirection !== null);
  const answered = answeredOccurrences(db, new Set(all.map((i) => i.id)));
  const logs = logsFor(
    db,
    all.map((i) => i.id),
  );
  const logsByItem = new Map<string, LogEntry[]>();
  for (const l of logs) logsByItem.set(l.itemId!, [...(logsByItem.get(l.itemId!) ?? []), l]);
  const who = peopleById(db, [...new Set(all.map((i) => i.personId).filter((p): p is string => !!p))]);
  const personOf = (i: Item) => (i.personId ? (who.get(i.personId) ?? null) : null);
  const inMonth = (l: LogEntry) => {
    const on = l.occurrenceOn ?? instantToLocal(Date.parse(l.occurredAt), options.tz).date;
    return on >= first && on <= last;
  };

  const bills: BillRow[] = [];
  const owedToYou: IouRow[] = [];
  const youOwe: IouRow[] = [];
  const homeHelp: HelpRow[] = [];

  for (const item of all) {
    const itemLogs = logsByItem.get(item.id) ?? [];
    if (isIou(item)) {
      const amount = paise(item.amountPaise ?? 0);
      // The planner clears next_due_on once a one-off date passes; the promised date still matters.
      const dueOn = item.schedule.kind === 'once' ? item.schedule.on : item.nextDueOn;
      const { settledPaise: settled, outstandingPaise: outstanding } = iouBalance(item, itemLogs);
      if (outstanding === 0) continue;
      const row: IouRow = {
        item,
        person: personOf(item),
        amountPaise: amount,
        settledPaise: settled,
        outstandingPaise: outstanding,
        dueOn,
        overdue: dueOn !== null && dueOn < today,
      };
      (item.moneyDirection === 'receive' ? owedToYou : youOwe).push(row);
      continue;
    }

    if (item.schedule.kind === 'daily_service') {
      if (item.moneyDirection !== 'pay') continue;
      const monthLogs = itemLogs.filter(inMonth);
      const scheduled = occurrences(item.schedule, first, last);
      // Nothing to pay for months before she started.
      if (scheduled.length === 0) continue;
      const isDelivery = DELIVERY_TEMPLATES.has(item.templateId);
      // One mark per scheduled day, the latest wins, so marking a day twice can't deduct twice.
      const scheduledDays = new Set(scheduled.map((o) => o.on));
      const marks = new Map<string, LogEntry>();
      for (const l of monthLogs) {
        const kind = isDelivery && l.kind === 'done' ? 'delivered' : l.kind;
        if (!ATTENDANCE.has(kind) || !l.occurrenceOn || !scheduledDays.has(l.occurrenceOn)) continue;
        const prev = marks.get(l.occurrenceOn);
        if (!prev || prev.occurredAt <= l.occurredAt) marks.set(l.occurrenceOn, { ...l, kind });
      }
      const attendance: Attendance = {};
      for (const l of marks.values()) {
        const kind = l.kind as keyof Attendance;
        attendance[kind] = (attendance[kind] ?? 0) + 1;
      }
      // A big advance (festival, hospital) is paid back over months: what last month's pay couldn't cover
      // comes off this month's. Earlier months are counted at the full rate, without leave deductions.
      const advanceIn = (from: LocalDate, to: LocalDate) =>
        sumPaise(
          itemLogs
            .filter((l) => l.kind === 'advance')
            .filter((l) => {
              const on = l.occurrenceOn ?? instantToLocal(Date.parse(l.occurredAt), options.tz).date;
              return on >= from && on <= to;
            })
            .map((l) => l.amountPaise),
        );
      let carry = 0;
      for (let back = 24; back >= 1; back--) {
        const b = monthBounds(shiftMonth(month, -back));
        const owed = occurrences(item.schedule, b.first, b.last).length > 0 ? (item.amountPaise ?? 0) : 0;
        carry = Math.max(0, carry + advanceIn(b.first, b.last) - owed);
      }
      const advances = paise(
        sumPaise(monthLogs.filter((l) => l.kind === 'advance').map((l) => l.amountPaise)) + carry,
      );
      const paid = sumPaise(monthLogs.filter((l) => l.kind === 'paid').map((l) => l.amountPaise));
      const rate = paise(item.amountPaise ?? 0);
      if (isDelivery) {
        // Each delivery is the usual quantity unless the log says otherwise.
        const usual = typeof item.fields.quantity === 'number' ? item.fields.quantity : 1;
        const units = [...marks.values()]
          .filter((l) => l.kind === 'delivered')
          .reduce((n, l) => n + (l.quantity ?? usual), 0);
        homeHelp.push({
          item,
          person: personOf(item),
          kind: 'delivery',
          attendance,
          slip: null,
          duePaise: paise(Math.max(0, deliveryBill(rate, units) - paid)),
          paidPaise: paid,
        });
      } else {
        // Joined mid-month: pay for the scheduled days she was there, out of the month's full schedule.
        const full = occurrences({ ...item.schedule, start: undefined }, first, last).length;
        const salary = full > scheduled.length ? money.multiply(rate, scheduled.length / full) : rate;
        const slip = salarySlip({
          salary,
          scheduledDays: scheduled.length,
          attendance,
          advances,
          paidLeaves: options.paidLeaves ?? DEFAULT_PAID_LEAVES,
        });
        homeHelp.push({
          item,
          person: personOf(item),
          kind: 'salary',
          attendance,
          slip,
          duePaise: paise(Math.max(0, slip.due - paid)),
          paidPaise: paid,
        });
      }
      continue;
    }

    if (item.moneyDirection !== 'pay') continue;
    for (const occ of occurrences(item.schedule, first, last)) {
      const paidLog = itemLogs.find((l) => l.occurrenceOn === occ.on && l.kind === 'paid');
      const isPaid = answered.has(`${item.id}:${occ.on}`);
      bills.push({
        item,
        occurrenceOn: occ.on,
        amountPaise:
          paidLog?.amountPaise != null
            ? paise(paidLog.amountPaise)
            : item.amountPaise === null
              ? null
              : paise(item.amountPaise),
        state: isPaid ? 'paid' : occ.on < today ? 'overdue' : 'due',
      });
    }
  }

  bills.sort((a, b) => a.occurrenceOn.localeCompare(b.occurrenceOn));
  const byDue = (a: IouRow, b: IouRow) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999');
  owedToYou.sort(byDue);
  youOwe.sort(byDue);

  // Paid counts every payment logged this month, including salaries and bills since deleted.
  const start = toIso(localToInstant(first, '00:00', options.tz));
  const end = toIso(localToInstant(addDays(last, 1), '00:00', options.tz));
  const paidRows = db
    .select({ amount: logEntries.amountPaise })
    .from(logEntries)
    .where(
      and(
        eq(logEntries.kind, 'paid'),
        isNull(logEntries.deletedAt),
        gte(logEntries.occurredAt, start),
        lt(logEntries.occurredAt, end),
      ),
    )
    .all();

  return {
    month,
    bills,
    owedToYou,
    youOwe,
    homeHelp,
    totals: {
      duePaise: sumPaise([
        ...bills.filter((b) => b.state !== 'paid').map((b) => b.amountPaise),
        ...homeHelp.map((h) => h.duePaise),
      ]),
      paidPaise: sumPaise(paidRows.map((r) => r.amount)),
      owedToYouPaise: sumPaise(owedToYou.map((r) => r.outstandingPaise)),
      youOwePaise: sumPaise(youOwe.map((r) => r.outstandingPaise)),
    },
  };
}
