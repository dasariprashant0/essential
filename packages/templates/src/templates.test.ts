import {
  itemFromTemplate,
  planAlerts,
  type FieldValue,
  type Template,
  type TemplateField,
} from '@munshi/core';
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { checkTemplate, getTemplate, onboardingChips, packs, templates, templateSchema } from './index';

const packIds = new Set(packs.map((p) => p.id));
const now = Date.parse('2026-12-02T04:30:00Z');

function sampleValue(f: TemplateField): FieldValue {
  switch (f.type) {
    case 'date':
      return '2027-09-30';
    case 'time':
      return '07:30';
    case 'money':
      return 150000;
    case 'number':
    case 'odometer':
      return 1;
    case 'select':
      return f.options![0]!.value;
    case 'person':
      return '0193a1b2-0000-7000-8000-000000000001';
    case 'phone':
      return '+919876543210';
    case 'upi_id':
      return 'someone@ybl';
    default:
      return 'Sample';
  }
}

const sample = (t: Template) =>
  Object.fromEntries(t.fields.filter((f) => !f.since).map((f) => [f.key, sampleValue(f)]));

describe('bundled templates', () => {
  it('has a JSON file for every registered template and vice versa', () => {
    const files = readdirSync(new URL('./data/', import.meta.url)).map((f) => f.replace(/\.json$/, ''));
    expect(files.sort()).toEqual(templates.map((t) => t.id).sort());
  });

  it('has unique ids', () => {
    expect(new Set(templates.map((t) => t.id)).size).toBe(templates.length);
    expect(templates.length).toBeGreaterThanOrEqual(40);
  });

  it('covers every v1 pack', () => {
    expect(new Set(templates.map((t) => t.pack))).toEqual(packIds);
  });

  it.each(packs.map((p) => [p.id] as const))('pack %s has enough templates', (id) => {
    const count = templates.filter((t) => t.pack === id).length;
    expect(count).toBeGreaterThanOrEqual(id === 'lent' ? 2 : 3);
  });

  it.each(templates.map((t) => [t.id, t] as const))('%s passes the checks', (_, t) => {
    expect(checkTemplate(t, packIds)).toEqual([]);
  });

  it.each(templates.map((t) => [t.id, t] as const))('%s makes an item that gets alerts', (_, t) => {
    for (const locale of ['en', 'hi'] as const) {
      const r = itemFromTemplate(t, sample(t), { tz: 'Asia/Kolkata', locale, today: '2026-12-02' });
      if (!r.ok) throw new Error(`${r.error} ${r.detail}`);
      expect(r.value.title).not.toBe('');
      // Daily services surface on Today rather than through alarms, so they may be quiet by default.
      if (t.schedule.kind === 'daily_service') continue;
      const alerts = planAlerts({ id: 'x', ...r.value }, { now, windowDays: 400 });
      expect(alerts.length).toBeGreaterThan(0);
    }
  });

  it('looks up templates and onboarding chips', () => {
    expect(getTemplate('vehicle.puc')?.pack).toBe('vehicle');
    expect(getTemplate('nope.nope')).toBeUndefined();
    const chips = onboardingChips();
    expect(chips[0]?.id).toBe('dates.alarm');
    expect(chips.map((c) => c.onboarding!.order)).toEqual(
      [...chips.map((c) => c.onboarding!.order)].sort((a, b) => a - b),
    );
  });
});

describe('checkTemplate catches mistakes', () => {
  const base = getTemplate('vehicle.puc')!;
  const problems = (patch: Partial<Template>) => checkTemplate({ ...base, ...patch }, packIds);

  it('flags bad references and placeholders', () => {
    expect(problems({ title: { en: '{nope}', hi: '{vehicle:date}' } })).toEqual([
      'placeholder {nope} names no field',
      '{vehicle:date} is not a date field',
    ]);
    expect(problems({ summary: { en: '{vehicle:money}', hi: 'x' } })).toEqual([
      '{vehicle:money} is not a money field',
    ]);
    expect(problems({ schedule: { kind: 'expiry', from: 'vehicle' } })).toEqual([
      'vehicle should be date, is text',
    ]);
    expect(problems({ schedule: { kind: 'once', from: 'missing' } })).toEqual([
      'missing names no field',
      'missing drives the schedule and must be required',
    ]);
    expect(problems({ money: { direction: 'pay', from: 'expiresOn' } })).toEqual([
      'expiresOn should be money, is date',
    ]);
    expect(problems({ schedule: { kind: 'repeat', rrule: 'FREQ=HOURLY' } })).toEqual([
      'rrule FREQ=HOURLY: rrule_unsupported',
    ]);
  });

  it('flags structure problems', () => {
    expect(problems({ pack: 'bills' })).toEqual(['id vehicle.puc is not in pack bills']);
    expect(problems({ pack: 'space' })).toEqual([
      'unknown pack space',
      'id vehicle.puc is not in pack space',
    ]);
    expect(problems({ action: 'checkin' })).toEqual(['checkin options go with the checkin action']);
    expect(problems({ fields: [...base.fields, base.fields[0]!] })).toEqual(['duplicate field keys']);
    expect(
      problems({
        fields: [...base.fields, { key: 'd2', type: 'date', label: base.name, role: 'primaryDate' }],
      }),
    ).toEqual(['more than one primaryDate']);
    expect(problems({ fields: [...base.fields, { key: 's', type: 'select', label: base.name }] })).toEqual([
      'select s has no options',
    ]);
  });

  it('rejects malformed JSON shapes', () => {
    expect(templateSchema.safeParse({ ...base, name: { en: 'Only English' } }).success).toBe(false);
    expect(templateSchema.safeParse({ ...base, id: 'Vehicle-PUC' }).success).toBe(false);
    expect(templateSchema.safeParse({ ...base, extra: true }).success).toBe(false);
    expect(
      templateSchema.safeParse({ ...base, alerts: [{ offset: { days: 1.5 }, level: 'notify' }] }).success,
    ).toBe(false);
  });
});

describe('how often', () => {
  const settings = { tz: 'Asia/Kolkata', locale: 'en' as const, today: '2026-12-02' };
  it('takes the repeat rule from the chosen option and shows its label', () => {
    const t = getTemplate('dates.repeat')!;
    const r = itemFromTemplate(
      t,
      { what: 'Water plants', startOn: '2026-12-03', often: 'FREQ=DAILY;INTERVAL=2', at: '07:00' },
      settings,
    );
    expect(r.ok && r.value.schedule).toMatchObject({ kind: 'repeat', rrule: 'FREQ=DAILY;INTERVAL=2' });
  });
  it('falls back to the default rule when nothing is chosen', () => {
    const t = getTemplate('home.gas_cylinder')!;
    const r = itemFromTemplate(t, { nextOn: '2026-12-10' }, settings);
    expect(r.ok && r.value.schedule).toMatchObject({ rrule: 'FREQ=MONTHLY;INTERVAL=2' });
  });
  it('rejects an option that is not a supported rule', () => {
    const t = getTemplate('dates.repeat')!;
    const bad = {
      ...t,
      fields: t.fields.map((f) =>
        f.key === 'often' ? { ...f, options: [{ value: 'FREQ=HOURLY', label: { en: 'x', hi: 'x' } }] } : f,
      ),
    };
    expect(checkTemplate(bad, packIds)).toContain('rrule FREQ=HOURLY: rrule_unsupported');
  });
});
