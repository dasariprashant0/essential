# 0010. ₹0 running cost; Cloudflare for v1.1 sync

- Status: accepted
- Date: 2026-12-02

## Context

The maintainer will accept accounts and a server for family sharing only if it costs nothing to run until the app is large. The only accepted spend is the Google Play one-time $25 registration.

## Decision

v1.1 sync runs on Cloudflare Workers, D1 and a Durable Object per space, on the free tier. Builds and updates use EAS free (15 Android builds a month, 1,000 MAU for updates; self-host updates on R2 past that). Push via FCM. Sentry and PostHog free tiers, opt-in. Website and privacy policy on Cloudflare Pages.

## Consequences

Data model and sync are designed to batch and stay small. Paid services need an ADR. Quotas must be re-checked before launch (several were from memory when this was written).
