import { describe, expect, it } from 'vitest';

import { paise, rupees } from './money';
import { nudgeMessage, whatsappLink } from './nudge';
import { deliveryBill, salarySlip, sumPaise } from './salary';

describe('salarySlip', () => {
  const base = { salary: rupees(8000), scheduledDays: 26, advances: paise(0), paidLeaves: 2 };

  it('pays in full when leaves are within the allowance', () => {
    const s = salarySlip({ ...base, attendance: { came: 24, leave: 2 } });
    expect(s.unpaidDays).toBe(0);
    expect(s.due).toBe(rupees(8000));
  });

  it('deducts leaves beyond the allowance and advances, half days count half', () => {
    const s = salarySlip({ ...base, attendance: { leave: 3, half_day: 2 }, advances: rupees(500) });
    expect(s.unpaidDays).toBe(2);
    // 8000 * 2/26 = 615.38... → 61538 paise
    expect(s.deduction).toBe(61538);
    expect(s.due).toBe(800000 - 61538 - 50000);
  });

  it('never deducts holidays and never goes below zero', () => {
    expect(salarySlip({ ...base, attendance: { holiday: 5 } }).due).toBe(rupees(8000));
    expect(salarySlip({ ...base, attendance: {}, advances: rupees(9000) }).due).toBe(0);
    expect(salarySlip({ ...base, scheduledDays: 0, attendance: { leave: 9 } }).deduction).toBe(0);
  });

  it('bills deliveries and sums amounts', () => {
    expect(deliveryBill(paise(3250), 28)).toBe(91000);
    expect(sumPaise([100, null, 250, undefined])).toBe(350);
  });
});

describe('nudge', () => {
  it('writes an English message with a UPI link', () => {
    const m = nudgeMessage({
      locale: 'en',
      name: 'Rahul',
      amount: rupees(2000),
      dueOn: '2027-01-15',
      myUpiId: 'prashant@okaxis',
      myName: 'Prashant',
    });
    expect(m).toContain('Hi Rahul,');
    expect(m).toContain('₹2,000 due on 15 Jan 2027');
    expect(m).toContain('upi://pay?pa=prashant%40okaxis&pn=Prashant&am=2000.00&cu=INR');
  });

  it('leaves out the link without a valid UPI id and writes Hindi', () => {
    const m = nudgeMessage({ locale: 'hi', name: 'राहुल', amount: rupees(500), myUpiId: 'nope' });
    expect(m).toContain('नमस्ते राहुल');
    expect(m).not.toContain('upi://');
  });

  it('builds WhatsApp links with and without a number', () => {
    expect(whatsappLink('hi there', '+91 98765 43210')).toBe('https://wa.me/919876543210?text=hi%20there');
    expect(whatsappLink('hi', null)).toBe('whatsapp://send?text=hi');
    expect(whatsappLink('hi', '98765 43210')).toBe('https://wa.me/919876543210?text=hi');
    expect(whatsappLink('hi', '098765-43210')).toBe('https://wa.me/919876543210?text=hi');
    expect(whatsappLink('hi', '+44 7700 900123')).toBe('https://wa.me/447700900123?text=hi');
    expect(whatsappLink('hi', '12345')).toBe('whatsapp://send?text=hi');
  });
});

describe('currencies', () => {
  it('formats other currencies with thousands grouping', async () => {
    const { format, parse, paise, isCurrency } = await import('./money');
    expect(format(paise(123456789), 'en-IN', { currency: 'USD' })).toBe('$1,234,567.89');
    expect(format(paise(12345600), 'en-IN', { currency: 'EUR' })).toBe('€123,456');
    expect(format(paise(12345600), 'en-IN', { currency: 'INR' })).toBe('₹1,23,456');
    expect(format(paise(-500), 'en-IN', { currency: 'AED' })).toBe('-AED 5');
    for (const s of ['S$1,000.50', '$1,000.50', '€ 1000.50', 'AED 1,000.50'])
      expect(parse(s)).toEqual({ ok: true, value: 100050 });
    expect(isCurrency('GBP')).toBe(true);
    expect(isCurrency('XYZ')).toBe(false);
  });
});
