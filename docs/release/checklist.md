# Release checklist

## Once, before the first Play upload

These can't be changed, or are painful to change, afterwards.

- [ ] Name confirmed: Play Store search, domain availability, Indian trademark search (classes 9 and 42). Update ADR 0011 to accepted.
- [ ] Production package id in `app.config.ts` is `com.prashantdasari.munshi` (decided; permanent from this upload).
- [ ] Google Play developer account ($25 one-time). Personal accounts created after 13 Nov 2023 must run a closed test with at least 12 testers opted in for 14 consecutive days before production access.
- [ ] Play App Signing on; EAS manages the upload key. Store the EAS credentials backup somewhere safe.
- [ ] App icon (512 px), feature graphic (1024 × 500), 4 to 8 screenshots with captions in English and Hindi, leading with Today and reliability.
- [ ] Short and full description in English and Hindi. State: no ads, data stays on your phone, reminders built to survive battery savers.
- [ ] Privacy policy and terms (English and Hindi, DPDP-style consent, export, deletion) at `lifedesk.prashantdasari.com` on Cloudflare Pages (needs a CNAME on prashantdasari.com). Support email that someone reads.
- [ ] Privacy policy covers speech recognition (on-device by default) and both backup modes.
- [ ] Data safety form: data collected only if opted in (crash logs, app interactions, device model); nothing shared; encrypted in transit; deletion available.
- [ ] Permissions declarations: `USE_EXACT_ALARM` and `USE_FULL_SCREEN_INTENT` with the justification "core function is alarms and reminders the user sets for specific dates". Re-read Play's current policy text first; it changes.
- [ ] Content rating questionnaire, target audience (18+), ads declaration (no ads).
- [ ] Account deletion URL (required once accounts exist in v1.1).

## Every release

### Before building

- [ ] `main` is green; changelog entry written in `CHANGELOG.md`.
- [ ] `version` bumped in `app.config.ts` and `package.json`.
- [ ] Hindi strings complete (CI parity check passes) and reviewed for new copy.
- [ ] Any new permission, channel or native change? Then it must be a store build, not an OTA update.
- [ ] Database migration tested from the previous released version with fixture data.

### Test

- [ ] Alarm [test matrix](../architecture/alarms.md#test-matrix) on Redmi (HyperOS) and iQOO/Vivo (Funtouch/OriginOS), stock settings. Results pasted into the release PR.
- [ ] Upgrade test: install the previous release, create items, install the new build over it, confirm every alert is still booked.
- [ ] Fresh install onboarding in English and Hindi.
- [ ] Backup on phone A, restore on phone B, test alarm rings.
- [ ] Maestro flows pass on the preview build.

### Ship

- [ ] `npx eas-cli@latest build --profile production --platform android`
- [ ] `npx eas-cli@latest submit --profile production --platform android` (lands on internal track as draft)
- [ ] Promote internal → closed → production with a staged rollout: 5%, 20%, 50%, 100%. Between steps, check crash-free rate (≥ 99.5%), ANR rate, reminder telemetry, new reviews.
- [ ] Halt the rollout if crash-free drops or any silent-miss report comes in.
- [ ] Tag the commit `v<version>` and create a GitHub release with the changelog.
- [ ] Short "What's new" in the app (one or two plain sentences, both languages).

### OTA updates (JavaScript-only fixes, from M4)

- [ ] Fingerprint unchanged (same runtime), or the update won't reach existing builds.
- [ ] `npx eas-cli@latest update --channel production --rollout-percentage 10`, watch Sentry, then widen.
- [ ] Never ship alarm logic changes that depend on new native behaviour as an OTA.
