# Config, environments and builds

## App config

`apps/mobile/app.config.ts` is the only app config (there is no `app.json`). It reads `APP_VARIANT` and sets the name, package id and URL scheme per variant so all three can be installed side by side on one phone.

| Variant       | Set by                                     | App name           | Android package                     | Scheme           | Update channel |
| ------------- | ------------------------------------------ | ------------------ | ----------------------------------- | ---------------- | -------------- |
| `development` | default locally, EAS `development` profile | Lifedesk (Dev)     | `com.prashantdasari.munshi.dev`     | `munshi-dev`     | `development`  |
| `preview`     | EAS `preview` profile                      | Lifedesk (Preview) | `com.prashantdasari.munshi.preview` | `munshi-preview` | `preview`      |
| `production`  | EAS `production` profile                   | Lifedesk           | `com.prashantdasari.munshi`         | `munshi`         | `production`   |

The production package id `com.prashantdasari.munshi` is decided ([ADR 0011](../decisions/0011-name-and-package-id.md)) and becomes permanent at the first Play upload.

Read the variant at runtime with `Constants.expoConfig?.extra?.variant`. Use it to switch off Sentry and analytics in development and to show a "Preview" badge in You.

## Environment variables

Copy `apps/mobile/.env.example` to `apps/mobile/.env.local`. Both `.env` and `.env.local` are git-ignored.

| Variable                  | Where it lives                                           | In the bundle?        | Purpose                                     |
| ------------------------- | -------------------------------------------------------- | --------------------- | ------------------------------------------- |
| `APP_VARIANT`             | `eas.json` per profile; `.env.local` to override locally | No (config time)      | Picks the variant                           |
| `EXPO_OWNER`              | `.env.local`, EAS env                                    | No                    | Expo account that owns the project          |
| `EAS_PROJECT_ID`          | `.env.local`, EAS env                                    | Yes (`extra.eas`)     | Links builds and updates to the EAS project |
| `EXPO_PUBLIC_SENTRY_DSN`  | EAS env (`preview`, `production`)                        | Yes, public by design | Crash reporting (M4)                        |
| `EXPO_PUBLIC_POSTHOG_KEY` | EAS env                                                  | Yes, public by design | Opt-in analytics (M4)                       |
| `SENTRY_AUTH_TOKEN`       | EAS secret, never in a file                              | No                    | Source map upload at build time             |

Rules:

- Anything prefixed `EXPO_PUBLIC_` is compiled into the JavaScript bundle and is readable by anyone with the APK. Only put public identifiers there.
- Real secrets go in EAS environment variables with "secret" visibility, or GitHub Actions secrets for CI.
- Code reads env through one module (`apps/mobile/config.ts`) that validates with zod and exports typed values. No `process.env` elsewhere.

## EAS

`apps/mobile/eas.json` has three profiles (run `eas` commands from `apps/mobile`): `development` (dev client APK, internal distribution), `preview` (release APK for testers), `production` (AAB, auto-incremented `versionCode`, submits to the Play internal track as a draft).

First-time setup (maintainer, once):

```bash
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest init            # creates the project, prints the project id
# put the id in EAS_PROJECT_ID (or let init write it into app config)
npx eas-cli@latest build --profile development --platform android
```

Done 2 Dec 2026: EAS project `@dasariprashant0/munshi` (id `171414c8-6002-4265-8703-f027f9e4f0b0`). `EAS_PROJECT_ID` and `EXPO_OWNER` are set as EAS environment variables for all three environments and in the maintainer's `apps/mobile/.env.local`. The project id and owner are now also defaults in `apps/mobile/app.config.ts`, so builds work without `.env.local`.

Free plan limits: 15 Android builds a month. `eas build --local` costs nothing if you have the Android SDK.

## Versioning

| Thing                        | Rule                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `version` in `app.config.ts` | User-visible semver. Bump minor for a feature release, patch for fixes. Starts at 0.1.0; 1.0.0 is public launch             |
| Android `versionCode`        | Owned by EAS (`appVersionSource: remote`, `autoIncrement`). Never set by hand                                               |
| `runtimeVersion`             | `fingerprint` policy: changes whenever native code or config changes, so an OTA update never reaches a build it would crash |
| `package.json` `version`     | Kept equal to the app version                                                                                               |

`expo-updates` is not installed yet; `runtimeVersion` takes effect when it is (M4). Until then every change ships as a build.

## Signing

Let EAS manage the upload keystore and turn on Play App Signing at first upload. A lost upload key is recoverable through Play support; a lost app-signing key is not, which is why Google holds it.

## Feature flags and remote config

None in v1 builds before beta. From M4, a small JSON file on Cloudflare Pages or R2 (`/config/v1.json`) with: minimum supported version, flag overrides, template bundle URL. Fetched on open, cached, never blocking. The app must behave correctly if it never loads.
