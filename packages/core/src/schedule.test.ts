import { describe, expect, it } from 'vitest';

import { expandRRule, parseRRule } from './rrule';
import { nextOccurrence, occurrences, validateSchedule, type Schedule } from './schedule';

const tz = 'Asia/Kolkata';

const expand = (rule: string, start: string, from: string, to: string) => {
  const r = parseRRule(rule);
  if (!r.ok) throw new Error(r.error);
  return expandRRule(r.value, start, from, to);
};

describe('parseRRule', () => {
  it('parses the supported subset', () => {
    expect(parseRRule('RRULE:FREQ=MONTHLY;BYDAY=2SA;INTERVAL=1')).toEqual({
      ok: true,
      value: { freq: 'MONTHLY', interval: 1, byDay: [{ weekday: 'SA', nth: 2 }] },
    });
    expect(parseRRule('FREQ=YEARLY;BYMONTH=3,6;BYMONTHDAY=15;UNTIL=20300101T000000Z')).toMatchObject({
      ok: true,
      value: { byMonth: [3, 6], byMonthDay: [15], until: '2030-01-01' },
    });
    expect(parseRRule('FREQ=WEEKLY;WKST=MO;COUNT=3').ok).toBe(true);
  });

  it.each([
    ['FREQ=HOURLY', 'rrule_unsupported'],
    ['FREQ=DAILY;BYHOUR=9', 'rrule_unsupported'],
    ['FREQ=WEEKLY;WKST=SU', 'rrule_unsupported'],
    ['FREQ=WEEKLY;BYDAY=1MO', 'rrule_unsupported'],
    ['FREQ=YEARLY;BYDAY=MO', 'rrule_unsupported'],
    ['BYDAY=MO', 'rrule_invalid'],
    ['FREQ=DAILY;INTERVAL=0', 'rrule_invalid'],
    ['FREQ=DAILY;COUNT=2;UNTIL=20270101', 'rrule_invalid'],
    ['FREQ=MONTHLY;BYMONTHDAY=0', 'rrule_invalid'],
    ['FREQ=MONTHLY;BYMONTH=13', 'rrule_invalid'],
    ['FREQ=MONTHLY;BYDAY=6MO', 'rrule_invalid'],
    ['FREQ=MONTHLY;BYDAY=XX', 'rrule_invalid'],
    ['FREQ=MONTHLY;BYSETPOS=0', 'rrule_invalid'],
    ['FREQ=MONTHLY;UNTIL=2027', 'rrule_invalid'],
    ['FREQ=MONTHLY;COUNT', 'rrule_invalid'],
  ])('rejects %s', (rule, error) => {
    expect(parseRRule(rule)).toMatchObject({ ok: false, error });
  });
});

describe('expandRRule', () => {
  it('daily and every other day', () => {
    expect(expand('FREQ=DAILY', '2027-01-30', '2027-01-30', '2027-02-02')).toEqual([
      '2027-01-30',
      '2027-01-31',
      '2027-02-01',
      '2027-02-02',
    ]);
    expect(expand('FREQ=DAILY;INTERVAL=2', '2027-01-01', '2027-03-01', '2027-03-06')).toEqual([
      '2027-03-02',
      '2027-03-04',
      '2027-03-06',
    ]);
  });

  it('daily limited by weekday and month day', () => {
    expect(expand('FREQ=DAILY;BYDAY=SA,SU', '2027-01-01', '2027-01-01', '2027-01-10')).toEqual([
      '2027-01-02',
      '2027-01-03',
      '2027-01-09',
      '2027-01-10',
    ]);
    expect(expand('FREQ=DAILY;BYMONTHDAY=-1', '2027-01-01', '2027-01-01', '2027-03-31')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
  });

  it('weekly on several days, Monday week start', () => {
    expect(expand('FREQ=WEEKLY;BYDAY=MO,TH', '2026-12-03', '2026-12-01', '2026-12-14')).toEqual([
      '2026-12-03',
      '2026-12-07',
      '2026-12-10',
      '2026-12-14',
    ]);
    expect(expand('FREQ=WEEKLY;INTERVAL=2', '2026-12-02', '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-02',
      '2026-12-16',
      '2026-12-30',
    ]);
  });

  it('monthly by day, clamping a start on the 31st', () => {
    expect(expand('FREQ=MONTHLY', '2027-01-31', '2027-01-01', '2027-04-30')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
    expect(expand('FREQ=MONTHLY;BYMONTHDAY=12', '2026-12-02', '2026-12-01', '2027-02-28')).toEqual([
      '2026-12-12',
      '2027-01-12',
      '2027-02-12',
    ]);
    // Explicit BYMONTHDAY=31 follows RFC 5545 and skips short months.
    expect(expand('FREQ=MONTHLY;BYMONTHDAY=31', '2027-01-01', '2027-01-01', '2027-04-30')).toEqual([
      '2027-01-31',
      '2027-03-31',
    ]);
    expect(expand('FREQ=MONTHLY;BYMONTHDAY=-1', '2027-01-01', '2027-01-01', '2027-03-31')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
  });

  it('monthly by nth weekday and last working day', () => {
    expect(expand('FREQ=MONTHLY;BYDAY=2SA', '2027-01-01', '2027-01-01', '2027-03-31')).toEqual([
      '2027-01-09',
      '2027-02-13',
      '2027-03-13',
    ]);
    expect(expand('FREQ=MONTHLY;BYDAY=-1FR', '2027-01-01', '2027-01-01', '2027-02-28')).toEqual([
      '2027-01-29',
      '2027-02-26',
    ]);
    expect(expand('FREQ=MONTHLY;BYDAY=5MO', '2027-01-01', '2027-01-01', '2027-03-31')).toEqual([
      '2027-03-29',
    ]);
    // Last weekday of the month: Jul 2027 ends on a Saturday.
    expect(
      expand('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', '2027-07-01', '2027-07-01', '2027-08-31'),
    ).toEqual(['2027-07-30', '2027-08-31']);
    expect(expand('FREQ=MONTHLY;BYMONTHDAY=13;BYDAY=FR', '2027-01-01', '2027-01-01', '2027-12-31')).toEqual([
      '2027-08-13',
    ]);
  });

  it('monthly limited to some months, every 3 months', () => {
    expect(expand('FREQ=MONTHLY;BYMONTH=1,7;BYMONTHDAY=1', '2027-01-01', '2027-01-01', '2027-12-31')).toEqual(
      ['2027-01-01', '2027-07-01'],
    );
    expect(expand('FREQ=MONTHLY;INTERVAL=3', '2026-12-10', '2027-01-01', '2027-12-31')).toEqual([
      '2027-03-10',
      '2027-06-10',
      '2027-09-10',
      '2027-12-10',
    ]);
  });

  it('yearly: birthdays, 29 Feb, advance tax', () => {
    expect(expand('FREQ=YEARLY', '1990-08-15', '2027-01-01', '2028-12-31')).toEqual([
      '2027-08-15',
      '2028-08-15',
    ]);
    expect(expand('FREQ=YEARLY', '2000-02-29', '2027-01-01', '2028-12-31')).toEqual([
      '2027-02-28',
      '2028-02-29',
    ]);
    expect(
      expand('FREQ=YEARLY;BYMONTH=6,9,12,3;BYMONTHDAY=15', '2026-12-02', '2026-12-01', '2027-12-31'),
    ).toEqual(['2026-12-15', '2027-03-15', '2027-06-15', '2027-09-15', '2027-12-15']);
    expect(expand('FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', '2027-01-01', '2027-01-01', '2028-12-31')).toEqual([
      '2027-11-07',
      '2028-11-05',
    ]);
  });

  it('stops at COUNT and UNTIL', () => {
    expect(expand('FREQ=MONTHLY;COUNT=3', '2027-01-05', '2027-02-01', '2027-12-31')).toEqual([
      '2027-02-05',
      '2027-03-05',
    ]);
    expect(expand('FREQ=WEEKLY;UNTIL=20270115', '2027-01-01', '2027-01-01', '2027-12-31')).toEqual([
      '2027-01-01',
      '2027-01-08',
      '2027-01-15',
    ]);
  });

  it('skips years of history quickly', () => {
    const t = performance.now();
    expect(expand('FREQ=DAILY', '1970-01-01', '2027-01-01', '2027-01-02')).toEqual([
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(performance.now() - t).toBeLessThan(50);
  });

  it('returns nothing before the start or for an empty range', () => {
    expect(expand('FREQ=DAILY', '2027-05-01', '2027-01-01', '2027-04-30')).toEqual([]);
  });
});

describe('occurrences', () => {
  it('once and expiry', () => {
    const once: Schedule = { kind: 'once', on: '2027-03-14', at: '06:30', tz };
    expect(occurrences(once, '2027-03-01', '2027-03-31')).toEqual([{ on: '2027-03-14', at: '06:30' }]);
    expect(occurrences(once, '2027-04-01', '2027-04-30')).toEqual([]);
    expect(occurrences(once, '2027-04-01', '2027-03-01')).toEqual([]);
    const expiry: Schedule = { kind: 'expiry', expiresOn: '2027-05-01', tz, renewEveryMonths: 6 };
    expect(occurrences(expiry, '2027-05-01', '2027-05-01')).toEqual([{ on: '2027-05-01' }]);
  });

  it('repeat honours until and time', () => {
    const s: Schedule = {
      kind: 'repeat',
      rrule: 'FREQ=MONTHLY',
      start: '2027-01-05',
      at: '10:00',
      tz,
      until: '2027-03-01',
    };
    expect(occurrences(s, '2027-01-01', '2027-12-31')).toEqual([
      { on: '2027-01-05', at: '10:00' },
      { on: '2027-02-05', at: '10:00' },
    ]);
  });

  it('daily service on chosen weekdays from its start', () => {
    const s: Schedule = {
      kind: 'daily_service',
      days: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA'],
      tz,
      start: '2026-12-03',
    };
    expect(occurrences(s, '2026-12-01', '2026-12-08').map((o) => o.on)).toEqual([
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-07',
      '2026-12-08',
    ]);
  });

  it('finds the next occurrence', () => {
    expect(
      nextOccurrence({ kind: 'repeat', rrule: 'FREQ=YEARLY', start: '1990-08-15', tz }, '2026-12-02'),
    ).toEqual({ on: '2027-08-15' });
    expect(
      nextOccurrence({ kind: 'repeat', rrule: 'FREQ=YEARLY', start: '2030-01-01', tz }, '2026-12-02'),
    ).toEqual({ on: '2030-01-01' });
    expect(nextOccurrence({ kind: 'once', on: '2026-01-01', tz }, '2026-12-02')).toBeUndefined();
    expect(nextOccurrence({ kind: 'expiry', expiresOn: '2027-01-01', tz }, '2026-12-02')).toEqual({
      on: '2027-01-01',
    });
    expect(nextOccurrence({ kind: 'expiry', expiresOn: '2026-01-01', tz }, '2026-12-02')).toBeUndefined();
    expect(
      nextOccurrence({ kind: 'repeat', rrule: 'FREQ=DAILY;COUNT=1', start: '2020-01-01', tz }, '2026-12-02'),
    ).toBeUndefined();
    expect(nextOccurrence({ kind: 'once', on: '2027-01-01', at: '07:00', tz }, '2026-12-02')).toEqual({
      on: '2027-01-01',
      at: '07:00',
    });
  });

  it('validates schedules', () => {
    expect(validateSchedule({ kind: 'once', on: '2027-02-30', tz }).ok).toBe(false);
    expect(validateSchedule({ kind: 'once', on: '2027-02-03', at: '25:00', tz })).toMatchObject({
      error: 'schedule_invalid_time',
    });
    expect(validateSchedule({ kind: 'once', on: '2027-02-03', tz: 'Nowhere/Land' })).toMatchObject({
      error: 'schedule_invalid_zone',
    });
    expect(validateSchedule({ kind: 'repeat', rrule: 'FREQ=HOURLY', start: '2027-01-01', tz })).toMatchObject(
      { error: 'rrule_unsupported' },
    );
    expect(
      validateSchedule({ kind: 'repeat', rrule: 'FREQ=DAILY', start: '2027-01-01', until: 'x', tz }).ok,
    ).toBe(false);
    expect(validateSchedule({ kind: 'repeat', rrule: 'FREQ=DAILY', start: 'x', tz }).ok).toBe(false);
    expect(validateSchedule({ kind: 'expiry', expiresOn: '', tz }).ok).toBe(false);
    expect(validateSchedule({ kind: 'daily_service', days: [], tz })).toMatchObject({
      error: 'schedule_no_days',
    });
    expect(validateSchedule({ kind: 'daily_service', days: ['MO'], start: 'x', tz }).ok).toBe(false);
    expect(validateSchedule({ kind: 'daily_service', days: ['MO'], tz }).ok).toBe(true);
  });

  it('throws if an unvalidated bad rrule reaches expansion', () => {
    expect(() =>
      occurrences(
        { kind: 'repeat', rrule: 'FREQ=NEVER', start: '2027-01-01', tz },
        '2027-01-01',
        '2027-01-02',
      ),
    ).toThrow();
  });
});
