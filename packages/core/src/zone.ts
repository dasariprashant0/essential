// Converts between wall-clock time in an IANA zone and UTC instants (ADR 0016).
// India has had a fixed +05:30 offset since 1945, so the common case skips Intl entirely.
// Other zones use Intl.DateTimeFormat, which Hermes supports on Android.

import {
  fromEpochDay,
  minutesToTime,
  timeToMinutes,
  toEpochDay,
  type LocalDate,
  type LocalTime,
} from './local-date';

const MINUTE = 60_000;
const DAY = 86_400_000;

const FIXED: Record<string, number> = {
  'Asia/Kolkata': 330 * MINUTE,
  'Asia/Calcutta': 330 * MINUTE,
  UTC: 0,
  'Etc/UTC': 0,
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(tz, f);
  }
  return f;
}

export function isValidTimeZone(tz: string): boolean {
  if (tz in FIXED) return true;
  try {
    formatter(tz);
    return true;
  } catch {
    return false;
  }
}

/** Offset of `tz` from UTC at `instant`, in ms (IST = +19 800 000). */
export function offsetAt(tz: string, instant: number): number {
  const fixed = FIXED[tz];
  if (fixed !== undefined) return fixed;
  const parts: Record<string, number> = {};
  for (const p of formatter(tz).formatToParts(new Date(instant))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  const wall = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
  return wall - Math.floor(instant / 1000) * 1000;
}

export function instantToLocal(instant: number, tz: string): { date: LocalDate; time: LocalTime } {
  const wall = instant + offsetAt(tz, instant);
  const epochDay = Math.floor(wall / DAY);
  const minutes = Math.floor((wall - epochDay * DAY) / MINUTE);
  return { date: fromEpochDay(epochDay), time: minutesToTime(minutes) };
}

/**
 * The instant a wall-clock time happens in `tz`. Matches Temporal's "compatible" disambiguation:
 * a time skipped by a DST jump moves forward by the gap; a repeated time takes the earlier instant.
 */
export function localToInstant(date: LocalDate, time: LocalTime, tz: string): number {
  const wall = toEpochDay(date) * DAY + timeToMinutes(time) * MINUTE;
  const fixed = FIXED[tz];
  if (fixed !== undefined) return wall - fixed;
  const before = offsetAt(tz, wall - DAY);
  const after = offsetAt(tz, wall + DAY);
  const candidates = [wall - before, wall - after].filter((t) => t + offsetAt(tz, t) === wall);
  if (candidates.length > 0) return Math.min(...candidates);
  return wall - before;
}

export const toIso = (instant: number): string => new Date(instant).toISOString();

export const fromIso = (iso: string): number => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new Error(`Not an ISO instant: ${iso}`);
  return t;
};
