# 0002. Android only until v1.1 is stable

- Status: accepted
- Date: 2026-12-02

## Context

The maintainer's daily phones are iQOO, Redmi and Vivo. India is mostly Android, and those OEMs run the most aggressive battery managers (Funtouch/OriginOS, HyperOS), which is exactly where reminder reliability is hardest to get right. iOS alarms need a separate native path (AlarmKit on iOS 26+) and a paid Apple developer account.

## Decision

Build and test for Android only. `app.config.ts` sets `platforms: ['android']`. No iOS or web code paths. `packages/core` stays platform-free so iOS and web can be added later without rewriting logic.

## Consequences

Half the native work. iOS users can't use the app until v2. Web scaffold files from the Expo template are dead code until removed in M0.
