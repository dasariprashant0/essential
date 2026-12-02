# 0011. Name and Android package id

- Status: proposed (the package id becomes permanent at the first Google Play upload)
- Date: 2026-12-02

## Context

"Essential" clashes with Nothing's Essential Space and Essential Key. The working name is **Munshi** (a clerk or accountant who keeps the household's books), with a bahi-khata ledger icon. The maintainer called the name "for now". An Android package id can never change after the first Play upload; the display name can.

## Decision

- Display name: Munshi. Expo slug and URL scheme: `munshi`.
- Proposed package id: `com.dasariprashant.munshi`, with `.dev` and `.preview` suffixes for other variants. It uses an identity the maintainer controls, needs no domain, and can't collide.
- The GitHub repo stays `essential` until the name is final; renaming it later is cheap (GitHub redirects).

## Consequences

Dev builds already use the id, which is free to change until the first Play upload. Before that upload: confirm the name (Play Store search, domain, Indian trademark search in classes 9 and 42) and confirm the id. If the name might still change, consider a name-neutral id; users never see it except in the Play URL.
