// What Today shows: open occurrences that are overdue, due today, and coming up.

import { addDays, diffDays, type LocalDate } from './local-date';
import { occurrences, type Occurrence, type Schedule } from './schedule';

export type AgendaItem = { id: string; schedule: Schedule };
export type AgendaEntry<T extends AgendaItem> = { item: T; occurrence: Occurrence; daysAway: number };

export function agenda<T extends AgendaItem>(
  items: readonly T[],
  answered: ReadonlySet<string>,
  today: LocalDate,
  options: { lookBackDays?: number; aheadDays?: number } = {},
): { overdue: AgendaEntry<T>[]; today: AgendaEntry<T>[]; upcoming: AgendaEntry<T>[] } {
  const back = options.lookBackDays ?? 30;
  const ahead = options.aheadDays ?? 7;
  const out = {
    overdue: [] as AgendaEntry<T>[],
    today: [] as AgendaEntry<T>[],
    upcoming: [] as AgendaEntry<T>[],
  };
  for (const item of items) {
    // Daily services only matter today; their past days are attendance history, not overdue work.
    const from = item.schedule.kind === 'daily_service' ? today : addDays(today, -back);
    const to = item.schedule.kind === 'daily_service' ? today : addDays(today, ahead);
    for (const occurrence of occurrences(item.schedule, from, to)) {
      if (answered.has(`${item.id}:${occurrence.on}`)) continue;
      const entry = { item, occurrence, daysAway: diffDays(occurrence.on, today) };
      if (entry.daysAway < 0) out.overdue.push(entry);
      else if (entry.daysAway === 0) out.today.push(entry);
      else out.upcoming.push(entry);
    }
  }
  const byDate = (a: AgendaEntry<T>, b: AgendaEntry<T>) =>
    a.occurrence.on === b.occurrence.on
      ? (a.occurrence.at ?? '') < (b.occurrence.at ?? '')
        ? -1
        : 1
      : a.occurrence.on < b.occurrence.on
        ? -1
        : 1;
  out.overdue.sort(byDate);
  out.today.sort(byDate);
  out.upcoming.sort(byDate);
  return out;
}
