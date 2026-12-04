# Roadmap

Milestones in build order. Each ends with an exit check; don't start the next until it passes. No dates: this is a one-person project and the order matters more than the calendar.

## M0: Foundation (no features)

Goal: the repo shape that every later milestone assumes.

- [x] Move the Expo app to `apps/mobile`, add npm workspaces, create empty `packages/core`, `templates`, `db`, `alarms`, `ui` with their own `package.json` and `tsconfig` (ADR 0009).
- [x] Delete v0 scaffold code that won't survive: `lib/`, `constants/Colors.ts`, `components/Themed.tsx`, web-only files (`app/+html.tsx`, `*.web.ts`), SpaceMono template font. Remove `react-dom`, `react-native-web`, `expo-web-browser` if nothing needs them.
- [x] Prettier, `no-restricted-imports` layering rules, Vitest in `packages/*`, CI runs `test` alongside typecheck and lint.
- [x] i18n wiring (`i18next`, `expo-localization`), `en` and `hi` resource files, parity check in CI.
- [x] `packages/ui` theme provider reading `packages/ui/vendor/monoline/native.json`; DM Mono, Space Mono and a Devanagari font embedded via the `expo-font` plugin.
- [x] `eas init`, first EAS build (preview profile) installed on the maintainer's phone.
- [x] Brand assets: icon master, adaptive layers, notification glyph, splash.

Exit: `npm run check` and tests pass in CI; dev build with the Lifedesk icon opens to an empty four-tab shell in English and Hindi.

## M1: Engine

- [x] `core`: ids (UUIDv7), HLC, money, schedules (once, repeat, expiry, daily service), occurrence expansion, alert planning. Full tests.
- [x] `db`: Drizzle schema per [data-model.md](architecture/data-model.md), migrations, change log writes, fixtures.
- [x] `templates`: zod schema, validation test, first 10 templates across packs.
- [x] Planner with a fake alarms module: idempotent diff, rolling window, nag chaining.

Exit: a test creates an item from a template, plans 35 days of alerts, edits it, and the diff books and cancels exactly what changed. Passes: `packages/db/src/planner.test.ts` ("M1 exit").

## M2: Alarms on real phones (the make-or-break milestone)

- [x] `packages/alarms` Kotlin module with `book`, `cancel`, `list`, receivers, ring activity on the alarm stream.
- [x] Channels `notify`, `nag`, `ring`, `system`; delete the v0 `alarms` channel.
- [x] Permissions flow and OEM profiles for Xiaomi, Vivo/iQOO, Oppo/Realme, Samsung (onboarding reliability step and health screen).
- [ ] Watchdog background task, fire log, missed-while-off.
- [x] Health screen and test alarm (You > Reminder health; booked list, last error, 10-second test ring).
- [ ] Run the full [test matrix](architecture/alarms.md#test-matrix) on Redmi and iQOO/Vivo.

Exit: zero failures on the matrix on both phones, including 3 idle days. If this fails, nothing else matters; fix before M3.

## M3: Core screens

- [x] Onboarding (welcome, pick, setup, reliability).
- [ ] Today, Things (list and month), Add (template search), item form, item detail, ringing screen.
- [x] All ~40 v1 templates (47 across the 8 v1 packs; 57 across 9 after the health pack, a plain reminder and warranties, memberships and school fees on 4 Dec 2026).
- [x] App lock (fingerprint or device PIN, asks again after a minute away).
- [ ] Maestro E2E for onboarding and add.

Exit: maintainer uses it as their only reminder app for 2 weeks with no missed alert.

## M3b: Quick add (ADR 0015)

Runs alongside M3 or after it; must not hold up M2 or M3.

- [x] Phrase corpora: 200+ real phrasings each for English, Hindi and Hinglish, with expected parses, as test fixtures (`packages/core/src/quick-add/corpus/`). Written by the parser's author, so the pass rate overstates real use; add phrasings from beta users as they come in.
- [x] Rule-based parsers in `packages/core/quick-add/`, shared output shape with per-field confidence. A clock time on a template with no time field becomes an alarm about it; "kal" is tomorrow unless the phrase is in the past tense.
- [ ] Voice input via on-device `SpeechRecognizer` (`hi-IN`, `en-IN`), offline-first, with a check for the offline Hindi pack.
- [x] QuickAdd screen with editable "We understood" lines (a tap opens the template form prefilled).

Exit: ≥ 85% of corpus phrases parse to the right template and date with no edits; voice works offline on both test phones with language packs installed.

## M4: Money, home help, sharing out, backup, observability

- [ ] Money tab (done: month totals, bills, home help salary and delivery bills, lent and borrowed with WhatsApp nudge and UPI link), bill detail with Mark paid and Undo, IOU with WhatsApp nudge and UPI link, home help attendance and month-end salary, slip sharing, quick expense.
- [ ] Google Drive encrypted backup in both modes (ADR 0014). Done so far: backup to a file through the share sheet, restore from a file (also from onboarding), delete all data.
- [ ] Consent screen; Sentry, reminder telemetry, PostHog, all opt-in. `expo-updates` with fingerprint runtime.
- [ ] Remote config with minimum version.
- [ ] Hindi copy written and reviewed by a native speaker.
- [x] Salary plan: income, payday, parts by amount or percent, starter splits, quick expense per part, savings goals with a monthly amount (ADR 0018).
- [x] Beyond India (ADR 0017), first part: currency setting (INR, USD, EUR, GBP, AED, SGD, CAD, AUD), UPI pay links only for INR.
- [ ] Beyond India, rest: currency stored per space (now a device setting), region tags on template packs, money in template summaries.

Exit: everything in [spec v1 scope](product/spec.md#v1-scope-public-android-launch) works offline on both test phones.

## M5: Closed beta

- [ ] Display name final (package id decided, ADR 0011), Play developer account, privacy policy and landing page live at `lifedesk.prashantdasari.com`.
- [ ] Play closed testing with 20 to 50 people; at least 12 opted in for 14 consecutive days (Play's gate for new personal accounts).
- [ ] Usability test of mono vs sans fonts with 5 to 10 non-technical users.
- [ ] Weekly: reminder telemetry by OEM, crash-free rate, which templates get added.

Exit: no confirmed silent misses for 2 weeks across testers; crash-free sessions ≥ 99.5%.

## M6: Public v1 on Play

Staged rollout 5% → 20% → 50% → 100%, following [release/checklist.md](release/checklist.md).

## After v1

v1.1: accounts (Google sign-in), sync on Cloudflare, family spaces with roles and backup-person escalation, widgets, custom templates, warranties, kids and school, service by km. v1.2: family health, SMS import if Play allows, Hinglish quick add. v2: tithi dates, web, iOS.
