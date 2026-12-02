# 0012. Monoline tokens, vendored; primitives rebuilt for React Native

- Status: accepted
- Date: 2026-12-02

## Context

Monoline is the maintainer's web UI kit. Its React components target the DOM, but its token build already emits `native.json` for React Native. `@monoline/tokens` is not published to npm.

## Decision

Vendor `native.json` into `vendor/monoline/` (moved to `packages/ui/vendor/monoline/` in M0) with the source commit recorded, and build about 14 primitives in `packages/ui` from it. Move the primitives into the monoline repo once they settle.

## Consequences

Token updates are a manual copy. Screens use tokens through `packages/ui`, never hex values. Look and feel matches the maintainer's other work.
