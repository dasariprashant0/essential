# 0004. Sync-ready rows from day one

- Status: accepted
- Date: 2026-12-02

## Context

Family sharing in v1.1 needs multi-device sync. Retrofitting ids, ownership and conflict metadata onto a live database means a risky migration on users' phones.

## Decision

Every synced row has a UUIDv7 `id`, `space_id`, `owner_id`, `created_at`, a hybrid-logical-clock `updated_at` and a `deleted_at` tombstone. Every write also appends to a local `change_log`. v1 has one space per install.

## Consequences

Slightly more ceremony per write, handled in `packages/db`. v1.1 sync needs no schema change. Hard deletes are not allowed for synced tables.
