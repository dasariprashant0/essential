# @munshi/db

Drizzle schema, migrations, synced writes and the planner. The only place SQL lives. Schema: `docs/architecture/data-model.md`.

- `schema.ts`: tables. After changing it, run `npm run generate -w @munshi/db` and commit `drizzle/` and `src/migrations.generated.ts`.
- `write.ts`: `insertRow`, `updateRow`, `softDelete`. Each stamps an HLC and appends to `change_log` in one transaction.
- `items.ts`: item and log entry helpers.
- `planner.ts`: `runPlanner` (idempotent diff against `AlarmsPort.list()`), `handleFired` (nag chaining), `answerOccurrence`.

Works with any synchronous Drizzle SQLite driver: expo-sqlite on the phone, better-sqlite3 in tests. The app wiring (`expo-sqlite`, running the planner on open) lands with the screens.
