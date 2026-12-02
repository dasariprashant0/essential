import { describe, expect, it } from 'vitest';

import * as hlc from './hlc';
import { idTime, isId, newId } from './id';
import {
  addDays,
  addMonths,
  daysInMonth,
  diffDays,
  isLocalDate,
  isLocalTime,
  isoWeekday,
  weekdayOf,
} from './local-date';
import * as money from './money';
import { upiLink } from './upi';
import { instantToLocal, isValidTimeZone, localToInstant, offsetAt, toIso } from './zone';

const seq = (start = 0) => {
  let n = start;
  return (len: number) => Uint8Array.from({ length: len }, () => n++ % 256);
};

describe('newId', () => {
  it('produces a UUIDv7 carrying its creation time', () => {
    const id = newId({ now: 1796208000123, random: seq() });
    expect(isId(id)).toBe(true);
    expect(idTime(id)).toBe(1796208000123);
  });

  it('sorts by creation time', () => {
    const a = newId({ now: 1000, random: seq(200) });
    const b = newId({ now: 1001, random: seq(0) });
    expect(a < b).toBe(true);
  });

  it('uses crypto.getRandomValues by default', () => {
    expect(isId(newId())).toBe(true);
    expect(newId()).not.toBe(newId());
  });

  it('rejects other strings', () => {
    expect(isId('0190f0e0-0000-4000-8000-000000000000')).toBe(false);
    expect(isId('nope')).toBe(false);
  });
});

describe('hlc', () => {
  const node = 'a1b2c3d4';

  it('formats so string order is time order', () => {
    expect(hlc.format({ ms: 1796208000000, counter: 0, node: '3fa9c2e1' })).toBe(
      '1796208000000-0000-3fa9c2e1',
    );
    expect(hlc.parse('1796208000000-000a-3fa9c2e1')).toEqual({
      ms: 1796208000000,
      counter: 10,
      node: '3fa9c2e1',
    });
    expect(() => hlc.parse('17962-0-x')).toThrow();
  });

  it('ticks forward with the wall clock, and counts when the clock stalls or goes back', () => {
    const t1 = hlc.tick(hlc.zero(node), 1000);
    expect(t1).toBe('0000000001000-0000-a1b2c3d4');
    const t2 = hlc.tick(t1, 1000);
    const t3 = hlc.tick(t2, 500); // user set the clock back
    expect([t1 < t2, t2 < t3]).toEqual([true, true]);
    expect(hlc.parse(t3)).toMatchObject({ ms: 1000, counter: 2 });
  });

  it('receives remote clocks ahead of, equal to and behind local', () => {
    const local = '0000000001000-0002-a1b2c3d4';
    expect(hlc.receive(local, '0000000002000-0005-ffffffff', 1500)).toBe('0000000002000-0006-a1b2c3d4');
    expect(hlc.receive(local, '0000000001000-0007-ffffffff', 900)).toBe('0000000001000-0008-a1b2c3d4');
    expect(hlc.receive(local, '0000000000500-0009-ffffffff', 900)).toBe('0000000001000-0003-a1b2c3d4');
    expect(hlc.receive(local, '0000000000500-0009-ffffffff', 3000)).toBe('0000000003000-0000-a1b2c3d4');
  });

  it('throws on counter overflow instead of wrapping', () => {
    expect(() => hlc.tick('0000000001000-ffff-a1b2c3d4', 1000)).toThrow(/overflow/);
  });

  it('keeps a monotonic stateful clock', () => {
    let now = 5000;
    const clock = hlc.createClock(hlc.zero(node), () => now);
    const a = clock.tick();
    now = 4000;
    const b = clock.tick();
    const c = clock.receive('0000000009000-0000-ffffffff');
    expect(a < b && b < c).toBe(true);
    expect(clock.current()).toBe(c);
    expect(hlc.newNodeId(seq(0xa0))).toBe('a0a1a2a3');
  });
});

describe('money', () => {
  const p = (s: string) => {
    const r = money.parse(s);
    return r.ok ? r.value : r.error;
  };

  it('parses user input without floats', () => {
    expect(p('1,500.50')).toBe(150050);
    expect(p('₹ 7,500')).toBe(750000);
    expect(p('Rs. 99.9')).toBe(9990);
    expect(p('12,34,567')).toBe(123456700);
    expect(p('0.29')).toBe(29); // 0.29 * 100 = 28.999… as a float
    expect(p('.5')).toBe(50);
    expect(p('-200')).toBe(-20000);
    expect(p('')).toBe('money_empty');
    expect(p('12.345')).toBe('money_too_many_decimals');
    expect(p('1.2.3')).toBe('money_invalid');
    expect(p('abc')).toBe('money_invalid');
    expect(p('.')).toBe('money_invalid');
    expect(p('99999999999999999999')).toBe('money_too_large');
  });

  it('formats with Indian grouping and drops .00', () => {
    expect(money.format(money.paise(150050))).toBe('₹1,500.50');
    expect(money.format(money.rupees(7500))).toBe('₹7,500');
    expect(money.format(money.paise(123456700))).toBe('₹12,34,567');
    expect(money.format(money.paise(5))).toBe('₹0.05');
    expect(money.format(money.paise(-250000), 'hi-IN')).toBe('-₹2,500');
    expect(money.format(money.rupees(100), 'en-IN', { symbol: false })).toBe('100');
    expect(money.toDecimalString(money.paise(150050))).toBe('1500.50');
    expect(money.toDecimalString(money.paise(-7))).toBe('-0.07');
  });

  it('does arithmetic in whole paise', () => {
    expect(money.add(money.paise(10), money.paise(20), money.paise(-5))).toBe(25);
    expect(money.subtract(money.paise(10), money.paise(30))).toBe(-20);
    expect(money.negate(money.paise(10))).toBe(-10);
    expect(money.multiply(money.paise(1001), 0.5)).toBe(501);
    expect(money.multiply(money.paise(-1001), 0.5)).toBe(-501);
    expect(money.allocate(money.paise(1000), 3)).toEqual([334, 333, 333]);
    expect(money.allocate(money.paise(-1000), 3)).toEqual([-334, -333, -333]);
    expect(() => money.allocate(money.paise(1), 0)).toThrow();
    expect(() => money.paise(1.5)).toThrow();
  });

  it('builds UPI links', () => {
    expect(
      upiLink({ vpa: 'rahul@okicici', name: 'Rahul K', amount: money.paise(150050), note: 'Dinner' }),
    ).toBe('upi://pay?pa=rahul%40okicici&pn=Rahul%20K&am=1500.50&cu=INR&tn=Dinner');
    expect(upiLink({ vpa: 'a.b@ybl', name: 'A' })).toBe('upi://pay?pa=a.b%40ybl&pn=A&cu=INR');
    expect(() => upiLink({ vpa: 'not-a-vpa', name: 'x' })).toThrow();
    expect(() => upiLink({ vpa: 'a@ybl', name: 'x', amount: money.paise(0) })).toThrow();
  });
});

describe('local dates', () => {
  it('validates', () => {
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2027-02-29')).toBe(false);
    expect(isLocalDate('2027-13-01')).toBe(false);
    expect(isLocalDate('27-1-1')).toBe(false);
    expect(isLocalTime('23:59')).toBe(true);
    expect(isLocalTime('24:00')).toBe(false);
  });

  it('adds days and months with clamping', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2027-03-15', -3)).toBe('2026-12-15');
    expect(addMonths('2027-05-10', 6)).toBe('2027-11-10');
    expect(diffDays('2027-03-01', '2027-02-01')).toBe(28);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
  });

  it('knows weekdays', () => {
    expect(isoWeekday('2026-12-02')).toBe(3);
    expect(weekdayOf('2026-12-06')).toBe('SU');
    expect(weekdayOf('1969-12-29')).toBe('MO');
  });
});

describe('zones', () => {
  it('handles IST without Intl', () => {
    expect(offsetAt('Asia/Kolkata', 0)).toBe(19_800_000);
    expect(toIso(localToInstant('2027-03-14', '07:30', 'Asia/Kolkata'))).toBe('2027-03-14T02:00:00.000Z');
    expect(instantToLocal(Date.parse('2027-03-13T20:00:00Z'), 'Asia/Kolkata')).toEqual({
      date: '2027-03-14',
      time: '01:30',
    });
  });

  it('round-trips other zones through Intl', () => {
    const t = localToInstant('2027-07-01', '09:00', 'America/New_York');
    expect(toIso(t)).toBe('2027-07-01T13:00:00.000Z');
    expect(instantToLocal(t, 'America/New_York')).toEqual({ date: '2027-07-01', time: '09:00' });
    expect(toIso(localToInstant('2027-01-15', '09:00', 'Asia/Dubai'))).toBe('2027-01-15T05:00:00.000Z');
  });

  it('moves a time skipped by DST forward, and takes the earlier of a repeated time', () => {
    // US spring forward: 2027-03-14 02:00 → 03:00.
    expect(toIso(localToInstant('2027-03-14', '02:30', 'America/New_York'))).toBe('2027-03-14T07:30:00.000Z');
    // Fall back: 2027-11-07 01:30 happens twice; the first is EDT (UTC-4).
    expect(toIso(localToInstant('2027-11-07', '01:30', 'America/New_York'))).toBe('2027-11-07T05:30:00.000Z');
  });

  it('validates zone names', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });
});
