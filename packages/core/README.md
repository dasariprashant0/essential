# @munshi/core

Pure TypeScript domain logic. No React, React Native or Expo imports (enforced by lint). Deterministic: pass `now` (Unix ms) and `tz`.

| Module          | What                                                                |
| --------------- | ------------------------------------------------------------------- |
| `id.ts`         | UUIDv7 `newId()`                                                    |
| `hlc.ts`        | Hybrid logical clock (`tick`, `receive`, `createClock`)             |
| `money.ts`      | Paise: `parse`, `format` (Indian grouping), arithmetic, `allocate`  |
| `upi.ts`        | `upi://pay` links                                                   |
| `local-date.ts` | Calendar arithmetic on `YYYY-MM-DD`                                 |
| `zone.ts`       | Wall clock ↔ UTC instant (ADR 0016)                                 |
| `rrule.ts`      | RFC 5545 subset (ADR 0016)                                          |
| `schedule.ts`   | Schedules, `occurrences`, `nextOccurrence`                          |
| `alerts.ts`     | `planAlerts`, `nextNag`, alert keys, request codes                  |
| `template.ts`   | Template types                                                      |
| `item.ts`       | `itemFromTemplate`, placeholder filling                             |
| `planner.ts`    | `diffAlarms`, `AlarmsPort` (what `@munshi/alarms` implements), fake |
