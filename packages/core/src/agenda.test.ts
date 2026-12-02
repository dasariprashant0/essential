import { describe, expect, it } from 'vitest';

import { agenda } from './agenda';
import type { Schedule } from './schedule';

const tz = 'Asia/Kolkata';
const item = (id: string, schedule: Schedule) => ({ id, schedule });

describe('agenda', () => {
  const items = [
    item('rent', { kind: 'repeat', rrule: 'FREQ=MONTHLY', start: '2026-11-28', tz }),
    item('flight', { kind: 'once', on: '2026-12-02', at: '05:00', tz }),
    item('puc', { kind: 'expiry', expiresOn: '2026-12-06', tz }),
    item('maid', { kind: 'daily_service', days: ['TU', 'WE'], tz, start: '2026-11-01' }),
    item('later', { kind: 'once', on: '2027-01-01', tz }),
  ];

  it('splits open occurrences into overdue, today and next 7 days', () => {
    const a = agenda(items, new Set(), '2026-12-02');
    expect(a.overdue.map((e) => [e.item.id, e.occurrence.on, e.daysAway])).toEqual([
      ['rent', '2026-11-28', -4],
    ]);
    expect(a.today.map((e) => e.item.id)).toEqual(['maid', 'flight']);
    expect(a.upcoming.map((e) => [e.item.id, e.daysAway])).toEqual([['puc', 4]]);
  });

  it('drops answered occurrences', () => {
    const a = agenda(items, new Set(['rent:2026-11-28', 'maid:2026-12-02']), '2026-12-02', { aheadDays: 30 });
    expect(a.overdue).toEqual([]);
    expect(a.today.map((e) => e.item.id)).toEqual(['flight']);
    expect(a.upcoming.map((e) => e.item.id)).toEqual(['puc', 'rent', 'later']);
  });
});
