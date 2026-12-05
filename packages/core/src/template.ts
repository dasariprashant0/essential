// Template types (docs/architecture/templates.md). The zod schema in @munshi/templates is checked
// against these at compile time, so the two can't drift.

import type { AlertRule } from './alerts';
import type { LocalTime, Weekday } from './local-date';

export type Locale = 'en' | 'hi';
export type Localized = Record<Locale, string>;

export type FieldType =
  | 'text'
  | 'number'
  | 'money'
  | 'date'
  | 'time'
  | 'person'
  | 'phone'
  | 'upi_id'
  | 'select'
  | 'multiline'
  | 'photo'
  | 'odometer';

export type FieldRole = 'primaryDate' | 'amount' | 'counterparty' | 'reference';

export type TemplateField = {
  key: string;
  type: FieldType;
  label: Localized;
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: Localized }[];
  role?: FieldRole;
  /** App version that starts showing this field; older builds skip it. */
  since?: string;
};

/** A template's default schedule. `*From` values name a field whose value fills that part. */
export type TemplateSchedule =
  | { kind: 'once'; from: string; atFrom?: string; at?: LocalTime }
  | {
      kind: 'repeat';
      /** Default rule, used when `rruleFrom` is absent or left empty. */
      rrule: string;
      /** A select field whose option values are rrules, so the user picks how often. */
      rruleFrom?: string;
      startFrom?: string;
      at?: LocalTime;
      atFrom?: string;
      untilFrom?: string;
    }
  | { kind: 'expiry'; from: string; renewEveryMonths?: number }
  | { kind: 'daily_service'; days: Weekday[]; at?: LocalTime; atFrom?: string };

export type TemplateAction = 'done' | 'paid' | 'renew' | 'checkin' | 'remind_person' | 'none';

export type CheckinKind = 'came' | 'half_day' | 'leave' | 'holiday' | 'delivered' | 'skipped';

export type Template = {
  id: string;
  version: number;
  pack: string;
  name: Localized;
  keywords: Record<Locale, string[]>;
  fields: TemplateField[];
  schedule: TemplateSchedule;
  alerts: AlertRule[];
  money: null | { direction: 'pay' | 'receive'; from: string };
  action: TemplateAction;
  checkin?: { options: CheckinKind[] };
  title: Localized;
  summary?: Localized;
  onboarding?: { chip: boolean; order: number };
};
