# 0003. Local-first with SQLite and Drizzle

- Status: accepted
- Date: 2026-12-02

## Context

Reminders must fire with no network, and users distrust apps that send their money data to a server. The app's data is small (hundreds to low thousands of rows per user) but relational: items, log entries, alerts, people.

## Decision

The SQLite database on the phone (`expo-sqlite`) is the source of truth, accessed through Drizzle ORM with `drizzle-kit` migrations bundled in the app. All scheduling happens on the device. A server, from v1.1, only syncs and relays.

## Consequences

The app works fully offline and costs nothing to run for single users. We own migrations and backups ourselves. AsyncStorage (used by the v0 scaffold) is dropped.
