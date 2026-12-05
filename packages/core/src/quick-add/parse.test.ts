import { templates } from '@munshi/templates';
import { describe, expect, it } from 'vitest';

import { itemFromTemplate } from '../item';
import { parseQuickAdd } from './parse';

// Friday 4 Dec 2026, 10 in the morning.
const ctx = { today: '2026-12-04', now: '10:00', templates };
const parse = (phrase: string) => parseQuickAdd(phrase, ctx);

describe('dates', () => {
  it.each([
    ['14 Mar 2027', '2027-03-14'],
    ['14/3/2027', '2027-03-14'],
    ['14-03-27', '2027-03-14'],
    ['March 14', '2027-03-14'],
    ['14 march', '2027-03-14'],
    ['25 Dec', '2026-12-25'],
    ['tomorrow', '2026-12-05'],
    ['kal', '2026-12-05'],
    ['parso', '2026-12-06'],
    ['परसों', '2026-12-06'],
    ['next Monday', '2026-12-07'],
    ['friday', '2026-12-11'],
    ['in 3 days', '2026-12-07'],
    ['3 din baad', '2026-12-07'],
    ['do hafte mein', '2026-12-18'],
    ['agle mahine 5 tareekh', '2027-01-05'],
    ['is mahine 25 tareekh', '2026-12-25'],
    ['10 तारीख', '2026-12-10'],
    ['3rd', '2027-01-03'],
    ['१५ जनवरी', '2027-01-15'],
    ['March 2029', '2029-03-01'],
  ])('%s → %s', (phrase, date) => {
    expect(parse(`passport ${phrase}`).date).toBe(date);
  });

  it('reads "kal" as yesterday in a past-tense phrase, and "kal tak" as tomorrow', () => {
    expect(parse('kal Rahul ko 500 diye').date).toBe('2026-12-03');
    expect(parse('Meena se 800 liye kal tak').date).toBe('2026-12-05');
    expect(parse('gym ke liye kal utha dena').date).toBe('2026-12-05');
  });

  it('prefers the due date when a phrase has two', () => {
    expect(parse('Lent 10k to Vikram on 1st, get back by 1 Feb').date).toBe('2027-02-01');
  });
});

describe('times', () => {
  it.each([
    ['7 baje', '07:00'],
    ['subah 7 baje', '07:00'],
    ['7:30 pm', '19:30'],
    ['7.30pm', '19:30'],
    ['shaam 6 baje', '18:00'],
    ['raat 10', '22:00'],
    ['raat ko 12 baje', '00:00'],
    ['dopahar 2 baje', '14:00'],
    ['saade 8 baje', '08:30'],
    ['paune 9 baje', '08:45'],
    ['सुबह 6:15 बजे', '06:15'],
    ['at 9 in the morning', '09:00'],
    ['19:45', '19:45'],
    ['noon', '12:00'],
  ])('%s → %s', (phrase, time) => {
    expect(parse(`alarm kal ${phrase}`).time).toBe(time);
  });

  it('reads an hour with no period as morning when waking up', () => {
    expect(parse('kal 6 baje utha dena').time).toBe('06:00');
    expect(parse('kal 6 baje doctor').time).toBe('18:00');
  });

  it('puts a time with no date today if still ahead, else tomorrow', () => {
    expect(parse('alarm 9 pm').date).toBe('2026-12-04');
    expect(parse('alarm 6 am').date).toBe('2026-12-05');
  });

  it('finds the next 29 February and the last day of the month', () => {
    expect(parse('29 feb birthday Riya').date).toBe('2028-02-29');
    expect(parse('rent on last day of month').date).toBe('2026-12-31');
    expect(parse('mahine ki aakhri tareekh bill').date).toBe('2026-12-31');
    expect(parse('month end rent').date).toBe('2026-12-31');
  });

  it('puts a time past midnight on the night of the day named', () => {
    expect(parse('aaj raat 12 baje dawai').date).toBe('2026-12-05');
    expect(parse('kal raat 2 baje uthana').date).toBe('2026-12-06');
    expect(parse('aaj raat 10 baje').date).toBe('2026-12-04');
    expect(parse('tonight at midnight').date).toBe('2026-12-05');
  });

  it('does not read "7.12 pm" as a date', () => {
    const r = parse('alarm 7.12 pm');
    expect(r.time).toBe('19:12');
    expect(r.date).toBe('2026-12-04');
  });
});

describe('amounts', () => {
  it.each([
    ['₹1500', 150000],
    ['₹ 1,500', 150000],
    ['1500 rs', 150000],
    ['1500rs', 150000],
    ['1,500 rupees', 150000],
    ['Rs. 1500', 150000],
    ['15k', 1500000],
    ['1.5 lakh', 15000000],
    ['50 हज़ार', 5000000],
    ['2300 रुपये', 230000],
    ['12,34,567', 123456700],
  ])('%s → %i paise', (phrase, paise) => {
    expect(parse(`rent ${phrase} on 5th`).amountPaise).toBe(paise);
  });

  it('only takes a bare number when the template has a money field', () => {
    expect(parse('Lent Rahul 2000 till 15 Jan').amountPaise).toBe(200000);
    expect(parse('flight 6E 204 on 15 Jan').amountPaise).toBeNull();
  });
});

describe('templates and fields', () => {
  it('fills the primary date, label and vehicle', () => {
    const r = parse('Car insurance renews 14 Mar 2027');
    expect(r.templateId).toBe('vehicle.insurance');
    expect(r.fields).toEqual({ expiresOn: '2027-03-14', vehicle: 'Car' });
    expect(r.confidence.templateId).toBeGreaterThan(0.8);
  });

  it('turns a clock time for a template with no time field into an alarm about it', () => {
    const r = parse('kal subah 7 baje passport');
    expect(r.templateId).toBe('dates.alarm');
    expect(r.fields).toEqual({ on: '2026-12-05', at: '07:00', label: 'Passport' });
  });

  it('finds the person and amount for money lent', () => {
    const r = parse('rahul ko 2000 diye 15 jan tak');
    expect(r.templateId).toBe('lent.money_lent');
    expect(r.fields).toEqual({ person: 'rahul', amount: 200000, dueOn: '2027-01-15' });
  });

  it('tells "insurance" apart by context', () => {
    expect(parse('health insurance renews 1 april').templateId).toBe('documents.health_insurance');
    expect(parse('LIC insurance premium 1 april').templateId).toBe('bills.insurance_premium');
    expect(parse('Activa insurance 1 april').templateId).toBe('vehicle.insurance');
  });

  it('drops a possessive from the label', () => {
    expect(parse("Mom's birthday 12 March").fields).toEqual({ name: 'Mom', date: '2027-03-12' });
  });

  it('returns no template for words it does not know', () => {
    const r = parse('xyz abc');
    expect(r.templateId).toBeNull();
    expect(r.fields).toEqual({});
    expect(r.title).toBe('Xyz abc');
  });

  it('returns spans that point into the phrase', () => {
    const phrase = 'Electricity bill ₹1,850 on 7 Jan';
    const r = parseQuickAdd(phrase, ctx);
    const kinds = Object.fromEntries(r.spans.map((s) => [s.kind, s.text]));
    expect(kinds.amount).toBe('₹1,850');
    expect(kinds.date).toBe('7 Jan');
    for (const s of r.spans) expect(phrase.slice(s.start, s.end)).toBe(s.text);
  });

  it('gives fields the template accepts', () => {
    for (const phrase of [
      'Car insurance renews 14 Mar 2027',
      'kal subah 7 baje passport',
      'rahul ko 2000 diye 15 jan tak',
      'bijli ka bill 2300 rs 18 tareekh tak',
    ]) {
      const r = parse(phrase);
      const template = templates.find((t) => t.id === r.templateId)!;
      const item = itemFromTemplate(template, r.fields, {
        tz: 'Asia/Kolkata',
        locale: 'en',
        today: ctx.today,
      });
      expect(item.ok, phrase).toBe(true);
    }
  });
});
