// Opening WhatsApp and UPI apps, shared by the Money tab and item detail.

import { nudgeMessage, whatsappLink, type Paise } from '@munshi/core';
import type { Settings } from '@munshi/db';
import { Alert, Linking } from 'react-native';

import i18n from '@/i18n';
import { locale } from '@/lib/format';

export async function openUrl(url: string, app: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(i18n.t('money:openFailed', { app }));
  }
}

/** A polite reminder on WhatsApp for money someone owes you, with a UPI link where there is one. */
export function remindOnWhatsApp(
  who: { name?: string | null; phone?: string | null } | null | undefined,
  amount: Paise,
  dueOn: string | null,
  settings: Settings,
): Promise<void> {
  const message = nudgeMessage({
    locale: locale(),
    name: who?.name ?? i18n.t('money:iou.someone'),
    amount,
    dueOn,
    myUpiId: settings.myUpiId,
    myName: settings.myName,
    currency: settings.currency,
  });
  return openUrl(whatsappLink(message, who?.phone), 'WhatsApp');
}
