# 0008. English and Hindi from the first screen

- Status: accepted
- Date: 2026-12-02

## Context

The audience is Indian households, including parents who prefer Hindi. Retrofitting i18n means touching every screen.

## Decision

Use `i18next` + `react-i18next` + `expo-localization`. No user-facing literals in components. Every key exists in `en` and `hi`; CI checks parity. Templates carry their own localised strings. Quick add is English-only in v1.

## Consequences

Every UI change touches two resource files. Adding Tamil, Telugu, Marathi and Bengali later is translation work. Hindi needs a Devanagari font paired with the Monoline mono fonts.
