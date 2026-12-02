# 0009. Monorepo with npm workspaces

- Status: accepted (layout confirmed by the maintainer 2 Dec 2026)
- Date: 2026-12-02

## Context

Core logic (schedules, alert planning, money) must be tested without React Native and reused by the v1.1 server. The riskiest code (alarms) should sit behind a small API.

## Decision

npm workspaces: `apps/mobile` (Expo app), `packages/core`, `packages/templates`, `packages/db`, `packages/alarms`, `packages/ui`, and later `apps/server`. The move from the current single-app layout happens in M0, before feature work.

## Consequences

Clear boundaries enforced by lint rules. Slightly more config (workspaces, tsconfig references, EAS build from `apps/mobile`). Check `expo-doctor` after the move.
