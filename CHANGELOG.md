# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [semver](https://semver.org/).

## [Unreleased]

### Added
- Project docs: product spec, screen inventory, architecture, data model, templates, alarm reliability, design system, conventions, config, roadmap, release checklist, ADRs and open questions.
- `app.config.ts` with development, preview and production variants; `eas.json`; `.env.example`; `.nvmrc`; `.editorconfig`.
- Vendored Monoline React Native tokens.
- M0 foundation: npm workspaces (`apps/mobile`, `packages/{core,templates,db,alarms,ui}`), Prettier, layering lint rules, Vitest, i18n (English and Hindi) with a parity check, `@munshi/ui` theme provider and `Text`, DM Mono, Space Mono and Noto Sans Devanagari embedded at build time, four-tab shell (Today, Things, Money, You). CI runs `npm run check`.
- Bahi-khata app icon, adaptive and monochrome layers, splash mark, notification glyph, Play icon and feature graphic.

### Changed
- Renamed the app from Essential to Munshi (working name). Android only.

### Removed
- v0 prototype code (AsyncStorage alarms and expense log), web support and unused template files.

## [0.1.0] - 2026-12-02

### Added
- Prototype: alarms on a future date and a rupee expense log (AsyncStorage).
