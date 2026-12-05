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

### Fixed
- A borrower's UPI id and a lender's phone number now reach the pay and reminder links.

### Changed
- Renamed the app from Essential to Lifedesk (working name). Android only.

### Removed
- v0 prototype code (AsyncStorage alarms and expense log), web support and unused template files.

## [0.1.0] - 2026-12-02

### Added
- Prototype: alarms on a future date and a rupee expense log (AsyncStorage).
