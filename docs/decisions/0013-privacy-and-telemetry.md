# 0013. Privacy first: no ads, opt-in telemetry, content never leaves the phone

- Status: accepted
- Date: 2026-12-02

## Context

Trust is the pitch, and the data (bills, salaries, family health) is sensitive. India's DPDP Act requires clear consent, export and deletion.

## Decision

No ads and no data sale, ever. Crash reports, reminder telemetry and product analytics are off until the user opts in, and never include titles, notes, people, phone numbers, UPI ids or amounts. Backups are encrypted before upload. The app never sends a message on the user's behalf; shares open WhatsApp or a UPI app for the user to confirm. Export and delete-all are available in settings.

## Consequences

Less product data to learn from, so the closed beta relies on conversations. Every new network call needs an ADR.
