// Turns what the alarms module reports (fires, Stop, Mark done, missed while off) into db writes.
// Called by the app shell on open, on resume and on each live event (docs/architecture/alarms.md).
import { parseAlertKey, toIso, type AlarmsPort } from '@munshi/core';
import { eq } from 'drizzle-orm';

import type { Db, WriteContext } from './client';
import { answerOccurrence, handleFired } from './planner';
import { alerts, fireLog } from './schema';

/** Mirrors FireEvent in @munshi/alarms, so db doesn't depend on the native package. */
export type AlarmEvent = {
  key: string;
  action: 'fired' | 'done' | 'dismissed' | 'timeout' | 'missed';
  at: number;
  firedAt: number;
};

const isAlertKey = (key: string) => {
  try {
    parseAlertKey(key);
    return true;
  } catch {
    return false;
  }
};

export async function applyAlarmEvents(
  db: Db,
  ctx: WriteContext,
  port: AlarmsPort,
  events: AlarmEvent[],
): Promise<void> {
  for (const e of events) {
    if (!isAlertKey(e.key)) continue; // test alarms and anything foreign
    switch (e.action) {
      case 'fired':
        await handleFired(db, port, { key: e.key, firedAt: e.firedAt }, ctx.now());
        break;
      case 'done': {
        const { itemId, occurrenceOn } = parseAlertKey(e.key);
        await answerOccurrence(db, ctx, port, {
          itemId,
          occurrenceOn,
          occurredAt: toIso(e.at),
          kind: 'done',
        });
        break;
      }
      case 'dismissed':
        db.transaction((tx) => {
          tx.update(alerts)
            .set({ state: 'acknowledged', acknowledgedAt: toIso(e.at) })
            .where(eq(alerts.key, e.key))
            .run();
          tx.insert(fireLog)
            .values({ alertKey: e.key, event: 'acknowledged', at: toIso(e.at), reason: 'user' })
            .run();
        });
        break;
      case 'missed':
        db.transaction((tx) => {
          tx.update(alerts).set({ state: 'missed' }).where(eq(alerts.key, e.key)).run();
          tx.insert(fireLog)
            .values({ alertKey: e.key, event: 'missed_detected', at: toIso(e.at), reason: 'boot' })
            .run();
        });
        break;
      case 'timeout':
        break;
    }
  }
}
