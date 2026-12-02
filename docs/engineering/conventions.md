# Engineering conventions

## Stack

| Concern         | Choice                                                                                          | Notes                                          |
| --------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| App             | Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict                                   | Check versioned Expo docs, not memory          |
| Routing         | Expo Router, typed routes                                                                       | Routes in `apps/mobile/app/`                   |
| Database        | `expo-sqlite` + Drizzle ORM + `drizzle-kit`                                                     | ADR 0003                                       |
| State           | Database is the state. Live queries (`useLiveQuery`) for screens; React state for forms only    | No Redux/Zustand unless a real need shows up   |
| Forms           | Controlled inputs driven by the template definition; zod for validation                         | Same zod schemas as templates                  |
| Recurrence      | RFC 5545 subset in `packages/core/src/rrule.ts` (ADR 0016)                                      |                                                |
| Time zones      | `packages/core/src/zone.ts`: IST fast path, `Intl` otherwise; no Temporal polyfill (ADR 0016)   | Never `new Date(localString)`                  |
| IDs             | UUIDv7, `core.newId()` (randomness from `crypto.getRandomValues`; pass `expo-crypto` on device) |                                                |
| i18n            | `i18next` + `react-i18next` + `expo-localization`                                               | ADR 0008                                       |
| Unit tests      | Vitest for `packages/core`, `packages/templates`, `packages/db`                                 | Fast, ESM, no RN needed                        |
| Component tests | `jest-expo` + React Native Testing Library, only where logic lives in a component               | Most logic should not                          |
| E2E             | Maestro flows for onboarding, add, Mark paid, check-in (M3)                                     | Runs against a preview build                   |
| Lint            | `eslint-config-expo` flat config                                                                | Add `no-restricted-imports` for layering in M0 |
| Format          | Prettier defaults with `singleQuote`, `printWidth: 110` (matches the existing code)             | Add in M0 with a one-time format commit        |

Libraries in this table that aren't installed yet are installed in the milestone that first needs them, with `npx expo install` for anything React Native.

## Layout and naming

- Files: `kebab-case.ts` for modules, `PascalCase.tsx` for components, routes follow Expo Router (`[id].tsx`, `_layout.tsx`).
- One component per file. Hooks are `useThing.ts` next to where they're used, or in `apps/mobile/hooks/` when shared.
- Exports: named, not default, except route files (Expo Router needs default).
- Path alias `@/` resolves to the app root.
- Domain words match the [glossary](../product/spec.md#glossary): item, template, occurrence, alert, booking, log entry, space, person. Don't invent synonyms (no "task", "reminder object", "event" for an item).

## Money

- Type `Paise = number` (branded in `core`), always an integer.
- Input: `core.money.parse('1,500.50')` → `150050`. Output: `core.money.format(150050, 'en-IN')` → `₹1,500.50`; whole rupees show without decimals (`₹7,500`).
- Indian grouping (`12,34,567`) via `Intl.NumberFormat('en-IN')`. Hindi locale uses the same digits by default.
- UPI links: `upi://pay?pa=<vpa>&pn=<name>&am=<rupees with 2 decimals>&cu=INR&tn=<note>`, built only in `core.upi`.

## Dates

- `core` takes `now` (Unix ms) and `tz` (IANA name) as parameters (ADR 0016).
- Display formats come from i18n, never hard-coded: "Sat 12 Dec", "Sun 14 Mar 2027", 24-hour time by default with a setting for 12-hour.
- Week starts Monday.

## i18n

- Resources in `apps/mobile/i18n/{en,hi}/*.json`, namespaced by area (`today`, `money`, `onboarding`, `common`).
- Keys are dotted and describe meaning, not position: `money.markPaid.cta`, not `button3`.
- Interpolation for anything variable, plurals with i18next plural rules: `"remindersReady_one": "{{count}} reminder ready"`.
- A CI check (M1) fails if a key exists in `en` but not `hi`.
- Hindi copy is written, not machine-translated, before public launch. During development, a `hi` value may be the English text prefixed with `[hi] ` so gaps are visible.
- Templates carry their own `en`/`hi` strings (see [templates.md](../architecture/templates.md)).

## Errors

- `core` returns typed results for expected failures (invalid date, past time) and throws only for bugs.
- Screens show errors in plain words with a next step. Never show a stack trace or an error code alone.
- Any failure to book an alarm is surfaced on Health and Today. Silent failure is the one unacceptable bug class.

## Testing

- `core` aims for full branch coverage on schedules, alert planning and money. These are where bugs cost users.
- Planner tests use a fake alarms module and a fixed clock, and cover: idempotency, rolling window, nag chaining, time zone change, DST-free IST and a DST zone, item edit and delete.
- Every bug fix in `core` adds a failing test first.
- Real-device alarm tests follow the matrix in [alarms.md](../architecture/alarms.md#test-matrix).

## Git and PRs

- `main` is protected: PRs only, CI must pass.
- Branch names: `feat/…`, `fix/…`, `docs/…`, `chore/…`.
- Commits: imperative, short subject (`Add PUC template`), body explains why when it isn't obvious. Conventional Commit prefixes are optional.
- One concern per PR. Fill in the PR template, including the phone used for anything that touches alarms.
- Dependabot opens monthly PRs for GitHub Actions only. Expo and React Native packages are upgraded together with `npx expo install --fix` during an SDK upgrade, never one by one.

## Docs

- A change to behaviour, schema, a template contract or a decision updates the matching doc in the same PR.
- New architectural decisions get an ADR in `docs/decisions/` (copy `0000-template.md`).
