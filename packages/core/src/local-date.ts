// Calendar dates (`YYYY-MM-DD`) and wall-clock times (`HH:mm`) with no time zone attached.
// Arithmetic runs on epoch day numbers, so it is exact and zone-free (ADR 0016).

export type LocalDate = string;
export type LocalTime = string;
export type Weekday = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU';

export const WEEKDAYS: readonly Weekday[] = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY_MS = 86_400_000;

export function isLocalDate(value: string): boolean {
  const m = DATE.exec(value);
  if (!m) return false;
  const month = Number(m[2]);
  const day = Number(m[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(Number(m[1]), month);
}

export const isLocalTime = (value: string): boolean => TIME.test(value);

export function ymd(date: LocalDate): { year: number; month: number; day: number } {
  const m = DATE.exec(date);
  if (!m) throw new Error(`Not a local date: ${date}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export const makeDate = (year: number, month: number, day: number): LocalDate =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
}

export function toEpochDay(date: LocalDate): number {
  const { year, month, day } = ymd(date);
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function fromEpochDay(epochDay: number): LocalDate {
  const d = new Date(epochDay * DAY_MS);
  return makeDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export const addDays = (date: LocalDate, days: number): LocalDate => fromEpochDay(toEpochDay(date) + days);

export const diffDays = (a: LocalDate, b: LocalDate): number => toEpochDay(a) - toEpochDay(b);

/** Adds months, clamping to the month's last day: 31 Jan + 1 month = 28 or 29 Feb. */
export function addMonths(date: LocalDate, months: number): LocalDate {
  const { year, month, day } = ymd(date);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return makeDate(y, m, Math.min(day, daysInMonth(y, m)));
}

/** 1 = Monday … 7 = Sunday (ISO 8601). */
export function isoWeekday(date: LocalDate): number {
  // Epoch day 0 (1970-01-01) was a Thursday.
  return ((((toEpochDay(date) + 3) % 7) + 7) % 7) + 1;
}

export const weekdayOf = (date: LocalDate): Weekday => WEEKDAYS[isoWeekday(date) - 1]!;

export const minDate = (a: LocalDate, b: LocalDate) => (a < b ? a : b);
export const maxDate = (a: LocalDate, b: LocalDate) => (a > b ? a : b);

export function timeToMinutes(time: LocalTime): number {
  const m = TIME.exec(time);
  if (!m) throw new Error(`Not a local time: ${time}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export const minutesToTime = (minutes: number): LocalTime =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
