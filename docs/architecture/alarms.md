# Alarms and reminder reliability

Reliability is the product. This doc is the spec for `packages/alarms` and the planner, and the checklist that must pass before any release.

Android only (ADR 0002). An earlier research pass also covered iOS AlarmKit; that is parked until iOS is in scope.

## Delivery per alert level

| Level  | v1 delivery                                                                                                                                               | Why                                                                                                           |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Quiet  | Not booked. Shows on Today                                                                                                                                |                                                                                                               |
| Notify | Exact alarm (`setExactAndAllowWhileIdle`) that posts a notification on channel `notify`                                                                   | Normal importance, default sound                                                                              |
| Nag    | Exact alarm per repeat on channel `nag`; each fire books the next one until done or `nagUntil`                                                            | Repeating alarms are inexact on Android, so we chain one-shots                                                |
| Ring   | `AlarmManager.setAlarmClock()` with a full-screen intent to the ring activity; audio on the alarm stream (`USAGE_ALARM`), looping until Stop or 5 minutes | Only `setAlarmClock` is exempt from Doze and shows the alarm icon; the alarm stream plays through silent mode |

### Why a native module and not only `expo-notifications`

The v0 scaffold schedules `expo-notifications` date triggers with `delivery: 'alarmClock'`. That is fine to prove timing, but a notification is not an alarm: it plays the channel sound once, can't take the screen reliably, and doesn't use the alarm audio stream. The plan is a small local Expo module in Kotlin:

```ts
// packages/alarms/src/index.ts
book(alarm: { key: string; requestCode: number; fireAt: string; level: 'notify' | 'nag' | 'ring'; title: string; body: string; itemId: string }): Promise<void>
cancel(requestCode: number): Promise<void>
list(): Promise<BookedAlarm[]>               // from the module's own device-protected store
permissions(): Promise<PermissionState>        // notifications, exact alarm, full-screen intent, battery optimisation, DND access
openSettings(kind: PermissionKind): Promise<void>
oemProfile(): Promise<{ manufacturer: string; os: string; steps: OemStepId[] }>
consumeFireEvents(): Promise<FireEvent[]>      // fired/acked while JS wasn't running
```

`expo-notifications` stays for the `POST_NOTIFICATIONS` runtime prompt only. Channels, notifications and actions are created natively so they work when JS isn't running.

### How the M2 module works

- `book` stores the alarm in device-protected `SharedPreferences`, then books it: Ring with `setAlarmClock`, Notify and Nag with `setExactAndAllowWhileIdle`. Without the exact-alarm permission it falls back to `setAndAllowWhileIdle` and returns `inexact`, which Health must show.
- When an alarm fires, `AlarmReceiver` removes it from the store and records a `fired` event. Notify and Nag post a notification (Nag with Mark done). Ring starts `RingService`, a `systemExempted` foreground service that loops the alarm sound with `USAGE_ALARM` and vibrates for up to 5 minutes, and posts a full-screen notification that opens `RingActivity` over the lock screen with Stop and Mark done. If the OS refuses the service, an insistent notification on the `ring` channel rings instead.
- Stop, Mark done, a 5-minute timeout and missed-while-off are recorded as events. JS reads them with `consumeFireEvents()` on open and resume, and gets them live through `onAlarmEvent`; `applyAlarmEvents` in `@munshi/db` turns them into `handleFired` (nag chaining), `answerOccurrence` and fire log rows.
- `RebookReceiver` re-books everything in the store on boot, locked boot, package replaced, time and zone change, quick boot and exact-alarm permission granted. An alarm less than 15 minutes overdue fires 5 seconds later; older ones become `missed` events.
- Test alarms (`testRing`) use the key prefix `test:` and are hidden from `list()` and events, so the planner never cancels them.
- Snooze (ring screen and ring notification) books a Ring 10 minutes out in one fixed slot with the key `test:snooze:<original key>`, so the planner leaves it alone. Stop or Mark done on a snoozed ring reports against the original key, so Mark done still answers the occurrence.

Known gap: a Nag's next repeat is booked by JS in `handleFired`, so if the app process is dead when a nag fires, the next repeat is booked the next time the app opens. The watchdog task closes this gap.

## Notification channels

Channel id, sound and importance can't be changed after a channel is created on a user's phone, so these are fixed now:

| Channel id | Name (en)  | Importance | Sound                      | Notes                                                          |
| ---------- | ---------- | ---------- | -------------------------- | -------------------------------------------------------------- |
| `notify`   | Reminders  | DEFAULT    | default                    |                                                                |
| `nag`      | Until done | HIGH       | default, vibrate           |                                                                |
| `ring`     | Alarms     | HIGH       | alarm sound, `USAGE_ALARM` | Full-screen intent; bypass DND only with the user's DND access |
| `system`   | App status | LOW        | none                       | Backup done, health problems                                   |

The v0 scaffold created a channel called `alarms`. Delete it in M2 (`deleteNotificationChannelAsync('alarms')`) on the maintainer's phone; no one else has it.

## Permissions

| Permission                                | How granted                                                                                                 | When we ask                                                                     |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `POST_NOTIFICATIONS` (Android 13+)        | Runtime prompt                                                                                              | Onboarding step 3, explained first                                              |
| `USE_EXACT_ALARM`                         | Granted at install for alarm/reminder apps; Play policy restricts who may declare it                        | Declared in config. Our core function qualifies; say so in the Play declaration |
| `SCHEDULE_EXACT_ALARM`                    | User toggle on Android 14+; declare with `maxSdkVersion="32"` alongside `USE_EXACT_ALARM`                   | Only needed for Android 12                                                      |
| `USE_FULL_SCREEN_INTENT`                  | Auto-granted on Play to alarm apps; otherwise a settings toggle on Android 14+                              | Check on every open; route to settings if revoked                               |
| `RECEIVE_BOOT_COMPLETED`                  | Install time                                                                                                | Declared                                                                        |
| Ignore battery optimisations              | `ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` is restricted by Play; use the settings screen intent instead | Onboarding and Health                                                           |
| DND access (`ACCESS_NOTIFICATION_POLICY`) | Settings toggle                                                                                             | Only if the user wants Ring through DND                                         |

Re-check all of them on every app open. Users and OEM updates revoke them.

The permissions are declared in `packages/alarms/android/src/main/AndroidManifest.xml` and merged into the app, with `SCHEDULE_EXACT_ALARM` capped at `maxSdkVersion="32"`. `FOREGROUND_SERVICE_SYSTEM_EXEMPTED` covers the ring service, which Android allows for apps that hold `USE_EXACT_ALARM`.

## Reliability checklist

Every item must be done before the closed beta.

1. **Rolling window.** Book only alerts within the planning window (35 days). Android allows a limited number of pending alarms per app (about 500, unverified); a year of daily nags would exceed it.
2. **One-shot exact alarms only**, re-booked after each fire.
3. **Re-book on every system event:** `BOOT_COMPLETED`, `LOCKED_BOOT_COMPLETED` (keep the next alarms in device-protected storage so they fire before first unlock), `MY_PACKAGE_REPLACED`, `TIME_SET`, `TIMEZONE_CHANGED`, and OEM quick-boot actions (`android.intent.action.QUICKBOOT_POWERON`, `com.htc.intent.action.QUICKBOOT_POWERON`).
4. **Watchdog.** A background task (`expo-background-task`, WorkManager, at least 12 hours apart) defined in `apps/mobile/services/watchdog.ts` and registered from `index.ts` runs `syncAlarms`: it applies stored fire events, follows a phone time zone change, and replans, so alerts past the 35-day window get booked without the app being opened. `list()` in the native module drops alarms the OS no longer holds (force stop, cleaners, a restored Auto Backup), so the planner books them again or records them missed. Missed alerts are shown on Today until the user acknowledges them. A `system` notification for misses is not built yet.
5. **Privacy.** With app lock on, `setPrivate` makes notifications private with a generic "Reminder" public version, hides the title on the ring screen and sets `FLAG_SECURE` on the app window.
6. **Fire log** with booked-at, fired-at, acknowledged-at for every alert. It separates "never booked" from "booked but dropped".
7. **Permissions** one at a time, each explained before the system prompt, re-checked on open.
8. **OEM guidance.** Detect Xiaomi/Redmi/POCO (HyperOS, MIUI), Vivo/iQOO (Funtouch, OriginOS), Oppo/Realme/OnePlus (ColorOS), Samsung (One UI). Show their autostart and battery steps with deep links where they exist (dontkillmyapp.com documents them). Store the steps as data in `packages/alarms/oem/*.json`.
9. **Separate channels** so muting one level doesn't mute the others.
10. **Missed while off.** On boot or open, anything whose fire time passed while the phone was off shows once on Today as "Missed while your phone was off".
11. **Health screen** shows booked count for the window, alerts on time last 7 days, and each check's status.
12. **Test alarm** from onboarding and Health: books a Ring 10 or 60 seconds out.

## Test matrix

Before every release, on stock settings (no manual whitelisting unless the onboarding asked for it):

| Phone                     | OS skin                 | Owner                                      |
| ------------------------- | ----------------------- | ------------------------------------------ |
| Redmi (any 2024+)         | HyperOS                 | Maintainer                                 |
| iQOO / Vivo               | Funtouch OS or OriginOS | Maintainer                                 |
| Samsung M-series          | One UI                  | Borrow or Firebase Test Lab for smoke only |
| Pixel emulator, API 35/36 | Stock                   | Emulator                                   |

Scenarios:

| #   | Scenario                                            | Pass                                                               |
| --- | --------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | Ring 2 min out, screen off, phone locked            | Fires within 5 s, takes the screen, sound on alarm stream          |
| 2   | Ring while ringer is on silent                      | Audible                                                            |
| 3   | Notify 10 min out, then reboot before it fires      | Fires after reboot within 60 s of time                             |
| 4   | Ring 3 days out, phone idle on desk                 | Fires within 60 s                                                  |
| 5   | Install an update (new build) with alerts pending   | All alerts still booked after update                               |
| 6   | Change time zone and back                           | Wall-clock alerts fire at local time                               |
| 7   | Nag, ignore for 1 hour                              | Repeats every 30 min; stops on Mark done                           |
| 8   | Swipe app from recents, OEM "clean all"             | Next alert still fires                                             |
| 9   | Revoke exact alarm / full-screen intent in settings | Health shows the problem on next open; alerts fall back and say so |
| 10  | Restore backup on a second phone                    | All future alerts booked, test alarm rings                         |

Record results in the release PR. A failure on a target phone blocks the release.

## Things OTA updates can't fix

Anything in the native module, permissions, channels or config plugins needs a store build. Plan alarm fixes as store releases.
