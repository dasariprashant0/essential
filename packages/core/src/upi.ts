import { toDecimalString, type Paise } from './money';

const VPA = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/;

export const isUpiId = (value: string): boolean => VPA.test(value);

/** `upi://pay` deep link per NPCI's linking spec. Only built here (docs/engineering/conventions.md#money). */
export function upiLink(input: { vpa: string; name: string; amount?: Paise; note?: string }): string {
  if (!isUpiId(input.vpa)) throw new Error(`Not a UPI id: ${input.vpa}`);
  if (input.amount !== undefined && input.amount <= 0) throw new Error('UPI amount must be positive');
  const params: [string, string][] = [
    ['pa', input.vpa],
    ['pn', input.name],
  ];
  if (input.amount !== undefined) params.push(['am', toDecimalString(input.amount)]);
  params.push(['cu', 'INR']);
  if (input.note) params.push(['tn', input.note.slice(0, 50)]);
  return `upi://pay?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
