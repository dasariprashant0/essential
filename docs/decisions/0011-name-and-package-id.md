# 0011. Name and Android package id

- Status: accepted for the package id (2 Dec 2026); the name is still a working name
- Date: 2026-12-02

## Context

"Essential" clashes with Nothing's Essential Space and Essential Key. The working name is **Munshi** (a clerk or accountant who keeps the household's books), with a bahi-khata ledger icon. The maintainer called the name "for now". An Android package id can never change after the first Play upload; the display name can.

## Decision

- Display name: Munshi. Expo slug and URL scheme: `munshi`.
- Package id: `com.prashantdasari.munshi`, with `.dev` and `.preview` suffixes for other variants. Reverse-domain of prashantdasari.com, which the maintainer owns, so it can't collide. Chosen 2 Dec 2026, knowing it keeps "munshi" even if the display name changes.
- The GitHub repo stays `essential` until the name is final; renaming it later is cheap (GitHub redirects).

## Consequences

The id is permanent from the first Play upload. Before that upload, confirm the display name (Play Store search, Indian trademark search in classes 9 and 42). A different display name later is fine; the id stays.
