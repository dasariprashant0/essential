# 0016. Dates and recurrence without a Temporal polyfill

- Status: proposed (recommended by the M1 spike; the maintainer confirms)
- Date: 2026-12-02

## Context

`docs/engineering/conventions.md` planned `@js-temporal/polyfill` for time zones and `rrule` for recurrence in `packages/core`, with open question 1 asking whether Temporal on Hermes is too heavy or slow for cheap phones.

What `core` needs from dates is small: calendar arithmetic on local dates, the weekday of a date, and converting a wall-clock time in an IANA zone to a UTC instant and back. Almost every user is in `Asia/Kolkata`, which has had a fixed +05:30 offset since 1945.

Measured in the M1 spike (2 Dec 2026, Node 22 on the CI container; not yet on a phone):

| Option                       | Minified | Gzipped |
| ---------------------------- | -------- | ------- |
| `@js-temporal/polyfill`      | 162 KB   | 47 KB   |
| `temporal-polyfill`          | 56 KB    | 19 KB   |
| `rrule`                      | 46 KB    | 14 KB   |
| All of `@munshi/core` (ours) | 19 KB    | 8 KB    |

`rrule` also works on JavaScript `Date` objects in the device zone, which is the bug class we most want to avoid. Hermes has `Intl.DateTimeFormat` with time zones on Android, but no Temporal.

## Decision

`packages/core` uses no date library:

- Local dates (`YYYY-MM-DD`) and times (`HH:mm`) are strings; arithmetic runs on epoch day numbers (`local-date.ts`).
- Zone conversion is `zone.ts`: a fixed-offset fast path for IST and UTC, `Intl.DateTimeFormat` for every other zone, and Temporal's "compatible" rule for DST gaps and overlaps.
- Recurrence is a tested subset of RFC 5545 in `rrule.ts`: `FREQ` daily to yearly, `INTERVAL`, `COUNT`, `UNTIL`, `BYDAY` (with ordinals in monthly rules), `BYMONTHDAY` (negative from the end), `BYMONTH`, `BYSETPOS`, Monday week start. Anything else is rejected with `rrule_unsupported`, so a template can't silently mean something we don't compute.
- One deliberate deviation from RFC 5545: when the day comes from the start date (no `BYMONTHDAY` or `BYDAY`), a day the month lacks clamps to its last day instead of being skipped. A bill due on the 31st reminds on 28 Feb; a 29 Feb birthday is on 28 Feb in other years.
- `core` takes `now` as Unix milliseconds and `tz` as an IANA name.

## Consequences

- No polyfill to ship or measure; `core` stays deterministic in tests.
- Planning 200 items over 35 days takes about 7 ms in IST and 63 ms for an `Intl` zone on Node. Hermes on a budget phone will be slower; measure on the Redmi during M2 and cache offsets per day if a non-IST zone is too slow.
- We own the recurrence code. New rule parts need a test-first change in `rrule.ts`, and template validation rejects anything unsupported.
- If Hermes ships Temporal natively, revisit: swapping `zone.ts` internals doesn't change `core`'s API.
