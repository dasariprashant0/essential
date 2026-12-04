# 0011. Name and Android package id

- Status: accepted (package id 2 Dec 2026; name Lifedesk 4 Dec 2026)
- Date: 2026-12-02, updated 2026-12-04

## Context

"Essential" clashes with Nothing's Essential Space and Essential Key. The first working name was Munshi (a clerk who keeps a household's books). On 4 Dec 2026 the audience widened beyond India (ADR 0017), so the name had to work in any country. Duely and Kept were rejected: apps with those names already track bills and tasks. An Android package id can never change after the first Play upload; the display name can.

## Decision

- Display name: **Lifedesk**. URL schemes: `lifedesk`, `lifedesk-dev`, `lifedesk-preview`.
- GitHub repo: `dasariprashant0/lifedesk` (renamed from `essential`; GitHub redirects the old URLs).
- Kept from Munshi on purpose, because renaming them buys nothing for users and costs churn: package id `com.prashantdasari.munshi` (with `.dev` and `.preview`), Expo slug and EAS project `munshi`, the `@munshi/*` workspace scope, the Kotlin package, Android resource names and the backup format id `munshi-backup`.

## Consequences

The id is permanent from the first Play upload. Before that upload, confirm the display name with a trademark search (classes 9 and 42) in India and the first other target market. A web and store search on 4 Dec 2026 found no app called Lifedesk.
