// Twice a day, with the app closed, Android runs this so alarms keep getting booked past the planner's
// 35-day window, and anything a phone cleaner wiped is booked again (docs/architecture/alarms.md).
// Defined at module scope from index.ts, because a background run starts the JS without any screen.

import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { openAppDb } from '@/db';

import { syncAlarms } from './planner';

const TASK = 'lifedesk-replan';

TaskManager.defineTask(TASK, async () => {
  try {
    const { db, ctx } = openAppDb();
    await syncAlarms(db, ctx);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Registers the twice-daily run. Safe to call on every open. */
export async function startWatchdog(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 12 * 60 });
}
