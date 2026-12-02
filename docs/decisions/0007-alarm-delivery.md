# 0007. Alarm delivery through a local native module

- Status: accepted (details settled after the M2 spike)
- Date: 2026-12-02

## Context

`expo-notifications` with `delivery: 'alarmClock'` fires exactly, but a notification can't take the screen reliably, plays the sound once and doesn't use the alarm audio stream. Ring must behave like a real alarm. OEM battery managers kill apps that rely on looser scheduling.

## Decision

A local Expo module, `packages/alarms` (Kotlin), owns booking: `setAlarmClock()` with a full-screen intent for Ring, exact one-shot alarms for Notify and Nag, receivers for boot, locked boot, package replaced and time changes, and a device-protected store of booked alarms. A JS planner diffs desired alerts against booked ones by stable key. Screens never call alarm APIs directly.

## Consequences

Native code to write and maintain, and alarm fixes ship as store builds, not OTA. In exchange we control reliability end to end. See `docs/architecture/alarms.md`.
