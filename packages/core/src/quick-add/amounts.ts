// Amount mentions: "₹1500", "1500 rs", "1,500 rupees", "15k", "1.5 lakh", "50 हज़ार".
// Amounts come back as integer paise (ADR 0005).

import { setOf, type Token } from './text';

export type AmountMention = { paise: number; from: number; to: number; confidence: number };

const BEFORE = setOf('₹ rs inr rupee rupaye');
const AFTER = setOf('rs rupee rupaye rupay rupiya rupya rupaiya bucks inr रुपये रुपए रुपया रुपैया रु');
const MULTIPLIERS: [Set<string>, number][] = [
  [setOf('k thousand hazar hazaar hajar hajaar हजार'), 1_000],
  [setOf('lakh lac lakhs lacs लाख'), 1_00_000],
  [setOf('crore cr करोड'), 1_00_00_000],
];
const NUMBER = /^(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d{1,2}))?$/;

const multiplierOf = (w: string | undefined) =>
  w === undefined ? undefined : MULTIPLIERS.find(([set]) => set.has(w))?.[1];

/** "1,500.5" × 1000 in paise, with integer arithmetic only. */
function toPaise(whole: string, fraction: string, multiplier: number): number | undefined {
  const scale = 10 ** fraction.length;
  const units = Number(whole.replace(/,/g, '')) * scale + Number(fraction || '0');
  const paise = (units * multiplier * 100) / scale;
  return Number.isSafeInteger(paise) ? paise : undefined;
}

/**
 * Finds amounts. With `bare`, a lone number of 50 or more that nothing else claimed counts too,
 * at lower confidence ("Lent Rahul 2000").
 */
export function findAmounts(tokens: Token[], blocked: ReadonlySet<number>, bare: boolean): AmountMention[] {
  const found: AmountMention[] = [];
  const n = (i: number) => (blocked.has(i) ? undefined : tokens[i]?.norm);
  for (let i = 0; i < tokens.length; i++) {
    const m = NUMBER.exec(n(i) ?? '');
    if (!m) continue;
    const before = n(i - 1);
    const hasBefore = before !== undefined && BEFORE.has(before);
    let end = i;
    const multiplier = multiplierOf(n(end + 1));
    if (multiplier) end++;
    const hasAfter = n(end + 1) !== undefined && AFTER.has(n(end + 1)!);
    if (hasAfter) end++;
    const explicit = hasBefore || hasAfter || multiplier !== undefined;
    if (!explicit) {
      if (!bare) continue;
      const digits = m[1]!.replace(/,/g, '');
      // Phone numbers and PNRs are not amounts; nor are small counts.
      if (digits.length > 8 || Number(digits) < 50) continue;
    }
    const paise = toPaise(m[1]!, m[2] ?? '', multiplier ?? 1);
    if (paise === undefined || paise <= 0) continue;
    found.push({ paise, from: hasBefore ? i - 1 : i, to: end, confidence: explicit ? 0.95 : 0.6 });
    i = end;
  }
  return found;
}
