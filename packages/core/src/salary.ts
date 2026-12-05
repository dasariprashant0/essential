// Month-end pay for home help and daily deliveries (docs/product/spec.md#key-flows, flow 5).

import { add, multiply, paise, subtract, type Paise } from './money';
import type { CheckinKind } from './template';

export type Attendance = Partial<Record<CheckinKind, number>>;

export type SalaryInput = {
  /** Monthly salary in paise. */
  salary: Paise;
  /** Days the person was expected in the month (from the daily_service schedule). */
  scheduledDays: number;
  attendance: Attendance;
  /** Advances paid during the month, deducted from what is due. */
  advances: Paise;
  /** Leaves in a month that are not deducted. */
  paidLeaves: number;
};

export type SalarySlip = {
  came: number;
  halfDays: number;
  leaves: number;
  holidays: number;
  /** Leave days deducted after the paid allowance; a half day counts as half a leave. */
  unpaidDays: number;
  deduction: Paise;
  advances: Paise;
  due: Paise;
  /** Advance left over after this month's pay, which comes off next month's. */
  carried: Paise;
};

/**
 * Unmarked days count as present, since people mark exceptions, not every visit. Holidays are never
 * deducted. A day's pay is salary / scheduled days, rounded to whole paise once on the total deduction.
 */
export function salarySlip(input: SalaryInput): SalarySlip {
  const { attendance: a, scheduledDays } = input;
  const leaves = a.leave ?? 0;
  const halfDays = a.half_day ?? 0;
  const holidays = a.holiday ?? 0;
  const unpaidDays = Math.max(0, leaves + halfDays / 2 - input.paidLeaves);
  const deduction =
    scheduledDays > 0
      ? multiply(input.salary, Math.min(unpaidDays, scheduledDays) / scheduledDays)
      : paise(0);
  const due = subtract(subtract(input.salary, deduction), input.advances);
  return {
    came: a.came ?? 0,
    halfDays,
    leaves,
    holidays,
    unpaidDays,
    deduction,
    advances: input.advances,
    due: due < 0 ? paise(0) : due,
    carried: due < 0 ? paise(-due) : paise(0),
  };
}

/** Milk, newspaper, water can: rate per delivery times deliveries. */
export const deliveryBill = (rate: Paise, delivered: number): Paise => multiply(rate, delivered);

export const sumPaise = (values: readonly (number | null | undefined)[]): Paise =>
  add(...values.filter((v): v is number => typeof v === 'number').map((v) => paise(v)));
