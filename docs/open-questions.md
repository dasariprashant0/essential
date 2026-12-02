# Open questions

Decisions that aren't made yet. Each has a recommendation; the maintainer decides. When one is settled, move it into an ADR or the relevant doc and delete it here.

## Needed before M0 or M1

1. **Production package id.** Proposed `com.dasariprashant.munshi` (ADR 0011). Permanent at first Play upload, free to change until then. Alternative: a name-neutral id in case "Munshi" changes. *Recommendation: keep the proposal; revisit at M5 with the final name.*
2. **Repo layout move (M0).** Move the app to `apps/mobile` now, or keep the Expo app at the root with `packages/*` beside it. *Recommendation: `apps/mobile`; it keeps the v1.1 server's dependencies out of the app.*
3. **Temporal on Hermes.** `core` plans to use the Temporal polyfill. It adds bundle size and may be slow on cheap phones. Alternative: `date-fns-tz` or a small hand-rolled IST-first zone layer. *Recommendation: spike in M1, measure occurrence expansion for 200 items on a Redmi.*

## Needed before the screens are built (M3, M4)

4. **Quick add language and voice.** Design shows Hindi + English and a mic; plan says English only in v1. *Recommendation: English text only in v1, hide the mic.*
5. **"Booked ahead" copy on Health.** Design shows 212 alarms to Nov 2027; the rolling window books about 35 days. *Recommendation: "Next 30 days: N booked. Later ones book themselves."*
6. **Backup encryption.** User-held recovery key (strong, but a lost key loses the backup) vs encryption with a key stored in the Drive app folder (recoverable, weaker against someone with Drive access). *Recommendation: key derived from a user passphrase, with a clear warning, plus a printable recovery code. Decide before M4.*
7. **Mono vs sans type, square vs soft corners** for a mass audience. *Recommendation: build with tokens so it's one switch; decide after the M5 usability test.*
8. **Devanagari font.** Noto Sans Devanagari, Mukta or Hind. *Recommendation: try Noto Sans Devanagari first for coverage; check how it sits next to DM Mono.*
9. **How much of `expo-notifications` survives M2.** Keep it for permission prompts and channels, or move everything into the native module. *Recommendation: decide after the M2 spike.*

## Needed before beta (M5)

10. **Name.** Munshi is "for now". Not yet checked: Play Store, domain, trademark. Other shortlisted: Chaukas, Gharwise, Lifedesk.
11. **Domain.** Needed for the privacy policy, invite links (v1.1, App Links verification) and support email. `pages.dev` works for the beta at ₹0.
12. **Repo rename** from `essential` to the final name. Cheap; GitHub redirects old URLs.
13. **Hindi copy owner.** Who writes and reviews Hindi strings before launch.
14. **Beta testers.** 20 to 50 people, at least 12 who'll stay opted in for 14 days.

## v1.1

15. **Sign-in method.** Google sign-in is free and already needed for Drive backup; phone OTP costs money per SMS. *Recommendation: Google sign-in.*
16. **Escalation delivery** when a family member doesn't acknowledge: push via FCM to the backup person, or WhatsApp deep link prompt only. *Recommendation: FCM push; it's free.*

## Housekeeping

17. **Dependabot PRs #1 and #2** (actions/checkout, actions/setup-node major bumps) are open. *Recommendation: merge both once CI on them is green.*
18. **Claude permissions file.** The approved allow/deny list is ready but isn't in `.claude/settings.json` yet; copy it in from the project files.
