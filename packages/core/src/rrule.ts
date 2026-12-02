// The subset of RFC 5545 recurrence rules that Munshi templates need, expanded over local dates (ADR 0016).
// Supported: FREQ (DAILY, WEEKLY, MONTHLY, YEARLY), INTERVAL, COUNT, UNTIL, BYDAY (with ordinals in
// MONTHLY and in YEARLY with BYMONTH), BYMONTHDAY (negative counts from the month's end), BYMONTH, BYSETPOS.
// WKST is always Monday. One deliberate deviation: when the day comes from the start date
// (no BYMONTHDAY/BYDAY), a day the month lacks clamps to its last day instead of being skipped,
// so a bill due on the 31st still reminds in February and a 29 Feb birthday rings on 28 Feb.

import {
  addDays,
  daysInMonth,
  isoWeekday,
  isLocalDate,
  makeDate,
  toEpochDay,
  WEEKDAYS,
  ymd,
  type LocalDate,
  type Weekday,
} from './local-date';
import { err, ok, type Result } from './result';

export type Freq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export type RRule = {
  freq: Freq;
  interval: number;
  count?: number;
  until?: LocalDate;
  byDay?: { weekday: Weekday; nth?: number }[];
  byMonthDay?: number[];
  byMonth?: number[];
  bySetPos?: number[];
};

export type RRuleError = 'rrule_invalid' | 'rrule_unsupported';

const ints = (value: string) => value.split(',').map((v) => (/^[+-]?\d+$/.test(v) ? Number(v) : NaN));

export function parseRRule(input: string): Result<RRule, RRuleError> {
  const parts = input
    .replace(/^RRULE:/i, '')
    .split(';')
    .filter(Boolean);
  const rule: Partial<RRule> = { interval: 1 };
  for (const part of parts) {
    const [key, value] = part.split('=') as [string, string | undefined];
    if (!value) return err('rrule_invalid', part);
    switch (key.toUpperCase()) {
      case 'FREQ':
        if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(value)) return err('rrule_unsupported', part);
        rule.freq = value as Freq;
        break;
      case 'INTERVAL':
      case 'COUNT': {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1) return err('rrule_invalid', part);
        if (key === 'INTERVAL') rule.interval = n;
        else rule.count = n;
        break;
      }
      case 'UNTIL': {
        const m = /^(\d{4})(\d{2})(\d{2})(T\d{6}Z?)?$/.exec(value);
        const date = m ? `${m[1]}-${m[2]}-${m[3]}` : '';
        if (!isLocalDate(date)) return err('rrule_invalid', part);
        rule.until = date;
        break;
      }
      case 'BYDAY': {
        const days = [];
        for (const v of value.split(',')) {
          const m = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(v);
          if (!m) return err('rrule_invalid', part);
          const nth = m[1] === undefined ? undefined : Number(m[1]);
          if (nth === 0 || (nth !== undefined && Math.abs(nth) > 5)) return err('rrule_invalid', part);
          days.push(nth === undefined ? { weekday: m[2] as Weekday } : { weekday: m[2] as Weekday, nth });
        }
        rule.byDay = days;
        break;
      }
      case 'BYMONTHDAY': {
        const v = ints(value);
        if (v.some((n) => !Number.isInteger(n) || n === 0 || Math.abs(n) > 31))
          return err('rrule_invalid', part);
        rule.byMonthDay = v;
        break;
      }
      case 'BYMONTH': {
        const v = ints(value);
        if (v.some((n) => !Number.isInteger(n) || n < 1 || n > 12)) return err('rrule_invalid', part);
        rule.byMonth = v;
        break;
      }
      case 'BYSETPOS': {
        const v = ints(value);
        if (v.some((n) => !Number.isInteger(n) || n === 0 || Math.abs(n) > 366))
          return err('rrule_invalid', part);
        rule.bySetPos = v;
        break;
      }
      case 'WKST':
        if (value !== 'MO') return err('rrule_unsupported', part);
        break;
      default:
        return err('rrule_unsupported', part);
    }
  }
  if (!rule.freq) return err('rrule_invalid', 'FREQ is required');
  if (rule.count !== undefined && rule.until !== undefined) return err('rrule_invalid', 'COUNT and UNTIL');
  const hasOrdinal = rule.byDay?.some((d) => d.nth !== undefined);
  if (hasOrdinal && !(rule.freq === 'MONTHLY' || (rule.freq === 'YEARLY' && rule.byMonth))) {
    return err('rrule_unsupported', 'BYDAY ordinals need MONTHLY, or YEARLY with BYMONTH');
  }
  if (rule.byDay && rule.freq === 'YEARLY' && !rule.byMonth) {
    return err('rrule_unsupported', 'YEARLY BYDAY needs BYMONTH');
  }
  return ok(rule as RRule);
}

/** Days of one month that match BYMONTHDAY / BYDAY, or the start day (clamped) when neither is set. */
function daysInMonthFor(rule: RRule, year: number, month: number, startDay: number): number[] {
  const last = daysInMonth(year, month);
  let monthDays: number[] | undefined;
  if (rule.byMonthDay) {
    monthDays = rule.byMonthDay.map((d) => (d > 0 ? d : last + d + 1)).filter((d) => d >= 1 && d <= last);
  }
  let weekDays: number[] | undefined;
  if (rule.byDay) {
    const firstWeekday = isoWeekday(makeDate(year, month, 1));
    weekDays = [];
    for (const { weekday, nth } of rule.byDay) {
      const wd = WEEKDAYS.indexOf(weekday) + 1;
      const first = 1 + ((wd - firstWeekday + 7) % 7);
      const all: number[] = [];
      for (let d = first; d <= last; d += 7) all.push(d);
      if (nth === undefined) weekDays.push(...all);
      else {
        const pick = nth > 0 ? all[nth - 1] : all[all.length + nth];
        if (pick !== undefined) weekDays.push(pick);
      }
    }
  }
  if (monthDays && weekDays) return monthDays.filter((d) => weekDays.includes(d));
  return monthDays ?? weekDays ?? [Math.min(startDay, last)];
}

function applySetPos(dates: LocalDate[], setPos: number[] | undefined): LocalDate[] {
  if (!setPos) return dates;
  const picked = setPos.map((p) => (p > 0 ? dates[p - 1] : dates[dates.length + p]));
  return [...new Set(picked.filter((d): d is LocalDate => d !== undefined))].sort();
}

/** Candidate dates in period `k` (k = 0 is the period containing `start`), sorted. */
function period(rule: RRule, start: LocalDate, k: number): LocalDate[] {
  const s = ymd(start);
  const step = k * rule.interval;
  let dates: LocalDate[];
  switch (rule.freq) {
    case 'DAILY':
      dates = [addDays(start, step)];
      break;
    case 'WEEKLY': {
      const monday = addDays(start, 1 - isoWeekday(start) + step * 7);
      const wds = rule.byDay ? rule.byDay.map((d) => WEEKDAYS.indexOf(d.weekday)) : [isoWeekday(start) - 1];
      dates = [...new Set(wds)].sort((a, b) => a - b).map((i) => addDays(monday, i));
      break;
    }
    case 'MONTHLY': {
      const index = s.year * 12 + (s.month - 1) + step;
      const year = Math.floor(index / 12);
      const month = (index % 12) + 1;
      dates = daysInMonthFor(rule, year, month, s.day).map((d) => makeDate(year, month, d));
      break;
    }
    case 'YEARLY': {
      const year = s.year + step;
      const months = rule.byMonth ?? [s.month];
      dates = [...months]
        .sort((a, b) => a - b)
        .flatMap((month) => daysInMonthFor(rule, year, month, s.day).map((d) => makeDate(year, month, d)));
      break;
    }
  }
  dates = [...new Set(dates)].sort();
  if (rule.freq === 'DAILY' && rule.byDay) {
    const allowed = rule.byDay.map((d) => d.weekday);
    dates = dates.filter((d) => allowed.includes(WEEKDAYS[isoWeekday(d) - 1]!));
  }
  if (rule.freq === 'DAILY' && rule.byMonthDay) {
    dates = dates.filter((d) => {
      const { year, month, day } = ymd(d);
      const last = daysInMonth(year, month);
      return rule.byMonthDay!.some((m) => (m > 0 ? m : last + m + 1) === day);
    });
  }
  if (rule.byMonth && rule.freq !== 'YEARLY')
    dates = dates.filter((d) => rule.byMonth!.includes(ymd(d).month));
  return applySetPos(dates, rule.bySetPos);
}

/** First period that can contain `from`, so expansion doesn't walk from a start years back. */
function firstPeriod(rule: RRule, start: LocalDate, from: LocalDate): number {
  if (rule.count !== undefined || from <= start) return 0;
  const s = ymd(start);
  const f = ymd(from);
  let units: number;
  switch (rule.freq) {
    case 'DAILY':
      units = toEpochDay(from) - toEpochDay(start);
      break;
    case 'WEEKLY':
      units = Math.floor((toEpochDay(from) - toEpochDay(start)) / 7);
      break;
    case 'MONTHLY':
      units = (f.year - s.year) * 12 + (f.month - s.month);
      break;
    case 'YEARLY':
      units = f.year - s.year;
      break;
  }
  return Math.max(0, Math.floor(units / rule.interval) - 1);
}

/** The first calendar day of period `k`. Periods never overlap, so this bounds the expansion. */
function periodStart(rule: RRule, start: LocalDate, k: number): LocalDate {
  const s = ymd(start);
  const step = k * rule.interval;
  switch (rule.freq) {
    case 'DAILY':
      return addDays(start, step);
    case 'WEEKLY':
      return addDays(start, 1 - isoWeekday(start) + step * 7);
    case 'MONTHLY': {
      const index = s.year * 12 + (s.month - 1) + step;
      return makeDate(Math.floor(index / 12), (index % 12) + 1, 1);
    }
    case 'YEARLY':
      return makeDate(s.year + step, 1, 1);
  }
}

const MAX_PERIODS = 100_000;

/** Occurrence dates of `rule` starting at `start`, within [from, to] inclusive. */
export function expandRRule(rule: RRule, start: LocalDate, from: LocalDate, to: LocalDate): LocalDate[] {
  const out: LocalDate[] = [];
  let seen = 0;
  const first = firstPeriod(rule, start, from);
  for (let k = first; k < first + MAX_PERIODS; k++) {
    if (periodStart(rule, start, k) > to) break;
    for (const d of period(rule, start, k)) {
      if (d < start) continue;
      if (rule.until && d > rule.until) return out;
      seen++;
      if (rule.count !== undefined && seen > rule.count) return out;
      if (d > to) return out;
      if (d >= from) out.push(d);
    }
  }
  return out;
}
