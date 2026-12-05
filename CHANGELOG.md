# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [semver](https://semver.org/).

## [Unreleased]

### Added
- Project docs: product spec, screen inventory, architecture, data model, templates, alarm reliability, design system, conventions, config, roadmap, release checklist, ADRs and open questions.
- `app.config.ts` with development, preview and production variants; `eas.json`; `.env.example`; `.nvmrc`; `.editorconfig`.
- Vendored Monoline React Native tokens.
- M0 foundation: npm workspaces (`apps/mobile`, `packages/{core,templates,db,alarms,ui}`), Prettier, layering lint rules, Vitest, i18n (English and Hindi) with a parity check, `@munshi/ui` theme provider and `Text`, DM Mono, Space Mono and Noto Sans Devanagari embedded at build time, four-tab shell (Today, Things, Money, You). CI runs `npm run check`.
- 37 more templates (47 in all) covering every v1 pack: dates, bills, documents, vehicle, home, home help, lent and borrowed, tax.
- Money tab: month totals (due, paid, owed to you, you owe), bills with due, overdue and paid states, home help salary after leaves and advances, delivery bills, lent and borrowed with a WhatsApp reminder carrying a UPI pay link.
- You tab: language, your name and UPI id for payment links, paid leaves per month, about.
- Bahi-khata app icon, adaptive and monochrome layers, splash mark, notification glyph, Play icon and feature graphic.
- Item detail: undo a mistaken answer from the history, pause and resume reminders, share details, notes on every item.
- Bills: paid a different amount. Loans: part payments, WhatsApp reminder from the item, a WhatsApp number on money lent.
- Home help: mark a missed day, salary paid, advance given.
- Salary plan: see and delete this month's expenses for each part.
- You: light, dark or phone look. Backup: export history as a CSV spreadsheet.
- Choose how often things repeat (medicine, refills, subscriptions, insurance, SIPs, servicing and more). New templates: repeating reminder, other bill, rent received, recurring deposit, GST return, PPF deposit, life certificate, festival.
- Bills: "paid part of it, still due". Salary: say whether a payment is for this month or last month.

- Reminders: choose how loud each item is (quiet, usual, ring like an alarm) and add an early heads-up.
- Reminders keep getting booked months ahead without opening the app; items follow the phone's time zone after travel; Today says when reminders didn't go off while the phone was off.
- Quick add understands "last day of the month", "mahine ki aakhri tareekh" and 29 February.
- Forms ask before leaving with unsaved changes; optional dates and choices can be cleared.
- App lock hides titles on the lock screen and blocks screenshots. A copy is kept before Delete everything or a restore, with a button to put it back.
- Salary plan follows your pay day. Big advances to home help come off the following months.
### Fixed
- WhatsApp reminders show your UPI id as text, since WhatsApp doesn't open UPI links. Switching currency warns that amounts aren't converted. Deleting a plan part says how many expenses drop out.
- Onboarding opens what you already added instead of adding a second; the sample link no longer adds copies; nag repeats keep their text; reminders first due late in the evening still repeat.
- Home help joining mid-month is paid pro rata; months before the start show nothing; a day marked twice counts once.
- Loans overdue for months keep their date and buttons; paying more than is owed is refused.
- A bill with no usual amount asks how much was paid. Advances are not offered for deliveries.
- WhatsApp links work for numbers with or without a country code.
- CSV opens cleanly in Excel (Hindi, ₹) and titles can't run as formulas.
- Saving twice by double tapping, editing resetting a schedule's start or time zone, renaming a person creating a duplicate, quick add naming things "Month".
- Today shows one overdue row per item; birthdays and festivals don't sit in Overdue.
- Alarms wiped by force stop or a phone cleaner are booked again on next open; a failed booking is no longer shown as booked; each snooze is separate; marking done or deleting stops a ring and its snooze.
- "Aaj raat 12 baje" lands tonight, not this morning. Undoing a renewal restores the old expiry date.
- Backups leave out deleted data. Bad or unknown settings are ignored instead of crashing; language is remembered; restore applies currency, look and language and shows an error if it fails.
- App lock turns itself off if the phone no longer has a screen lock, instead of locking you out.
- A borrower's UPI id and a lender's phone number now reach the pay and reminder links.

### Changed
- Renamed the app from Essential to Lifedesk (working name). Android only.

### Removed
- v0 prototype code (AsyncStorage alarms and expense log), web support and unused template files.

## [0.1.0] - 2026-12-02

### Added
- Prototype: alarms on a future date and a rupee expense log (AsyncStorage).
