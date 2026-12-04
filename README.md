# Lifedesk

[![CI](https://github.com/dasariprashant0/lifedesk/actions/workflows/ci.yml/badge.svg)](https://github.com/dasariprashant0/lifedesk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

An open-source life-admin app for households anywhere, India first, built with Expo for Android. One place for everything with a date, a due amount or a daily routine: passport and insurance renewals, credit card bills and EMIs, the maid's attendance and salary, the milk account, money lent to a friend, the car's PUC, and alarms on any date months ahead. Reminders are built to survive aggressive battery savers. Everything stays on your phone; there are no ads and no sign-up.

> **Status: pre-build.** The product, architecture and screens are planned and documented in [`docs/`](docs/README.md). The repo has the foundation (workspaces, theme, English and Hindi) and an empty four-tab shell; features start in M1. "Lifedesk" is a working name.

## What it will do (v1)

- **Four alert levels** per reminder: Quiet, Notify, Nag (repeats until done) and Ring (full-screen alarm through silent mode).
- **57 templates**, universal plus India-specific packs: bills and dues, documents and renewals, vehicle, home and warranties, home help and daily deliveries, money lent, health (medicines, doctor visits, vaccinations), tax calendar.
- **Money tied to obligations**: what's due, what's paid, who owes whom this month. Mark paid, month-end salary, WhatsApp nudges with a UPI link.
- **Reliability you can see**: a health screen, OEM-specific battery steps, a test alarm, and automatic re-booking after reboot and updates.
- **English and Hindi**, encrypted Google Drive backup, app lock.

Family sharing comes in v1.1. Read the full [product spec](docs/product/spec.md).

## Getting started

You need Node.js 22 (see `.nvmrc`) and an Android phone or emulator. Alarms need native code, so the app runs in a development build, not Expo Go.

```bash
git clone https://github.com/dasariprashant0/lifedesk.git
cd essential
npm ci
npm run check                   # format, typecheck, lint, i18n parity, tests
cd apps/mobile
npx expo run:android            # builds and installs a development build (needs Android Studio)
```

Without Android Studio, build in the cloud from `apps/mobile`: `npx eas-cli@latest build --profile development --platform android`, install the APK, then `npm start`.

Before you rely on any alarm, set one two minutes ahead, lock the phone and check that it fires. Some manufacturers' battery savers (HyperOS, Funtouch/OriginOS, ColorOS) delay or kill reminders; the app will guide you through their settings.

## Docs

|                                               |                                            |
| --------------------------------------------- | ------------------------------------------ |
| [Product spec](docs/product/spec.md)          | What and why                               |
| [Screens](docs/product/screens.md)            | All 28 designed screens                    |
| [Architecture](docs/architecture/overview.md) | Local-first, packages, scheduling pipeline |
| [Data model](docs/architecture/data-model.md) | Tables and rules                           |
| [Alarms](docs/architecture/alarms.md)         | Reliability spec and test matrix           |
| [Roadmap](docs/roadmap.md)                    | Milestones                                 |
| [Decisions](docs/decisions/README.md)         | ADRs                                       |

Coding agents: start with [AGENTS.md](AGENTS.md).

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first and follow the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
