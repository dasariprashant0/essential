# @munshi/alarms

Local Expo module (Kotlin) that books, cancels and lists alarms, re-books them after boot, updates and clock changes, and rings Ring alarms full screen on the alarm stream. Spec: [`docs/architecture/alarms.md`](../../docs/architecture/alarms.md).

```ts
import { createNativeAlarms, isNativeAlarmsAvailable } from '@munshi/alarms';

const alarms = createNativeAlarms(); // satisfies AlarmsPort from @munshi/core
await runPlanner(db, alarms, { now: Date.now() });
await applyAlarmEvents(db, ctx, alarms, await alarms.consumeFireEvents()); // on open and resume
alarms.onEvent((e) => applyAlarmEvents(db, ctx, alarms, [e])); // while the app is up
```

Only the app shell uses this package. Screens go through the planner (ADR 0007, enforced by lint).

| Path                                   | What                                                                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`                         | `createNativeAlarms()`, `isNativeAlarmsAvailable()` (false in Expo Go)                                                                              |
| `src/port.ts`                          | Pure wrapper over the native module; unit-tested in `port.test.ts`                                                                                  |
| `oem/*.json`                           | Battery and autostart steps per OEM; step ids are i18n keys under `oem.steps`                                                                       |
| `android/`                             | Kotlin: `LifedeskAlarmsModule`, `Scheduler`, `AlarmStore`, `AlarmReceiver`, `RebookReceiver`, `RingService`, `RingActivity`, `Notifications`, `Oem` |
| `android/src/main/AndroidManifest.xml` | Permissions, receivers, ring service and activity, merged into the app                                                                              |

Native changes need a new build; OTA updates can't ship them.
