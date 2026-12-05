import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { acknowledgeMissed, applyAlarmEvents, missedAlerts } from './fire-events';
import { answeredOccurrences } from './items';
import { runPlanner } from './planner';
import { alerts, fireLog } from './schema';
import { addFromTemplate, setup } from './test/fixtures';

async function bookedCard() {
  const s = setup();
  const card = addFromTemplate(s.db, s.ctx, 'bills.credit_card', {
    card: 'HDFC',
    firstDue: '2026-12-12',
    amount: 1500000,
  });
  await runPlanner(s.db, s.alarms, { now: s.clock.now });
  const [notify, nag] = await s.alarms.list();
  return { ...s, card, notify: notify!, nag: nag! };
}

describe('applyAlarmEvents', () => {
  it('a fired nag chains the next repeat', async () => {
    const { db, ctx, clock, alarms, nag } = await bookedCard();
    const firedAt = Date.parse(nag.fireAt);
    alarms.fireDue(firedAt);
    clock.now = firedAt + 1000;
    await applyAlarmEvents(db, ctx, alarms, [{ key: nag.key, action: 'fired', at: firedAt, firedAt }]);
    expect(db.select().from(alerts).where(eq(alerts.key, nag.key)).get()?.state).toBe('fired');
    expect((await alarms.list()).some((a) => a.key.startsWith(`${nag.key}:nag`))).toBe(true);
  });

  it('Mark done answers the occurrence and cancels what is left for it', async () => {
    const { db, ctx, clock, alarms, card, nag } = await bookedCard();
    await applyAlarmEvents(db, ctx, alarms, [
      { key: nag.key, action: 'done', at: clock.now, firedAt: clock.now },
    ]);
    expect(answeredOccurrences(db).has(`${card.id}:2026-12-12`)).toBe(true);
    expect(await alarms.list()).toEqual([]);
  });

  it('missed while off is recorded, and test alarms are ignored', async () => {
    const { db, ctx, clock, alarms, notify } = await bookedCard();
    await applyAlarmEvents(db, ctx, alarms, [
      { key: notify.key, action: 'missed', at: clock.now, firedAt: Date.parse(notify.fireAt) },
      { key: 'test:123', action: 'fired', at: clock.now, firedAt: clock.now },
    ]);
    expect(db.select().from(alerts).where(eq(alerts.key, notify.key)).get()?.state).toBe('missed');
    expect(db.select().from(fireLog).where(eq(fireLog.event, 'missed_detected')).all()).toHaveLength(1);
    expect(missedAlerts(db).map((a) => a.key)).toEqual([notify.key]);
    acknowledgeMissed(db, '2026-12-03T00:00:00.000Z');
    expect(missedAlerts(db)).toEqual([]);
  });
});
