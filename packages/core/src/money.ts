// Money is integer paise everywhere (ADR 0005). This module is the only place that turns paise
// into rupee text or back, and it never goes through a float.

import { err, ok, type Result } from './result';

declare const paiseBrand: unique symbol;
export type Paise = number & { readonly [paiseBrand]: true };

export function paise(value: number): Paise {
  if (!Number.isSafeInteger(value)) throw new Error(`Paise must be a safe integer, got ${value}`);
  return value as Paise;
}

export const rupees = (whole: number): Paise => paise(whole * 100);

export const add = (...values: Paise[]): Paise => paise(values.reduce((a, b) => a + b, 0));
export const subtract = (a: Paise, b: Paise): Paise => paise(a - b);
export const negate = (a: Paise): Paise => paise(-a);

/** Multiplies by a quantity (e.g. 0.5 for a half day) and rounds half away from zero to whole paise. */
export function multiply(a: Paise, factor: number): Paise {
  const raw = a * factor;
  return paise(Math.sign(raw) * Math.round(Math.abs(raw)));
}

/** Splits an amount into `parts` shares that differ by at most one paisa and sum to the original. */
export function allocate(total: Paise, parts: number): Paise[] {
  if (!Number.isInteger(parts) || parts < 1) throw new Error('parts must be a positive integer');
  const base = Math.trunc(total / parts);
  const remainder = total - base * parts;
  const step = Math.sign(remainder);
  return Array.from({ length: parts }, (_, i) => paise(base + (i < Math.abs(remainder) ? step : 0)));
}

export type MoneyParseError = 'money_empty' | 'money_invalid' | 'money_too_many_decimals' | 'money_too_large';

/** Parses user input like "1,500.50", "₹ 7,500", "12,34,567" or "-200" into paise. */
export function parse(input: string): Result<Paise, MoneyParseError> {
  const cleaned = input
    .replace(/[₹\s]/g, '')
    .replace(/^Rs\.?/i, '')
    .replace(/,/g, '');
  if (cleaned === '' || cleaned === '-') return err('money_empty');
  const m = /^(-)?(\d*)(?:\.(\d*))?$/.exec(cleaned);
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) return err('money_invalid', input);
  const fraction = m[3] ?? '';
  if (fraction.length > 2) return err('money_too_many_decimals', input);
  const digits = `${m[2] || '0'}${fraction.padEnd(2, '0')}`;
  const value = Number(digits);
  if (!Number.isSafeInteger(value)) return err('money_too_large', input);
  return ok(paise(m[1] ? -value : value));
}

/** Indian digit grouping: 1234567 → "12,34,567". */
function groupIndian(whole: string): string {
  if (whole.length <= 3) return whole;
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** Locales currently share Latin digits and Indian grouping; the argument is kept for when Hindi digits land. */
export function format(
  amount: Paise,
  _locale: 'en-IN' | 'hi-IN' | string = 'en-IN',
  options: { symbol?: boolean } = {},
): string {
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const whole = groupIndian(String(Math.floor(abs / 100)));
  const fraction = abs % 100;
  const text = fraction === 0 ? whole : `${whole}.${String(fraction).padStart(2, '0')}`;
  return `${negative ? '-' : ''}${options.symbol === false ? '' : '₹'}${text}`;
}

/** Rupees with exactly two decimals and no grouping, as UPI and CSV export expect: 150050 → "1500.50". */
export function toDecimalString(amount: Paise): string {
  const negative = amount < 0;
  const abs = Math.abs(amount);
  return `${negative ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
