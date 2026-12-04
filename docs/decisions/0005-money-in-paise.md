# 0005. Money as integer paise

- Status: accepted
- Date: 2026-12-02

## Context

Floating point rupees produce rounding errors in salary maths (half days, advances) and totals. The v0 scaffold stores rupees as floats.

## Decision

All money is stored and computed as integer paise. Only `packages/core` parses and formats money. Currency is INR only (superseded: each space gets a currency, see ADR 0017).

## Consequences

No rounding drift. Formatting must always go through `core.money.format`. Multi-currency would need a new ADR.
