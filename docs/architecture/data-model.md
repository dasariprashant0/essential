# Data model

Status: implemented in M1 (`packages/db`). Column names are final once the first build reaches beta testers; before that, change freely and update this doc.

## Rules that apply to every synced table

| Column       | Type       | Rule                                                                                                                   |
| ------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| `id`         | text       | UUIDv7 generated on the device (`core.newId()`). Time-ordered, so inserts stay index-friendly and ids sort by creation |
| `space_id`   | text       | The space the row belongs to. v1 has one space per install, "Only me", created at first run                            |
| `owner_id`   | text       | The local user id (a UUIDv7 created at first run). Becomes the account id on sign-in in v1.1                           |
| `created_at` | text       | UTC ISO 8601 with milliseconds                                                                                         |
| `updated_at` | text       | Hybrid logical clock string, see below. Set on every write                                                             |
| `deleted_at` | text, null | Tombstone. Queries filter `deleted_at IS NULL`. Rows are never hard-deleted except by "delete all my data"             |

Device-local tables (`alerts`, `fire_log`, `change_log`, `device_kv`) never sync and skip `space_id`/`owner_id`.

### Hybrid logical clock

Format: `<physical ms, 13 digits zero-padded>-<counter, 4 hex>-<node id, 8 hex>`, e.g. `1796208000000-0000-3fa9c2e1`. Plain string comparison orders them. `core.hlc.tick(last, now)` and `core.hlc.receive(local, remote, now)` implement it. Node id is random per install.

Why: v1.1 sync merges last-writer-wins per field; wall clocks on phones drift and get changed by users. An HLC keeps ordering sane without a server clock.

### Money

Integer paise in columns ending `_paise`. `core.money` does all arithmetic and formatting (`formatINR(paise, locale)`), and parses user input ("1,500.50" → 150050) with no float round-trip. Never divide paise except in formatting.

### Dates and times

- Instants (when something happened or will fire): UTC ISO strings, e.g. `2027-03-14T02:00:00.000Z`.
- Wall-clock schedules (what the user meant): local date `YYYY-MM-DD`, local time `HH:mm`, IANA zone `Asia/Kolkata`. Fire instants are derived from these, so a time zone change re-plans correctly.
- Occurrence identity is the item id plus the local date of the occurrence.

## Tables

### `spaces`

| Column  | Type       | Notes                               |
| ------- | ---------- | ----------------------------------- |
| `name`  | text       | "Only me", "Home", "Parents, Vizag" |
| `kind`  | text       | `personal` or `shared` (v1.1)       |
| `color` | text, null | Token name, not a hex               |

### `people`

Counterparties and household members who are not app users: the maid, the milkman, Rahul who owes money, Amma.

| Column     | Type       | Notes                                              |
| ---------- | ---------- | -------------------------------------------------- |
| `name`     | text       |                                                    |
| `relation` | text, null | `home_help`, `vendor`, `friend`, `family`, `other` |
| `phone`    | text, null | E.164. Used to open WhatsApp                       |
| `upi_id`   | text, null | Their VPA, for paying them                         |
| `user_id`  | text, null | v1.1: set when the person is also an app user      |

### `items`

| Column               | Type          | Notes                                                                                            |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------ |
| `template_id`        | text          | e.g. `vehicle.puc`. Stable forever                                                               |
| `template_version`   | integer       | The template version the item was created with                                                   |
| `title`              | text          | User-visible title                                                                               |
| `fields`             | text (JSON)   | Values for the template's fields, keyed by field key                                             |
| `schedule`           | text (JSON)   | See Schedule below                                                                               |
| `alert_rules`        | text (JSON)   | See Alert rules below                                                                            |
| `money_direction`    | text, null    | `pay`, `receive`                                                                                 |
| `amount_paise`       | integer, null | Current expected amount                                                                          |
| `person_id`          | text, null    | Counterparty (`people.id`)                                                                       |
| `assignee_id`        | text, null    | v1.1: who gets the alert                                                                         |
| `backup_assignee_id` | text, null    | v1.1: escalation target                                                                          |
| `status`             | text          | `active`, `paused`, `completed`, `archived`                                                      |
| `next_due_on`        | text, null    | Denormalised next occurrence local date, for sorting Today and Things. Recomputed by the planner |
| `notes`              | text, null    |                                                                                                  |

### `log_entries`

One table for every dated record: payments, attendance, deliveries, medicine taken, odometer readings, renewals, quick expenses.

| Column          | Type          | Notes                                                                                                                                           |
| --------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `item_id`       | text, null    | Null only for a standalone quick expense                                                                                                        |
| `occurrence_on` | text, null    | The occurrence this answers, local date. Lets Mark paid close the right month                                                                   |
| `occurred_at`   | text          | When it happened, UTC                                                                                                                           |
| `kind`          | text          | `done`, `paid`, `received`, `came`, `half_day`, `leave`, `holiday`, `advance`, `delivered`, `skipped`, `taken`, `reading`, `renewed`, `expense` |
| `amount_paise`  | integer, null | Signed by direction: positive = you paid out, negative = you received                                                                           |
| `quantity`      | real, null    | Litres of milk, odometer km, half day = 0.5                                                                                                     |
| `category`      | text, null    | For expenses: `food`, `transport`, `rent`, `shopping`, `bills`, `health`, `other`                                                               |
| `method`        | text, null    | `upi`, `card`, `cash`, `bank`                                                                                                                   |
| `note`          | text, null    |                                                                                                                                                 |

### `budgets` and `budget_parts`

The salary plan (ADR 0018). `budgets`: `income_paise`, `pay_day` (1 to 31); one live row per space. `budget_parts`: `budget_id`, `name`, `share` (`amount` or `percent`), `amount_paise` or `percent_bp` (basis points, 2000 = 20%), `role` (`needs`, `wants`, `savings`, `other`), `target_paise` and `target_on` (savings goals), `sort_order`. `log_entries.part_id` links a quick expense to its part.

### `alerts` (device-local)

What the planner decided and what the OS was told.

| Column                                     | Type         | Notes                                                                                                                                                                                              |
| ------------------------------------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                                      | text, unique | Stable key `itemId:occurrenceOn:ruleIndex[:nagN]`                                                                                                                                                  |
| `item_id`                                  | text         |                                                                                                                                                                                                    |
| `occurrence_on`                            | text         |                                                                                                                                                                                                    |
| `fire_at`                                  | text         | UTC                                                                                                                                                                                                |
| `level`                                    | text         | `notify`, `nag`, `ring` (Quiet is never booked)                                                                                                                                                    |
| `os_request_code`                          | integer      | The PendingIntent request code, derived from the key with a stable 31-bit hash (FNV-1a), collision-checked against what the OS holds. Not unique in this table: cancelled rows keep their old code |
| `state`                                    | text         | `planned`, `booked`, `fired`, `acknowledged`, `missed`, `cancelled`                                                                                                                                |
| `booked_at`, `fired_at`, `acknowledged_at` | text, null   | UTC                                                                                                                                                                                                |

### `fire_log` (device-local)

Append-only history of every alert event, kept 90 days. Feeds the health screen, the watchdog and opt-in telemetry.

| Column      | Type          | Notes                                                                                    |
| ----------- | ------------- | ---------------------------------------------------------------------------------------- |
| `alert_key` | text          |                                                                                          |
| `event`     | text          | `booked`, `fired`, `acknowledged`, `snoozed`, `missed_detected`, `rebooked`, `cancelled` |
| `at`        | text          | UTC                                                                                      |
| `late_ms`   | integer, null | For `fired`: actual minus planned                                                        |
| `reason`    | text, null    | `boot`, `update`, `time_change`, `watchdog`, `user`, `planner`                           |

### `change_log` (device-local)

| Column                 | Type        | Notes                              |
| ---------------------- | ----------- | ---------------------------------- |
| `table_name`, `row_id` | text        |                                    |
| `fields`               | text (JSON) | Changed field names and new values |
| `hlc`                  | text        |                                    |
| `space_id`             | text        |                                    |
| `sent_at`              | text, null  | v1.1                               |

### `device_kv` (device-local)

Settings and state: onboarding done, language, theme, lock timeout, last backup, last planner run, OEM profile acknowledged.

### v1.1 additions

`members (space_id, user_id, role: owner|editor|viewer)`, `invites`, `attachments (item_id, path, mime, bytes, sha256)`.

## Schedule JSON

```ts
type Schedule =
  | { kind: 'once'; on: LocalDate; at?: LocalTime; tz: string }
  | { kind: 'repeat'; rrule: string; start: LocalDate; at?: LocalTime; tz: string; until?: LocalDate }
  | { kind: 'expiry'; expiresOn: LocalDate; tz: string; renewEveryMonths?: number }
  | { kind: 'daily_service'; days: Weekday[]; tz: string; start?: LocalDate; at?: LocalTime }; // home help, milk
```

`rrule` is the RFC 5545 subset in [ADR 0016](../decisions/0016-dates-without-temporal.md) (`FREQ=MONTHLY;BYMONTHDAY=12`, `FREQ=MONTHLY;BYDAY=2SA`, `FREQ=MONTHLY;BYMONTHDAY=-1` for last day). "Last working day" needs a holiday-aware rule beyond rrule; v1 treats it as the last weekday, `FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1`. With no `BYMONTHDAY`/`BYDAY`, the day comes from `start` and clamps to short months.

An occurrence is answered by a log entry for the same item and `occurrence_on` whose kind closes it (everything except `advance`, `reading` and `expense`). The planner books nothing for answered occurrences and cancels their remaining nags.

## Alert rules JSON

```ts
type AlertRule = {
  offset: { days?: number; minutes?: number }; // negative = before the occurrence
  at?: LocalTime; // wall-clock time for day offsets, default from settings (09:00)
  level: 'quiet' | 'notify' | 'nag' | 'ring';
  nagEveryMinutes?: number; // default 30
  nagUntil?: LocalTime; // stop nagging after this time of day, default 21:00
};
```

## Indexes

- `items (space_id, status, next_due_on)` for Today and Things.
- `log_entries (item_id, occurrence_on)` and `(item_id, occurred_at)`.
- `alerts (state, fire_at)`, `alerts (item_id, occurrence_on)`, primary key `alerts (key)`.
- `change_log (sent_at, hlc)`.
- `fire_log (alert_key, at)`.

## Migrations

- Drizzle schema in `packages/db/src/schema.ts`. `npm run generate -w @munshi/db` runs `drizzle-kit generate` and bundles the SQL into `src/migrations.generated.ts`, so Metro needs no `.sql` loader. `migrate(db)` applies it with the same bookkeeping as drizzle's `useMigrations`.
- Migrations are forward-only and additive after beta: add columns nullable, backfill in code, never rename a synced column.
- Each migration ships with a test that opens a database at the previous version with fixture data and migrates it.

## The v0 scaffold

`lib/alarms.ts`, `lib/finances.ts` and `lib/storage.ts` store JSON in AsyncStorage with float rupees and non-UUID ids. Nobody outside the maintainer has installed it, so M1 replaces it without a data migration.
