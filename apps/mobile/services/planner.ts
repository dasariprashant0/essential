// Every write that changes when something is due runs the planner afterwards, so the booked alarms
// always match the database (docs/architecture/overview.md#the-scheduling-pipeline).

import { formatDate, type Locale } from '@munshi/core';
import { answerOccurrence, runPlanner, type Db, type NewRow, type WriteContext } from '@munshi/db';

import i18n from '@/i18n';

import { alarms } from './alarms';

let running: Promise<unknown> = Promise.resolve();

/** Runs the planner. Calls are queued so two runs never diff against the same OS state. */
export function replan(db: Db): Promise<void> {
  const locale = (i18n.language === 'hi' ? 'hi' : 'en') as Locale;
  const next = running.then(() =>
    runPlanner(db, alarms, {
      now: Date.now(),
      text: (item, alert) => ({
        title: item.title,
        body: i18n.t(`notify.${alert.level}`, { date: formatDate(alert.occurrenceOn, locale) }),
      }),
    }),
  );
  running = next.catch((e: unknown) => console.warn('planner failed', e));
  return next.then(() => undefined);
}

/** Marks an occurrence done, paid, came and so on, then replans. */
export async function answer(
  db: Db,
  ctx: WriteContext,
  entry: NewRow<'log_entries'> & { itemId: string; occurrenceOn: string },
): Promise<void> {
  await answerOccurrence(db, ctx, alarms, entry);
  await replan(db);
}
