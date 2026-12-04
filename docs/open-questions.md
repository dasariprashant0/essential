# Open questions

Decisions that aren't made yet. Each has a recommendation; the maintainer decides. When one is settled, move it into an ADR or the relevant doc and list it under "Decided" below.

## Needed before M1

1. **Temporal on Hermes.** Spiked in M1: [ADR 0016](decisions/0016-dates-without-temporal.md) settles it: no polyfill (own date maths, `Intl` for zones, an rrule subset). Accepted 2 Dec 2026; still to measure on a Redmi in M2.

## Found in M1

- **Items added close to their date get no early alerts.** A passport expiring in 20 days with alerts at -270, -180 and -30 days books nothing, because every rule is already in the past. _Recommendation: when every early alert is already past at creation, book one catch-up Notify within the hour and say so on the form._

## Needed before the screens are built (M3, M4)

2. **"Booked ahead" copy on Health.** Design shows 212 alarms to Nov 2027; the rolling window books about 35 days. _Recommendation: "Next 30 days: N booked. Later ones book themselves."_
3. **Mono vs sans type, square vs soft corners** for a mass audience. _Recommendation: build with tokens so it's one switch; decide after the M5 usability test._
4. **Devanagari font.** Noto Sans Devanagari, Mukta or Hind. _Recommendation: try Noto Sans Devanagari first for coverage; check how it sits next to DM Mono._
5. **How much of `expo-notifications` survives M2.** Keep it for permission prompts and channels, or move everything into the native module. _Recommendation: decide after the M2 spike._
6. **Speech recognition library** for ADR 0015. `expo-speech-recognition` is the candidate; confirm SDK 58 support and offline `hi-IN` before M3b.

## Needed before beta (M5)

7. **Name.** Munshi is "for now", and now has to work outside India too (ADR 0017). Not yet checked: Play Store, trademark. Other shortlisted: Chaukas, Gharwise, Lifedesk. The package id stays `com.prashantdasari.munshi` whatever the display name becomes.
8. **Repo rename** from `essential` to the final name. Cheap; GitHub redirects old URLs.
9. **Hindi copy owner.** Who writes and reviews Hindi strings before launch.
10. **Beta testers.** 20 to 50 people, at least 12 who'll stay opted in for 14 days.

## v1.1

11. **Sign-in method.** Google sign-in is free and already needed for Drive backup; phone OTP costs money per SMS. _Recommendation: Google sign-in._
12. **Escalation delivery** when a family member doesn't acknowledge: push via FCM to the backup person, or a WhatsApp prompt only. _Recommendation: FCM push; it's free._

## Decided 2 Dec 2026

- Package id `com.prashantdasari.munshi` (ADR 0011).
- Layout: `apps/mobile` + `packages/*` (ADR 0009).
- Backup encryption: the user chooses Standard or Private (ADR 0014).
- Quick add: English, Hindi and Hinglish, typed or spoken, in v1 (ADR 0015).
- Dates and recurrence without a Temporal polyfill (ADR 0016).
- Privacy policy and beta landing page at `munshi.prashantdasari.com` (the maintainer's live domain is prashantdasari.com), on Cloudflare Pages.
- Dependabot PRs #1 and #2 merged. Claude permissions list added to `.claude/settings.json`.
