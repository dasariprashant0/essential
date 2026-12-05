import { describe, expect, it } from 'vitest';

import { getItem, moveTimeZone, updateItem } from './items';
import { addFromTemplate, setup, TZ } from './test/fixtures';

describe('moveTimeZone', () => {
  it('moves items that followed the old zone and leaves the rest', () => {
    const { db, ctx } = setup();
    const a = addFromTemplate(db, ctx, 'dates.alarm', { label: 'Medicine', on: '2026-12-20', at: '08:00' });
    const b = addFromTemplate(db, ctx, 'dates.alarm', { label: 'Call', on: '2026-12-21', at: '09:00' });
    updateItem(db, ctx, b.id, { schedule: { ...b.schedule, tz: 'America/New_York' } });
    expect(moveTimeZone(db, ctx, TZ, 'Europe/London')).toBe(1);
    expect(getItem(db, a.id)!.schedule.tz).toBe('Europe/London');
    expect(getItem(db, b.id)!.schedule.tz).toBe('America/New_York');
    expect(moveTimeZone(db, ctx, 'Europe/London', 'Europe/London')).toBe(0);
  });
});
