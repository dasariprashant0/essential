# 0006. One item engine driven by templates

- Status: accepted
- Date: 2026-12-02

## Context

The product covers dozens of use cases (renewals, bills, home help, IOUs, alarms). Separate screens and tables per use case would make the app slow to change and inconsistent.

## Decision

Every feature is an item created from a versioned JSON template (fields, schedule, alerts, money, main action, check-in options). Templates live in `packages/templates`, are validated with zod, and are localised in English and Hindi. New use cases are new templates. New primitives (field type, schedule kind, action, log kind) need an ADR.

## Consequences

Most new features cost days, not weeks. Some use cases will want custom UI (home help salary, IOU); those get variant screens over the same item, not new data models. Template ids and field keys are frozen once shipped.
