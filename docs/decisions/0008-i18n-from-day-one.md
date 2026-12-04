# 0008. English and Hindi from the first screen

- Status: accepted
- Date: 2026-12-02

## Context

The first audience is Indian households (ADR 0017 widens it to anywhere), including parents who prefer Hindi. Retrofitting i18n means touching every screen.

## Decision

Use `i18next` + `react-i18next` + `expo-localization`. No user-facing literals in components. Every key exists in `en` and `hi`; CI checks parity. Templates carry their own localised strings. Quick add language support is in ADR 0015.

## Consequences

Every UI change touches two resource files. Adding Tamil, Telugu, Marathi and Bengali later is translation work. Hindi needs a Devanagari font paired with the Monoline mono fonts.
