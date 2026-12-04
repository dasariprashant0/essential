# Screens

28 screens plus a flow map, icon concepts and a tab bar were designed on 2 Dec 2026 at 390 × 844 in the Monoline style. The design canvas is private to the maintainer; this is the build reference. Screen names below match the design file names so they can be looked up.

Route column is the proposed Expo Router path. Version is when it ships.

## Onboarding

| Screen                           | Route                       | Purpose                                                                                                                                        | Data it needs                       | Ships |
| -------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ----- |
| Welcome                          | `/(onboarding)/welcome`     | Name, four-line pitch, "No sign-up. Works offline. No ads." Get started, Restore from backup                                                   | none                                | v1    |
| OnbPick: pick what to track      | `/(onboarding)/pick`        | "What should we never let you forget?" Multi-select chips mapped to templates. Step 1 of 3, Skip                                               | onboarding chip list (template ids) | v1    |
| OnbSetup: fill the dates         | `/(onboarding)/setup`       | One date per picked template, skip any. Shows "4 reminders ready"                                                                              | templates' primary date field       | v1    |
| OnbPerm: make reminders reliable | `/(onboarding)/reliability` | Detects OEM ("Vivo phone found. Three switches"), steps for notifications, exact alarms, battery, autostart. Test alarm in 10 s. "Do it later" | permission state, OEM profile       | v1    |

## Daily use

| Screen                     | Route                                           | Purpose                                                                                                                                                            | Data it needs                                                     | Ships         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ------------- |
| Main: Today                | `/(tabs)/index`                                 | Date, Add, quick-add field, Needs you (nagging, overdue), Check in rows (maid, milk: Yes/No), Next 7 days                                                          | occurrences today and next 7 days, check-in items, unacked alerts | v1            |
| AddPicker: template search | `/add` (modal)                                  | Search or plain words, template results with pack and default reminders, browse packs                                                                              | template index                                                    | v1            |
| QuickAdd: plain words      | `/add/quick`                                    | Text or voice in (English, Hindi, Hinglish), parsed fields shown as "We understood", tap a line to change, Save or pick a template                                 | quick-add parsers, speech recognition                             | v1 (ADR 0015) |
| ItemForm: template form    | `/add/[templateId]` and `/item/[id]/edit`       | Template fields, optional photo, "We'll remind you" with planned alerts, change when and how                                                                       | template, planned alerts                                          | v1            |
| NewAlarm: alarm form       | same form, alarm template                       | What, date, time, alert level segmented (Quiet/Notify/Nag/Ring), heads-up, repeat, plain-words summary "Rings Sun 14 Mar 2027 at 07:30. That is 102 days from now" | alarm template                                                    | v1            |
| ItemDetail                 | `/item/[id]`                                    | Pack and key field, title, countdown, next alert, fields, history, main action (Renewed, set next date), share, contextual link                                    | item, log, next alert                                             | v1            |
| Things                     | `/(tabs)/things`                                | Count, search, filters, grouped list. List / Month toggle                                                                                                          | items with next occurrence                                        | v1            |
| Calendar: month view       | `/(tabs)/things?view=month`                     | Month grid with due and ring marks, selected day list                                                                                                              | occurrences for the month                                         | v1            |
| Notifs                     | (system UI)                                     | Reference for notification content per level: title, body, actions                                                                                                 | alert payloads                                                    | v1            |
| Ringing                    | `/ring/[alertId]` (full-screen intent activity) | Date, time, title, note, "Set by you, 102 days ago", Stop and open, Snooze 10 min, Snooze to 18:00. Always the midnight theme                                      | alert, item                                                       | v1            |

## Money and home help

| Screen                     | Route                            | Purpose                                                                                                                                    | Data it needs                           | Ships          |
| -------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | -------------- |
| Money: this month          | `/(tabs)/money`                  | Totals (due, paid, owed to you, you owe), grouped rows                                                                                     | money obligations and log for the month | v1             |
| Bill detail                | `/item/[id]` (bill variant)      | Due date, amount, repeats, heads-up, on-the-day level, logs-as, paid before, Mark paid with plain-words consequence, change amount, delete | item, payment log                       | v1             |
| Lent                       | `/item/[id]` (IOU variant)       | Who owes, amount, promised date, the nudge message preview with UPI link, history, Got it back / Nudge now / Got part                      | item, log, UPI id                       | v1             |
| Help: month-end salary     | `/item/[id]` (home help variant) | Month attendance grid, salary, leaves (paid allowance), advances, due, Pay by UPI, Send slip                                               | attendance log, salary rules            | v1             |
| Checkin: leave and advance | bottom sheet                     | Came / Half day / Leave / Holiday, advance amount, month so far                                                                            | attendance log                          | v1             |
| AddExpense: quick expense  | `/add/expense`                   | Amount, category chips, paid with (UPI/Card/Cash), where, when                                                                             | expense categories                      | v1 (secondary) |

## Family (v1.1)

| Screen             | Route                 | Purpose                                                                                      | Ships |
| ------------------ | --------------------- | -------------------------------------------------------------------------------------------- | ----- |
| Family and spaces  | `/you/family`         | Spaces with members, how sharing works, invite, new space                                    | v1.1  |
| Invite on WhatsApp | `/you/family/invite`  | Role (add and edit / only see), message preview with join link, 7-day expiry, in-person code | v1.1  |
| SharedItem         | `/item/[id]` (shared) | Who gets the alert, backup person, activity, "I'll pay it"                                   | v1.1  |

## You and settings

| Screen                  | Route         | Purpose                                                                                                          | Ships |
| ----------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------- | ----- |
| Settings: You           | `/(tabs)/you` | Health banner when a fix is needed, grouped settings                                                             | v1    |
| Health: reminder health | `/you/health` | Device and OS, daily checks with status and fixes, alerts on time last 7 days, booked ahead, test alarm in 1 min | v1    |
| Backup and restore      | `/you/backup` | Last backup, where, how often, photos, recovery key, moving phones, Back up now, Restore, Export file            | v1    |

## Brand and components

| Board   | Use                                                                                                                                                                     |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Icons   | Four icon concepts. **Bahi-khata chosen 2 Dec**: orange cloth ledger with white string on dark. Shown under squircle and circle masks and as the white status-bar glyph |
| Splash  | Name and line "Your home's dates, dues and money"                                                                                                                       |
| TabBar  | Four word tabs, active state with orange underline                                                                                                                      |
| FlowMap | Seven lanes: first run, add anything, when it is due, daily routine, money, family, safety net                                                                          |

## Where the design and the plan disagree

Resolve these before building the affected screen. Each is also in [open-questions.md](../open-questions.md).

1. **Quick add language.** Resolved 2 Dec: ship the design (English, Hindi, Hinglish, voice) in v1, ADR 0015. Keep the "Works offline" copy only when the phone has the offline Hindi speech pack; otherwise say so.
2. **Booked ahead.** Health shows "212 alarms to Nov 2027". The alarm design books a rolling window (next occurrence per item within a few weeks) because Android caps pending alarms per app. Recommendation: show "Next 30 days: 23 booked. Everything after is planned and books itself."
3. **Backup encryption.** Resolved 2 Dec: the user chooses Standard (key in the Drive app folder, default) or Private (passphrase + recovery code), ADR 0014. The Backup screen needs a mode row, and "a key only you hold" copy only in Private mode.
4. **Invite link domain.** Invite uses `munshi.app/j/...`. Use `lifedesk.prashantdasari.com/j/...` (decided 2 Dec for the web pages) unless a dedicated domain is bought; App Links verification works on a subdomain. v1.1.
5. **Health device copy.** Health and OnbPerm hard-code "Vivo V29 · OriginOS 4"; the real screen reads `Device.manufacturer`, model and OS from `expo-device` and maps to an OEM profile. Fine, just note it.
6. **Expense categories.** AddExpense uses Food, Transport, Rent, Shopping, Bills, Health, Other. The v0 scaffold uses a different list. Use the design's list.
7. **Ringing theme.** The design uses Monoline's midnight theme with the lime `accent-2` for Stop. Keep it; it's intentional so the screen is unmistakable half-awake.
