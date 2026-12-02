# Essential

[![CI](https://github.com/dasariprashant0/essential/actions/workflows/ci.yml/badge.svg)](https://github.com/dasariprashant0/essential/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

An open-source, all-in-one personal app for Android, built with Expo. It starts with the things stock apps don't do well: alarms you can set for any date months ahead, and a quick expense log in rupees. Everything stays on your phone. There is no account and no server.

> Early stage. The app works but is a first version, and its name and scope may change.

## Features

**Alarms.** Set an alarm for any future date and time. Each one is a local notification scheduled with `expo-notifications` using a `date` trigger and `delivery: 'alarmClock'`, so on Android it goes through `AlarmManager.setAlarmClock()`, fires at the exact time and survives reboots. Toggle to switch one off, long-press to delete.

**Finances.** Log an expense in INR with a category and a note, and see this month's total. Long-press to delete.

## Getting started

You need Node.js 20 or later and an Android phone or emulator. `expo-notifications` and the date picker include native code, so the app needs a development build; Expo Go won't run it.

```bash
git clone https://github.com/dasariprashant0/essential.git
cd essential
npm install
npx expo run:android          # builds and installs a development build
```

Without Android Studio, build in the cloud instead: `npx eas-cli@latest build --profile development --platform android`, install the APK, then run `npx expo start --dev-client`.

Before you rely on an alarm months out, set one two minutes ahead and check that it fires on your phone. Some manufacturers' battery savers (MIUI/HyperOS, Funtouch/OriginOS, ColorOS) can delay or kill notifications; allow the app to run in the background in system settings.

## Project layout

```
app/            screens (expo-router); app/(tabs) holds the tabs
lib/            alarms, finances and storage logic, no UI
components/     shared themed components
constants/      colours
```

## Known limits

- An alarm is a high-priority notification with the default sound, not a full-screen ringing alarm with snooze. That needs a native module and is planned.
- Android 14+ denies exact alarms by default for new installs. The app declares `USE_EXACT_ALARM` and `SCHEDULE_EXACT_ALARM` and asks once on first launch. Without the permission, alarms fall back to approximate timing.
- Data lives in AsyncStorage on the device. Uninstalling the app deletes it, and there is no backup or export yet.
- Android is the target. iOS should build but is untested, and web is not supported.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and please follow the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
