import { describe, expect, it } from 'vitest';

import { monthDays, shiftMonth } from './month';
import type { Schedule } from './schedule';

const tz = 'Asia/Kolkata';
const item = (id: string, schedule: Schedule) => ({ id, schedule });

describe('monthDays', () => {
  const items = [
    item('rent', { kind: 'repeat', rrule: 'FREQ=MONTHLY', start: '2026-11-28', tz }),
    item('flight', { kind: 'once', on: '2026-12-02', at: '05:00', tz }),
    item('wake', { kind: 'once', on: '2026-12-02', at: '04:00', tz }),
    item('maid', { kind: 'daily_service', days: ['TU', 'WE'], tz, start: '2026-11-01' }),
    item('later', { kind: 'once', on: '2027-01-01', tz }),
  ];

  it('lays out December 2026 Monday-first with each occurrence on its day', () => {
    const { leading, days } = monthDays(items, 2026, 12);
    expect(leading).toBe(1); // 1 Dec 2026 is a Tuesday
    expect(days).toHaveLength(31);
    const marked = days.filter((d) => d.entries.length).map((d) => [d.on, d.entries.map((e) => e.item.id)]);
    expect(marked).toEqual([
      ['2026-12-02', ['wake', 'flight']],
      ['2026-12-28', ['rent']],
    ]);
  });

  it('shifts across year ends', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2026, 5, -17)).toEqual({ year: 2024, month: 12 });
  });
});
