# Essential

Personal all-in-one app. Expo SDK 58, TypeScript, expo-router. Everything is stored on the device (AsyncStorage); there is no backend.

## Tabs

**Alarms** — set an alarm for any future date and time, months ahead if needed. Each alarm is a local notification scheduled with `expo-notifications` using a `date` trigger and `delivery: 'alarmClock'`, so on Android it goes through `AlarmManager.setAlarmClock()` and survives reboots. Toggle to disable/re-enable, long-press to delete.

**Finances** — log an expense in INR with a category and note. Shows the current month's total. Long-press to delete.

## Running it

`expo-notifications` and the date picker carry native code, so use a development build rather than Expo Go:

```bash
npm install
npx expo run:android        # or: npx eas-cli@latest build --profile development --platform android
npx expo start --dev-client
```

## Known limits of v1

- An alarm is a high-priority notification with the default sound, not a full-screen ringing alarm with snooze. A true alarm screen needs a native module (Android full-screen intent, iOS AlarmKit) and is the next step.
- Android 14+ denies exact alarms by default for new installs. The app declares `USE_EXACT_ALARM` (auto-granted on Android 13+) and `SCHEDULE_EXACT_ALARM`, and asks once on first launch. Without it, alarms fall back to approximate timing.
- iOS caps pending local notifications at 64 per app.
- Web is not a target; the date picker does not render there.
