// Item schedules and occurrence expansion (docs/architecture/data-model.md#schedule-json).

import {
  addDays,
  isLocalDate,
  isLocalTime,
  maxDate,
  minDate,
  weekdayOf,
  WEEKDAYS,
  type LocalDate,
  type LocalTime,
  type Weekday,
} from './local-date';
import { err, ok, type Result } from './result';
import { expandRRule, parseRRule, type RRule } from './rrule';
import { isValidTimeZone } from './zone';

export type Schedule =
  | { kind: 'once'; on: LocalDate; at?: LocalTime; tz: string }
  | { kind: 'repeat'; rrule: string; start: LocalDate; at?: LocalTime; tz: string; until?: LocalDate }
  | { kind: 'expiry'; expiresOn: LocalDate; tz: string; renewEveryMonths?: number }
  | { kind: 'daily_service'; days: Weekday[]; tz: string; start?: LocalDate; at?: LocalTime };

/** One dated instance of an item. Identity is item id + `on`. */
export type Occurrence = { on: LocalDate; at?: LocalTime };

export type ScheduleError =
  | 'schedule_invalid_date'
  | 'schedule_invalid_time'
  | 'schedule_invalid_zone'
  | 'schedule_no_days'
  | 'rrule_invalid'
  | 'rrule_unsupported';

export function validateSchedule(s: Schedule): Result<Schedule, ScheduleError> {
  if (!isValidTimeZone(s.tz)) return err('schedule_invalid_zone', s.tz);
  const at = 'at' in s ? s.at : undefined;
  if (at !== undefined && !isLocalTime(at)) return err('schedule_invalid_time', at);
  switch (s.kind) {
    case 'once':
      if (!isLocalDate(s.on)) return err('schedule_invalid_date', s.on);
      break;
    case 'repeat': {
      if (!isLocalDate(s.start)) return err('schedule_invalid_date', s.start);
      if (s.until !== undefined && !isLocalDate(s.until)) return err('schedule_invalid_date', s.until);
      const r = parseRRule(s.rrule);
      if (!r.ok) return r;
      break;
    }
    case 'expiry':
      if (!isLocalDate(s.expiresOn)) return err('schedule_invalid_date', s.expiresOn);
      break;
    case 'daily_service':
      if (s.days.length === 0 || s.days.some((d) => !WEEKDAYS.includes(d))) return err('schedule_no_days');
      if (s.start !== undefined && !isLocalDate(s.start)) return err('schedule_invalid_date', s.start);
      break;
  }
  return ok(s);
}

const parsed = new Map<string, RRule>();

function rruleOf(text: string): RRule {
  let rule = parsed.get(text);
  if (!rule) {
    const r = parseRRule(text);
    if (!r.ok) throw new Error(`Invalid rrule reached expansion: ${text} (${r.error})`);
    rule = r.value;
    parsed.set(text, rule);
  }
  return rule;
}

const withAt = (on: LocalDate, at: LocalTime | undefined): Occurrence =>
  at === undefined ? { on } : { on, at };

/** Occurrences with `on` in [from, to] inclusive, in date order. The schedule must be valid. */
export function occurrences(s: Schedule, from: LocalDate, to: LocalDate): Occurrence[] {
  if (from > to) return [];
  switch (s.kind) {
    case 'once':
      return s.on >= from && s.on <= to ? [withAt(s.on, s.at)] : [];
    case 'expiry':
      return s.expiresOn >= from && s.expiresOn <= to ? [{ on: s.expiresOn }] : [];
    case 'repeat': {
      const end = s.until ? minDate(to, s.until) : to;
      return expandRRule(rruleOf(s.rrule), s.start, from, end).map((d) => withAt(d, s.at));
    }
    case 'daily_service': {
      const out: Occurrence[] = [];
      for (let d = s.start ? maxDate(from, s.start) : from; d <= to; d = addDays(d, 1)) {
        if (s.days.includes(weekdayOf(d))) out.push(withAt(d, s.at));
      }
      return out;
    }
  }
}

/** The first occurrence on or after `from`, looking up to `horizonYears` ahead. Feeds `items.next_due_on`. */
export function nextOccurrence(s: Schedule, from: LocalDate, horizonYears = 10): Occurrence | undefined {
  if (s.kind === 'once') return s.on >= from ? withAt(s.on, s.at) : undefined;
  if (s.kind === 'expiry') return s.expiresOn >= from ? { on: s.expiresOn } : undefined;
  let start = from;
  for (let year = 0; year < horizonYears; year++) {
    const end = addDays(start, 365);
    const found = occurrences(s, start, end)[0];
    if (found) return found;
    start = addDays(end, 1);
  }
  return undefined;
}
