// What the Things month view shows: every occurrence in a calendar month, grouped by day.

import { daysInMonth, isoWeekday, makeDate, type LocalDate } from './local-date';
import { occurrences, type Occurrence } from './schedule';
import type { AgendaItem } from './agenda';

export type MonthDay<T extends AgendaItem> = {
  on: LocalDate;
  entries: { item: T; occurrence: Occurrence }[];
};

/**
 * Days of `year`-`month` (1-12) with their occurrences. Daily services are left out: they would mark
 * every day and hide the dates that matter. `leading` is how many blank cells come before day 1 in a
 * Monday-first grid.
 */
export function monthDays<T extends AgendaItem>(
  items: readonly T[],
  year: number,
  month: number,
): { leading: number; days: MonthDay<T>[] } {
  const count = daysInMonth(year, month);
  const first = makeDate(year, month, 1);
  const last = makeDate(year, month, count);
  const days: MonthDay<T>[] = Array.from({ length: count }, (_, i) => ({
    on: makeDate(year, month, i + 1),
    entries: [],
  }));
  for (const item of items) {
    if (item.schedule.kind === 'daily_service') continue;
    for (const occurrence of occurrences(item.schedule, first, last)) {
      days[Number(occurrence.on.slice(8, 10)) - 1]!.entries.push({ item, occurrence });
    }
  }
  for (const d of days)
    d.entries.sort((a, b) => ((a.occurrence.at ?? '') < (b.occurrence.at ?? '') ? -1 : 1));
  return { leading: isoWeekday(first) - 1, days };
}

/** Moves a year and month by `by` months. */
export function shiftMonth(year: number, month: number, by: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}
