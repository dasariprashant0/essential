// The polite WhatsApp reminder for money lent (docs/product/spec.md#key-flows, flow 7).

import { formatDate } from './item';
import type { LocalDate } from './local-date';
import { format as formatMoney, type Currency, type Paise } from './money';
import type { Locale } from './template';
import { isUpiId, upiLink } from './upi';

export type NudgeInput = {
  locale: Locale;
  /** Who owes the money. */
  name: string;
  amount: Paise;
  dueOn?: LocalDate | null;
  /** The user's own UPI id and name, so the reply can be one tap. */
  myUpiId?: string | null;
  myName?: string | null;
  /** Defaults to INR. The UPI pay link is added only for INR. */
  currency?: Currency;
};

const text = {
  en: {
    greeting: (name: string) => `Hi ${name},`,
    due: (amount: string, date: string) => `just a gentle reminder about the ${amount} due on ${date}.`,
    noDate: (amount: string) => `just a gentle reminder about the ${amount}.`,
    pay: 'You can pay here:',
    upiId: 'UPI ID:',
    thanks: 'Thanks!',
    upiNote: 'Returning money',
  },
  hi: {
    greeting: (name: string) => `नमस्ते ${name},`,
    due: (amount: string, date: string) => `${date} तक के ${amount} की याद दिलाने के लिए मैसेज किया है।`,
    noDate: (amount: string) => `${amount} की याद दिलाने के लिए मैसेज किया है।`,
    pay: 'यहाँ से भेज सकते हैं:',
    upiId: 'UPI ID:',
    thanks: 'धन्यवाद!',
    upiNote: 'उधार वापसी',
  },
} as const;

export function nudgeMessage(input: NudgeInput): string {
  const t = text[input.locale];
  const currency = input.currency ?? 'INR';
  const amount = formatMoney(input.amount, input.locale === 'hi' ? 'hi-IN' : 'en-IN', { currency });
  const lines = [
    t.greeting(input.name),
    input.dueOn ? t.due(amount, formatDate(input.dueOn, input.locale)) : t.noDate(amount),
  ];
  if (currency === 'INR' && input.myUpiId && isUpiId(input.myUpiId) && input.amount > 0) {
    const link = upiLink({
      vpa: input.myUpiId,
      name: input.myName || input.myUpiId,
      amount: input.amount,
      note: t.upiNote,
    });
    // WhatsApp doesn't make upi:// links tappable, so the plain UPI id comes first; it copies with a
    // long press and pastes into any UPI app. The link still works where links open (SMS, Telegram).
    lines.push('', `${t.upiId} ${input.myUpiId}`, t.pay, link);
  }
  lines.push('', t.thanks);
  return lines.join('\n');
}

/**
 * Digits for wa.me: a number with + keeps its country code; a bare 10-digit number (with or without a
 * leading 0) is taken as Indian, the way people type them here. Too short gives "".
 */
export function phoneDigits(phone: string | null | undefined, countryCode = '91'): string {
  const raw = phone?.trim() ?? '';
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') || raw.startsWith('00')) return digits.replace(/^00/, '');
  digits = digits.replace(/^0+/, '');
  if (digits.length === 10) return countryCode + digits;
  return digits.length > 10 ? digits : '';
}

/** wa.me link to a number, or the share sheet's WhatsApp picker when there is none. */
export function whatsappLink(message: string, phone?: string | null): string {
  const digits = phoneDigits(phone);
  const q = `text=${encodeURIComponent(message)}`;
  return digits.length >= 10 ? `https://wa.me/${digits}?${q}` : `whatsapp://send?${q}`;
}
