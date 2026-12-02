import { formatDate, money, type Locale, type LocalDate, type Paise } from '@munshi/core';
import { getCalendars } from 'expo-localization';

import i18n from '@/i18n';

export const locale = (): Locale => (i18n.language === 'hi' ? 'hi' : 'en');

export const deviceTimeZone = (): string => getCalendars()[0]?.timeZone ?? 'Asia/Kolkata';

export const date = (d: LocalDate): string => formatDate(d, locale());

export const rupees = (amount: number): string =>
  money.format(amount as Paise, locale() === 'hi' ? 'hi-IN' : 'en-IN');

/** "Today", "Tomorrow", "In 3 days", "2 days ago". */
export function relative(daysAway: number): string {
  if (daysAway === 0) return i18n.t('when.today');
  if (daysAway === 1) return i18n.t('when.tomorrow');
  if (daysAway === -1) return i18n.t('when.yesterday');
  return daysAway > 0
    ? i18n.t('when.inDays', { count: daysAway })
    : i18n.t('when.daysAgo', { count: -daysAway });
}
