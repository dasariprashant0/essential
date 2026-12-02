# Architecture overview

## Shape

Local-first. The SQLite database on the phone is the source of truth and all scheduling happens on the device. The app works fully offline, so a reminder never depends on a server. From v1.1 a small server only syncs changes between a family's devices and relays family alerts.

```
┌──────────────────────── phone ────────────────────────┐
│  apps/mobile (Expo Router screens)                     │
│      │ hooks / queries                                 │
│      ▼                                                 │
│  packages/core ── pure TS: schedules, occurrences,     │
│      │            alert planning, money, quick-add     │
│      │                                                 │
│  packages/templates ── JSON + zod schema               │
│      │                                                 │
│  db (expo-sqlite + Drizzle) ◄──── planner ────► packages/alarms
│                                     (diff)       (Kotlin: AlarmManager,
│                                                   full-screen intent,
│                                                   boot receiver)
└───────────────────────────┬────────────────────────────┘
                            │ v1.1: change log push/pull per space
                 ┌──────────▼───────────┐
                 │ server: Workers + D1 │
                 │ Durable Object/space │
                 └──────────────────────┘
```

## Packages

Target layout, created in milestone M0 (see [roadmap](../roadmap.md)). Today the repo is a single Expo app at the root; M0 moves it.

| Path                 | Holds                                                                                                                                                                                        | Depends on           | Rules                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile`        | Expo app: routes in `app/`, screens, hooks, db wiring, i18n resources                                                                                                                        | everything below     | Thin. No business rules in components                                                                                  |
| `packages/core`      | Types for items, templates, schedules; recurrence (rrule); time zones; occurrence expansion; alert planning; money maths in paise; quick-add parsers (English, Hindi, Hinglish); HLC; UUIDv7 | nothing React Native | Pure TypeScript, deterministic (inject `now` and zone), unit-tested hard. Reused by the server and a future web client |
| `packages/templates` | Template JSON files, zod schema, pack definitions, search keywords in en and hi                                                                                                              | `core` types         | New use cases ship here as data                                                                                        |
| `packages/db`        | Drizzle schema, migrations, query helpers                                                                                                                                                    | `core`               | The only place SQL lives. Schema per [data-model.md](data-model.md)                                                    |
| `packages/alarms`    | Local Expo module: `book`, `cancel`, `list`, `permissions`, `oemProfile`, boot/update/time-change receivers, full-screen ring activity                                                       | Expo Modules API     | The riskiest code, behind a small API. See [alarms.md](alarms.md)                                                      |
| `packages/ui`        | Monoline primitives for React Native, built from vendored tokens                                                                                                                             | `react-native`       | No business logic. Later moves to the monoline repo                                                                    |
| `apps/server` (v1.1) | Cloudflare Worker, D1 schema, Durable Object per space                                                                                                                                       | `core`               | Stores the minimum. ₹0 on free tier                                                                                    |

Whether `packages/db` is separate or lives inside `apps/mobile/db` is a small call; separate keeps the server able to share types. Workspaces use npm (already in use); Expo SDK 52+ resolves monorepos without metro config changes, but verify with `expo-doctor` after the move.

## Layering rules

- Screens call hooks; hooks call `db` queries and `core` functions; nothing in `app/` imports `expo-sqlite`, `expo-notifications` or the alarms module directly.
- `core` never imports React, React Native or Expo. If you need `Date.now()`, take `now` as a parameter.
- Side effects that touch the OS (booking, notifications, sharing, UPI intents, file IO) live in `apps/mobile/services/` and are called from hooks or the planner.

## The scheduling pipeline

This is the heart of the app. One function decides what should be booked; another makes the OS match.

1. **Expand.** For each live item, `core.occurrences(item, window)` returns dated occurrences in the planning window (default: now to now + 35 days, configurable).
2. **Plan.** `core.planAlerts(occurrences, alertRules, now)` returns the alerts that should exist: occurrence id, fire time (UTC), level, stable key.
3. **Diff.** The planner compares planned alerts with the `alerts` table and with `alarms.list()` from the OS. It produces book, cancel and keep sets keyed by a **stable alert key** (`itemId:occurrenceDate:ruleIndex`), never by "cancel all and recreate".
4. **Apply.** `alarms.book()` and `alarms.cancel()` for the differences; write booked-at into `alerts` and `fire_log`.
5. **Record.** When an alert fires, the native side writes fired-at to a small device-protected store; the app copies it into `fire_log` on next open. Acknowledge writes acknowledged-at.

The planner runs on: app open, any item change, the daily watchdog job, boot, locked boot, app update, time and timezone change. It is idempotent: running it twice books nothing new.

Nag repeats are not pre-booked as a series. Each nag fire books the next one until the item is done or the nag window ends.

## Local data

- `expo-sqlite` with Drizzle ORM and `drizzle-kit` migrations bundled into the app. Migrations run at startup before the splash hides.
- WAL mode on. One connection.
- Schema and rules: [data-model.md](data-model.md).
- Receipt and certificate photos (v1.1) live in the app's private files directory, referenced by path; encrypted at rest.

## Sync (v1.1)

- Each row carries `space_id`, `owner_id`, HLC `updated_at` and a tombstone from v1, so sync needs no schema migration.
- Each write also appends to a local `change_log` (table, row id, changed fields, HLC). v1 writes it but never sends it, which proves the format before sync exists.
- Push: device sends its unsent change log entries for each space to that space's Durable Object, which writes D1. Pull: device asks for changes since its last seen HLC per space.
- Merge: last writer wins per field by HLC. Tombstones win over edits with an earlier HLC.
- Each device books alarms only for items where it is the assignee or a watcher with alerts on.
- Auth: to be decided in v1.1 (phone OTP costs money; Google sign-in is free and already needed for Drive backup). See open questions.

## Backup (v1)

- Daily on Wi-Fi and on demand: a consistent SQLite snapshot (`VACUUM INTO`) plus photos, zipped, encrypted, uploaded to the Google Drive app data folder.
- Encryption mode is the user's choice (ADR 0014): Standard, with a random key stored in the Drive app folder, or Private, with a key derived from a passphrase plus a one-time recovery code.
- Restore replaces the local database, then runs the planner, then rings a test alarm.
- Export: the same file saved locally, and a CSV of items and money for people who want their data out (DPDP Act readiness).

## Template updates without a release

v1 ships templates bundled. Remote template updates (a signed JSON bundle fetched from a static host, versioned, validated against the zod schema, falling back to bundled) come after launch. Template ids and field keys are stable forever once shipped, because items reference them.

## Observability

- Crash reporting: Sentry with the Expo plugin, source maps uploaded per build and per update. Off in development builds.
- Reminder telemetry (opt-in): counts of booked, fired late (> 60 s), missed, per OEM and OS version. No titles, people or amounts.
- Product analytics (opt-in): PostHog, events only.
- Nothing ships until ADR 0013's consent screen exists.

## Security

- App lock with `expo-local-authentication`, re-locks after a timeout in background.
- Backup encrypted before it leaves the phone.
- No secrets in the app bundle beyond public keys (Sentry DSN, PostHog key, Google OAuth client id are public by design).
- Data export and deletion available from You.
