# 0017. Built for households anywhere, India first

- Status: accepted
- Date: 2026-12-04

## Context

The spec, README and ADRs 0005 and 0008 describe Lifedesk as an app for Indian households. The maintainer wants it to work for people in any country. The engine already fits: dates, due amounts and routines are not Indian ideas. What is India-specific today is narrower: money is INR in paise with Indian grouping, UPI links, the default zone fast path, Hindi as the only second language, and some templates (PUC, advance tax, udhaar).

## Decision

Lifedesk is a life-admin app for households anywhere. India stays the first market, so India-specific features stay, but they become one region's defaults rather than assumptions in the engine.

- **Money.** Amounts stay integer minor units (paise for INR, cents for USD). Each space gets an ISO 4217 currency, default from the device locale. `core.money` formats with `Intl.NumberFormat` for the space's currency and the user's locale; Indian grouping stays for `en-IN` and `hi`. This supersedes the "INR only" line of ADR 0005; columns keep the `_paise` suffix until a migration renames them.
- **Payments.** UPI and the WhatsApp nudge stay, shown only when the space's currency is INR. Other regions get a plain share message.
- **Languages.** English plus Hindi stays the v1 set. More languages are translation work (ADR 0008 already plans for it).
- **Templates.** Packs carry a region tag. Universal packs (documents, subscriptions, bills, money lent, alarms) show everywhere; India packs (PUC, advance tax, home help salary, milk account) show by default for India and are opt-in elsewhere.
- **Dates and zones.** Already IANA-zone based. The `+05:30` fast path stays an optimisation, not an assumption.

## Consequences

The first preview build stays INR and en/hi; nothing in it is wrong for India. Multi-currency, region-tagged packs and the non-INR share path are new roadmap work before beta. Copy that says "Indian" in the README and spec changes now. The name question (open question 7) now also asks whether the name works outside India.

Update 4 Dec 2026: the first cut stores the currency as a device setting (`setting.currency`), not on the space, because v1 has one space per phone. It moves to `spaces` with sync in v1.1. Formatting is hand-rolled in `core.money.format` rather than `Intl`, so output is identical on every Android version.
