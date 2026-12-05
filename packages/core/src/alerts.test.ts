import { describe, expect, it } from 'vitest';

import {
  alertKey,
  fireInstant,
  nextNag,
  parseAlertKey,
  planAlerts,
  requestCodeFor,
  tuneAlerts,
  type AlertRule,
} from './alerts';
import { fillPlaceholders, formatDate, itemFromTemplate } from './item';
import { assignRequestCodes, createFakeAlarms, diffAlarms, toRequests, type AlarmRequest } from './planner';
import type { Schedule } from './schedule';
import type { Template } from './template';
import { toIso } from './zone';

const tz = 'Asia/Kolkata';
const at = (iso: string) => Date.parse(iso);
// 2 Dec 2026, 10:00 IST
const now = at('2026-12-02T04:30:00Z');

describe('fireInstant', () => {
  const occ = { on: '2027-03-14', at: '06:30' };
  it('uses the occurrence time on the day, the default time on other days', () => {
    expect(toIso(fireInstant(occ, { offset: {}, level: 'ring' }, tz))).toBe('2027-03-14T01:00:00.000Z');
    expect(toIso(fireInstant(occ, { offset: { days: -1 }, level: 'notify' }, tz))).toBe(
      '2027-03-13T03:30:00.000Z',
    );
    expect(toIso(fireInstant(occ, { offset: { days: -1 }, at: '20:00', level: 'notify' }, tz))).toBe(
      '2027-03-13T14:30:00.000Z',
    );
    expect(toIso(fireInstant(occ, { offset: { minutes: -10 }, level: 'notify' }, tz))).toBe(
      '2027-03-14T00:50:00.000Z',
    );
    expect(toIso(fireInstant({ on: '2027-03-14' }, { offset: {}, level: 'notify' }, tz, '08:00'))).toBe(
      '2027-03-14T02:30:00.000Z',
    );
  });

  it('keeps wall-clock time across a DST change', () => {
    const rule: AlertRule = { offset: { days: -1 }, level: 'notify' };
    expect(toIso(fireInstant({ on: '2027-03-15' }, rule, 'America/New_York'))).toBe(
      '2027-03-14T13:00:00.000Z',
    );
    expect(toIso(fireInstant({ on: '2027-03-14' }, rule, 'America/New_York'))).toBe(
      '2027-03-13T14:00:00.000Z',
    );
  });
});

describe('planAlerts', () => {
  const monthly: Schedule = { kind: 'repeat', rrule: 'FREQ=MONTHLY;BYMONTHDAY=12', start: '2026-11-01', tz };
  const rules: AlertRule[] = [
    { offset: { days: -3 }, level: 'notify' },
    { offset: {}, level: 'nag' },
    { offset: { days: 1 }, level: 'quiet' },
  ];

  it('plans only inside (now, now + window], sorted, quiet never booked', () => {
    const planned = planAlerts({ id: 'cc', schedule: monthly, alertRules: rules }, { now });
    expect(planned.map((p) => [p.key, p.fireAt, p.level])).toEqual([
      ['cc:2026-12-12:0', '2026-12-09T03:30:00.000Z', 'notify'],
      ['cc:2026-12-12:1', '2026-12-12T03:30:00.000Z', 'nag'],
    ]);
    // 35 days from 2 Dec ends 6 Jan, so 9 Jan's reminder waits for a later run.
    const later = planAlerts(
      { id: 'cc', schedule: monthly, alertRules: rules },
      { now: at('2026-12-05T04:30:00Z') },
    );
    expect(later.map((p) => p.key)).toContain('cc:2027-01-12:0');
  });

  it('reaches occurrences beyond the window through negative offsets', () => {
    const expiry: Schedule = { kind: 'expiry', expiresOn: '2027-01-20', tz };
    const planned = planAlerts(
      { id: 'puc', schedule: expiry, alertRules: [{ offset: { days: -15 }, level: 'notify' }] },
      { now },
    );
    expect(planned.map((p) => p.fireAt)).toEqual(['2027-01-05T03:30:00.000Z']);
  });

  it('reaches past occurrences through positive offsets', () => {
    const once: Schedule = { kind: 'once', on: '2026-12-01', tz };
    const planned = planAlerts(
      { id: 'x', schedule: once, alertRules: [{ offset: { days: 2 }, level: 'notify' }] },
      { now },
    );
    expect(planned.map((p) => p.key)).toEqual(['x:2026-12-01:0']);
  });

  it('drops alerts already past and respects a custom window and default time', () => {
    const once: Schedule = { kind: 'once', on: '2026-12-02', at: '09:00', tz };
    expect(
      planAlerts({ id: 'x', schedule: once, alertRules: [{ offset: {}, level: 'ring' }] }, { now }),
    ).toEqual([]);
    const planned = planAlerts(
      { id: 'cc', schedule: monthly, alertRules: rules },
      { now, windowDays: 5, defaultAt: '07:00' },
    );
    expect(planned).toEqual([]);
    const wider = planAlerts(
      { id: 'cc', schedule: monthly, alertRules: rules },
      { now, windowDays: 10, defaultAt: '07:00' },
    );
    expect(wider.map((p) => p.fireAt)).toEqual(['2026-12-09T01:30:00.000Z', '2026-12-12T01:30:00.000Z']);
  });

  it('returns nothing for quiet-only items', () => {
    expect(
      planAlerts({ id: 'q', schedule: monthly, alertRules: [{ offset: {}, level: 'quiet' }] }, { now }),
    ).toEqual([]);
  });

  it('plans 35 days for 200 items quickly', () => {
    const items = Array.from({ length: 200 }, (_, i) => ({
      id: `i${i}`,
      schedule:
        i % 2
          ? monthly
          : ({
              kind: 'daily_service',
              days: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA'],
              tz,
              at: '08:00',
            } as Schedule),
      alertRules: rules,
    }));
    const t = performance.now();
    const total = items.flatMap((item) => planAlerts(item, { now })).length;
    expect(total).toBeGreaterThan(1000);
    expect(performance.now() - t).toBeLessThan(500);
  });
});

describe('alert keys and nags', () => {
  it('round-trips keys', () => {
    expect(alertKey('id-1', '2027-01-01', 2)).toBe('id-1:2027-01-01:2');
    expect(parseAlertKey(alertKey('0190-ab:c', '2027-01-01', 2, 3))).toEqual({
      itemId: '0190-ab:c',
      occurrenceOn: '2027-01-01',
      ruleIndex: 2,
      nag: 3,
    });
    expect(() => parseAlertKey('nope')).toThrow();
  });

  const rule: AlertRule = { offset: {}, level: 'nag', nagEveryMinutes: 30, nagUntil: '10:00' };
  const first = { key: 'b:2026-12-12:1', fireAt: '2026-12-12T03:30:00.000Z' }; // 09:00 IST

  it('chains the next repeat until nagUntil', () => {
    const n1 = nextNag(first, rule, tz, at('2026-12-12T03:30:05Z'));
    expect(n1).toMatchObject({
      key: 'b:2026-12-12:1:nag1',
      fireAt: '2026-12-12T04:00:00.000Z',
      level: 'nag',
    });
    const n2 = nextNag({ key: 'b:2026-12-12:1', fireAt: first.fireAt }, rule, tz, at('2026-12-12T04:00:01Z'));
    expect(n2?.fireAt).toBe('2026-12-12T04:30:00.000Z'); // 10:00 IST is still allowed
    expect(nextNag(first, rule, tz, at('2026-12-12T04:30:01Z'))).toBeUndefined();
  });

  it('skips repeats missed while asleep and uses defaults', () => {
    const n = nextNag(first, { offset: {}, level: 'nag' }, tz, at('2026-12-12T05:45:00Z'));
    expect(n).toMatchObject({ key: 'b:2026-12-12:1:nag5', fireAt: '2026-12-12T06:00:00.000Z' });
    const late = { key: 'b:2026-12-12:1', fireAt: '2026-12-12T15:20:00.000Z' }; // 20:50 IST
    // Due at 20:50, past most of the evening: still repeats twice before giving up.
    expect(nextNag(late, { offset: {}, level: 'nag' }, tz, at('2026-12-12T15:20:00Z'))).toBeDefined();
    const later = { key: 'b:2026-12-12:1', fireAt: '2026-12-12T18:00:00.000Z' }; // 23:30 IST
    expect(nextNag(later, { offset: {}, level: 'nag' }, tz, at('2026-12-12T18:00:00Z'))).toBeUndefined();
  });

  it('never nags for other levels', () => {
    expect(nextNag(first, { offset: {}, level: 'notify' }, tz, now)).toBeUndefined();
  });

  it('derives stable 31-bit request codes', () => {
    const c = requestCodeFor('b:2026-12-12:1');
    expect(c).toBe(requestCodeFor('b:2026-12-12:1'));
    expect(c).toBeGreaterThanOrEqual(0);
    expect(c).toBeLessThan(2 ** 31);
    expect(requestCodeFor('b:2026-12-12:1', 1)).not.toBe(c);
  });
});

describe('diffAlarms', () => {
  const req = (key: string, fireAt: string, extra: Partial<AlarmRequest> = {}): AlarmRequest => ({
    key,
    requestCode: requestCodeFor(key),
    fireAt,
    level: 'notify',
    title: 'T',
    body: '',
    itemId: key.split(':')[0]!,
    ...extra,
  });

  it('keeps matches, rebooks changes, books new, cancels stale and keeps live nag chains', () => {
    const planned = [req('a:2027-01-01:0', 't1'), req('b:2027-01-01:0', 't2'), req('c:2027-01-01:0', 't3')];
    const booked = [
      req('a:2027-01-01:0', 't1'),
      req('b:2027-01-01:0', 'OLD'),
      req('d:2027-01-01:0', 't4'),
      req('a:2026-12-01:1:nag2', 't0'),
      req('z:2026-12-01:1:nag1', 't0'),
    ];
    const d = diffAlarms(planned, booked, new Set(['a', 'b', 'c']));
    expect(d.keep.map((x) => x.key)).toEqual(['a:2027-01-01:0', 'a:2026-12-01:1:nag2']);
    expect(d.cancel.map((x) => x.key)).toEqual(['b:2027-01-01:0', 'd:2027-01-01:0', 'z:2026-12-01:1:nag1']);
    expect(d.book.map((x) => x.key)).toEqual(['b:2027-01-01:0', 'c:2027-01-01:0']);
  });

  it('is empty when nothing changed', () => {
    const planned = [req('a:2027-01-01:0', 't1')];
    expect(diffAlarms(planned, planned, new Set(['a']))).toEqual({ book: [], cancel: [], keep: planned });
  });

  it('assigns collision-free request codes and keeps booked ones', () => {
    const booked = [req('x:2027-01-01:0', 't', { requestCode: requestCodeFor('y:2027-01-01:0') })];
    const codes = assignRequestCodes(['x:2027-01-01:0', 'y:2027-01-01:0'], booked);
    expect(codes.get('x:2027-01-01:0')).toBe(requestCodeFor('y:2027-01-01:0'));
    expect(codes.get('y:2027-01-01:0')).toBe(requestCodeFor('y:2027-01-01:0', 1));
    const reqs = toRequests(
      [
        {
          key: 'y:2027-01-01:0',
          itemId: 'y',
          occurrenceOn: '2027-01-01',
          ruleIndex: 0,
          fireAt: 't',
          level: 'ring',
        },
      ],
      () => ({ title: 'Y', body: 'b' }),
      booked,
    );
    expect(reqs[0]).toMatchObject({
      requestCode: requestCodeFor('y:2027-01-01:0', 1),
      title: 'Y',
      level: 'ring',
    });
  });

  it('fake alarms book, list, cancel and fire', async () => {
    const fake = createFakeAlarms();
    await fake.book(req('a:2027-01-01:0', '2027-01-01T00:00:00.000Z'));
    await fake.book(req('b:2027-01-01:0', '2026-12-01T00:00:00.000Z'));
    expect((await fake.list()).map((a) => a.key)).toEqual(['b:2027-01-01:0', 'a:2027-01-01:0']);
    expect(fake.fireDue(at('2026-12-02T00:00:00Z')).map((a) => a.key)).toEqual(['b:2027-01-01:0']);
    await fake.cancel(requestCodeFor('a:2027-01-01:0'));
    expect(await fake.list()).toEqual([]);
    expect(fake.calls).toHaveLength(3);
    fake.clearCalls();
    expect(fake.calls).toHaveLength(0);
  });
});

describe('itemFromTemplate', () => {
  const puc: Template = {
    id: 'vehicle.puc',
    version: 1,
    pack: 'vehicle',
    name: { en: 'PUC certificate', hi: 'पीयूसी सर्टिफिकेट' },
    keywords: { en: ['puc'], hi: ['प्रदूषण'] },
    fields: [
      { key: 'vehicle', type: 'text', label: { en: 'Vehicle', hi: 'गाड़ी' }, required: true },
      {
        key: 'expiresOn',
        type: 'date',
        label: { en: 'Expires', hi: 'समाप्ति' },
        required: true,
        role: 'primaryDate',
      },
      { key: 'fee', type: 'money', label: { en: 'Fee', hi: 'शुल्क' } },
      {
        key: 'kind',
        type: 'select',
        label: { en: 'Kind', hi: 'प्रकार' },
        options: [{ value: 'car', label: { en: 'Car', hi: 'कार' } }],
      },
      { key: 'photo', type: 'photo', label: { en: 'Photo', hi: 'फोटो' }, since: '1.1' },
    ],
    schedule: { kind: 'expiry', from: 'expiresOn', renewEveryMonths: 6 },
    alerts: [{ offset: { days: -15 }, level: 'notify' }],
    money: { direction: 'pay', from: 'fee' },
    action: 'renew',
    title: { en: 'PUC · {vehicle}', hi: 'पीयूसी · {vehicle}' },
  };
  const settings = { tz, locale: 'en' as const, today: '2026-12-02' };

  it('builds an item and resolves the schedule from fields', () => {
    const r = itemFromTemplate(
      puc,
      { vehicle: 'KA 05 MN 4821', expiresOn: '2027-05-01', fee: 10000 },
      settings,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        templateId: 'vehicle.puc',
        templateVersion: 1,
        title: 'PUC · KA 05 MN 4821',
        fields: { vehicle: 'KA 05 MN 4821', expiresOn: '2027-05-01', fee: 10000 },
        schedule: { kind: 'expiry', expiresOn: '2027-05-01', tz, renewEveryMonths: 6 },
        alertRules: [{ offset: { days: -15 }, level: 'notify' }],
        moneyDirection: 'pay',
        amountPaise: 10000,
        personId: null,
        status: 'active',
      },
    });
  });

  it('rejects missing, invalid, unknown and not-yet-shipped fields', () => {
    expect(itemFromTemplate(puc, { vehicle: 'X' }, settings)).toMatchObject({
      ok: false,
      error: 'field_required',
      detail: 'expiresOn',
    });
    expect(itemFromTemplate(puc, { vehicle: 'X', expiresOn: '2027-02-30' }, settings)).toMatchObject({
      error: 'field_invalid',
    });
    expect(
      itemFromTemplate(puc, { vehicle: 'X', expiresOn: '2027-01-01', fee: 1.5 }, settings),
    ).toMatchObject({ error: 'field_invalid' });
    expect(
      itemFromTemplate(puc, { vehicle: 'X', expiresOn: '2027-01-01', kind: 'bus' }, settings),
    ).toMatchObject({ error: 'field_invalid' });
    expect(itemFromTemplate(puc, { vehicle: 3, expiresOn: '2027-01-01' }, settings)).toMatchObject({
      error: 'field_invalid',
    });
    expect(
      itemFromTemplate(puc, { vehicle: 'X', expiresOn: '2027-01-01', photo: 'p.jpg' }, settings),
    ).toMatchObject({ error: 'field_unknown' });
    expect(
      itemFromTemplate(
        puc,
        { vehicle: 'X', expiresOn: '2027-01-01', photo: 'p.jpg' },
        { ...settings, appVersion: '1.1' },
      ).ok,
    ).toBe(true);
    expect(
      itemFromTemplate(puc, { vehicle: 'X', expiresOn: '2027-01-01' }, { ...settings, tz: 'Bad/Zone' }),
    ).toMatchObject({ error: 'schedule_invalid_zone' });
  });

  it('resolves once, repeat and daily-service schedules', () => {
    const base = {
      ...puc,
      money: null,
      alerts: [],
      fields: [
        { key: 'on', type: 'date' as const, label: puc.name },
        { key: 'time', type: 'time' as const, label: puc.name },
        { key: 'who', type: 'person' as const, label: puc.name },
        { key: 'n', type: 'number' as const, label: puc.name },
      ],
    };
    const once = itemFromTemplate(
      { ...base, schedule: { kind: 'once', from: 'on', atFrom: 'time', at: '09:00' } },
      { on: '2027-01-01', time: '06:15', who: 'p1' },
      settings,
    );
    expect(once).toMatchObject({
      value: { schedule: { kind: 'once', on: '2027-01-01', at: '06:15' }, personId: 'p1' },
    });
    const repeat = itemFromTemplate(
      { ...base, schedule: { kind: 'repeat', rrule: 'FREQ=YEARLY', startFrom: 'on', untilFrom: 'on2' } },
      { on: '1990-08-15' },
      settings,
    );
    expect(repeat).toMatchObject({
      value: { schedule: { kind: 'repeat', start: '1990-08-15', rrule: 'FREQ=YEARLY' } },
    });
    const repeatToday = itemFromTemplate(
      { ...base, schedule: { kind: 'repeat', rrule: 'FREQ=MONTHLY', at: '08:00' } },
      {},
      settings,
    );
    expect(repeatToday).toMatchObject({ value: { schedule: { start: '2026-12-02', at: '08:00' } } });
    const service = itemFromTemplate(
      { ...base, schedule: { kind: 'daily_service', days: ['MO'] } },
      { n: 2 },
      settings,
    );
    expect(service).toMatchObject({
      value: { schedule: { kind: 'daily_service', days: ['MO'], start: '2026-12-02' } },
    });
    expect(
      itemFromTemplate({ ...base, schedule: { kind: 'expiry', from: 'on' } }, { on: '2027-01-01' }, settings),
    ).toMatchObject({
      value: { schedule: { kind: 'expiry', expiresOn: '2027-01-01', tz } },
    });
    expect(
      itemFromTemplate({ ...base, schedule: { kind: 'once', from: 'on' } }, { n: 'x' }, settings),
    ).toMatchObject({ error: 'field_invalid' });
    expect(
      itemFromTemplate({ ...base, schedule: { kind: 'once', from: 'on' } }, { time: '9am' }, settings),
    ).toMatchObject({ error: 'field_invalid' });
  });

  it('fills placeholders and falls back to the name', () => {
    const v = { d: '2027-03-14', m: 150050, t: 'Rahul', list: ['a', 'b'] };
    expect(fillPlaceholders('{t} · {m:money} by {d:date}', v, 'en')).toBe('Rahul · ₹1,500.50 by 14 Mar 2027');
    expect(fillPlaceholders('{d:date} · {list}', v, 'hi')).toBe('14 मार्च 2027 · a, b');
    expect(fillPlaceholders('PUC · {missing}', v, 'en')).toBe('PUC');
    expect(formatDate('2027-12-01', 'en')).toBe('1 Dec 2027');
    const r = itemFromTemplate(
      {
        ...puc,
        title: { en: '{vehicle}', hi: '{vehicle}' },
        fields: puc.fields.map((f) => ({ ...f, required: false })),
      },
      {},
      settings,
    );
    expect(r.ok).toBe(false);
    const named = itemFromTemplate(
      {
        ...puc,
        schedule: { kind: 'repeat', rrule: 'FREQ=MONTHLY' },
        title: { en: '{vehicle}', hi: '{vehicle}' },
        fields: puc.fields.map((f) => ({ ...f, required: false })),
      },
      {},
      { ...settings, locale: 'hi' },
    );
    expect(named).toMatchObject({ value: { title: 'पीयूसी सर्टिफिकेट', amountPaise: null } });
  });
});

describe('tuneAlerts', () => {
  const rules: AlertRule[] = [
    { offset: { days: -3 }, level: 'notify' },
    { offset: { days: 0 }, level: 'nag', nagEveryMinutes: 60, nagUntil: '21:00' },
  ];
  it('keeps the template rules by default', () => {
    expect(tuneAlerts(rules, {})).toEqual(rules);
  });
  it('quiet turns nags and rings into plain notifications', () => {
    expect(tuneAlerts(rules, { loudness: 'quiet' })).toEqual([
      { offset: { days: -3 }, level: 'notify' },
      { offset: { days: 0 }, level: 'notify' },
    ]);
  });
  it('loud makes the reminder on the day ring', () => {
    expect(tuneAlerts(rules, { loudness: 'loud' })[1]).toEqual({ offset: { days: 0 }, level: 'ring' });
  });
  it('adds an early heads-up once', () => {
    expect(tuneAlerts(rules, { earlierDays: 30 })[0]).toEqual({ offset: { days: -30 }, level: 'notify' });
    expect(tuneAlerts(rules, { earlierDays: 2 })).toHaveLength(2);
  });
});
