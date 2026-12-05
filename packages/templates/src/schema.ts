import type { Template } from '@munshi/core';
import { z } from 'zod';

const localized = z.object({ en: z.string().min(1), hi: z.string().min(1) }).strict();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const weekday = z.enum(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']);
const fieldKey = z.string().regex(/^[a-z][a-zA-Z0-9]*$/);

const field = z
  .object({
    key: fieldKey,
    type: z.enum([
      'text',
      'number',
      'money',
      'date',
      'time',
      'person',
      'phone',
      'upi_id',
      'select',
      'multiline',
      'photo',
      'odometer',
    ]),
    label: localized,
    required: z.boolean().optional(),
    placeholder: z.string().optional(),
    options: z.array(z.object({ value: z.string(), label: localized }).strict()).optional(),
    role: z.enum(['primaryDate', 'amount', 'counterparty', 'reference']).optional(),
    since: z
      .string()
      .regex(/^\d+\.\d+$/)
      .optional(),
  })
  .strict();

const schedule = z.discriminatedUnion('kind', [
  z
    .object({ kind: z.literal('once'), from: fieldKey, atFrom: fieldKey.optional(), at: time.optional() })
    .strict(),
  z
    .object({
      kind: z.literal('repeat'),
      rrule: z.string().min(1),
      rruleFrom: fieldKey.optional(),
      startFrom: fieldKey.optional(),
      at: time.optional(),
      atFrom: fieldKey.optional(),
      untilFrom: fieldKey.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('expiry'),
      from: fieldKey,
      renewEveryMonths: z.number().int().positive().optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('daily_service'),
      days: z.array(weekday).min(1),
      at: time.optional(),
      atFrom: fieldKey.optional(),
    })
    .strict(),
]);

const alertRule = z
  .object({
    offset: z.object({ days: z.number().int().optional(), minutes: z.number().int().optional() }).strict(),
    at: time.optional(),
    level: z.enum(['quiet', 'notify', 'nag', 'ring']),
    nagEveryMinutes: z.number().int().min(5).optional(),
    nagUntil: time.optional(),
  })
  .strict();

export const templateSchema = z
  .object({
    id: z.string().regex(/^[a-z_]+\.[a-z_]+$/),
    version: z.number().int().positive(),
    pack: z.string(),
    name: localized,
    keywords: z.object({ en: z.array(z.string()), hi: z.array(z.string()) }).strict(),
    fields: z.array(field).min(1),
    schedule,
    alerts: z.array(alertRule),
    money: z
      .object({ direction: z.enum(['pay', 'receive']), from: fieldKey })
      .strict()
      .nullable(),
    action: z.enum(['done', 'paid', 'renew', 'checkin', 'remind_person', 'none']),
    checkin: z
      .object({
        options: z.array(z.enum(['came', 'half_day', 'leave', 'holiday', 'delivered', 'skipped'])).min(1),
      })
      .strict()
      .optional(),
    title: localized,
    summary: localized.optional(),
    onboarding: z.object({ chip: z.boolean(), order: z.number().int() }).strict().optional(),
  })
  .strict();

export const packSchema = z
  .object({
    id: z.string().regex(/^[a-z_]+$/),
    name: localized,
    order: z.number().int(),
    ships: z.string().regex(/^\d+\.\d+$/),
  })
  .strict();

export type Pack = z.infer<typeof packSchema>;

// Compile-time check that the zod schema and core's Template type describe the same shape.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const schemaMatchesCore: Same<z.infer<typeof templateSchema>, Template> = true;
void schemaMatchesCore;
