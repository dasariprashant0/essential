# 0018. Salary plan and spending against it

- Status: accepted
- Date: 2026-12-04

## Context

The spec ruled out general expense tracking: SMS import needs a Play exception and manual entry churns. The maintainer asked for the opposite end of the problem: enter the salary, split it into parts before the month starts, and plan ahead. That is planning, not tracking every rupee, and it fits the app's job of knowing what money is already spoken for.

A plan is not a dated obligation, so it does not fit the item engine (ADR 0006): it has no schedule, no alerts and no occurrences.

## Decision

- Two new synced tables: `budgets` (monthly income in paise, payday) and `budget_parts` (name, fixed amount or a share in basis points, role: needs, wants, savings or other). One live plan per space; it applies to every month.
- `log_entries` gets a nullable `part_id`. A quick expense is a `kind = expense` entry with `item_id` null and the part it came out of. Logging is optional; the plan is useful without it.
- `core.planBudget` turns income and parts into planned, spent and left per part, and what is not yet planned. Shares round down to whole paise.
- The Money tab shows the plan for the selected month, with bills, EMIs and home help already in the app shown as committed, so the user can see whether their Needs part covers them.
- A savings part can carry a goal (`target_paise`, optional `target_on`). Everything ever logged to that part counts as saved, and `core.goalProgress` says what to set aside each month to get there on time.
- Three starter splits (50/30/20, Saver, Household) give a plan in one tap.

## Consequences

Backup format goes to version 2 and includes both tables; version 1 files still restore. Month-specific overrides (a bonus month) and rolling unspent money into savings are not built; they can be added as columns on `budget_parts` or a `budget_months` table later. Expenses are not categorised beyond their part.
