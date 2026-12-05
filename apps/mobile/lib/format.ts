import { Appearance } from 'react-native';
import { formatDate, money, type Locale, type LocalDate, type Paise } from '@munshi/core';
import { getCalendars } from 'expo-localization';

import i18n from '@/i18n';

export const locale = (): Locale => (i18n.language === 'hi' ? 'hi' : 'en');

export const deviceTimeZone = (): string => getCalendars()[0]?.timeZone ?? 'Asia/Kolkata';

export const date = (d: LocalDate): string => formatDate(d, locale());

let currency: money.Currency = 'INR';
/** Set from settings at start-up and whenever the user changes it. */
export const setCurrency = (code: money.Currency) => {
  currency = code;
};
export const currentCurrency = (): money.Currency => currency;
/** Symbol for money input fields. */
export const currencySymbol = (): string => money.CURRENCIES[currency].trim();

/** Formats an amount in the user's currency. Named for history; it is not INR-only. */
export const rupees = (amount: number): string =>
  money.format(amount as Paise, locale() === 'hi' ? 'hi-IN' : 'en-IN', { currency });

/** "Today", "Tomorrow", "In 3 days", "2 days ago". */
export function relative(daysAway: number): string {
  if (daysAway === 0) return i18n.t('when.today');
  if (daysAway === 1) return i18n.t('when.tomorrow');
  if (daysAway === -1) return i18n.t('when.yesterday');
  return daysAway > 0
    ? i18n.t('when.inDays', { count: daysAway })
    : i18n.t('when.daysAgo', { count: -daysAway });
}

/** Applies the look chosen in You; `system` follows the phone. */
export function applyAppearance(choice: 'system' | 'light' | 'dark'): void {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}

/** Puts stored settings into effect: on open, and after a restore brings in another phone's. */
export function applySettings(s: {
  currency: money.Currency;
  appearance: 'system' | 'light' | 'dark';
  language: 'en' | 'hi' | null;
}): void {
  setCurrency(s.currency);
  applyAppearance(s.appearance);
  if (s.language && s.language !== i18n.language) void i18n.changeLanguage(s.language);
}
