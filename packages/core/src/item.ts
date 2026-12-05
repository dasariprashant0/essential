// Turning a template plus form values into an item (docs/architecture/templates.md#how-a-template-becomes-an-item).

import type { AlertRule } from './alerts';
import { isLocalDate, isLocalTime, ymd, type LocalDate, type LocalTime } from './local-date';
import { format as formatMoney, type Paise } from './money';
import { err, ok, type Result } from './result';
import { validateSchedule, type Schedule } from './schedule';
import type { Locale, Template, TemplateField } from './template';

export type ItemStatus = 'active' | 'paused' | 'completed' | 'archived';
export type FieldValue = string | number | string[] | null;

/** The synced, user-meaningful part of an item. Row metadata (id, space, HLC) is added by @munshi/db. */
export type ItemDraft = {
  templateId: string;
  templateVersion: number;
  title: string;
  fields: Record<string, FieldValue>;
  schedule: Schedule;
  alertRules: AlertRule[];
  moneyDirection: 'pay' | 'receive' | null;
  amountPaise: Paise | null;
  personId: string | null;
  status: ItemStatus;
};

export type ItemSettings = {
  tz: string;
  locale: Locale;
  /** Local date the item is created on; start of repeat schedules without a start field. */
  today: LocalDate;
  /** Format version of the running app, for `since` fields. */
  appVersion?: string;
};

export type ItemError =
  | 'field_required'
  | 'field_invalid'
  | 'field_unknown'
  | 'schedule_invalid_date'
  | 'schedule_invalid_time'
  | 'schedule_invalid_zone'
  | 'schedule_no_days'
  | 'rrule_invalid'
  | 'rrule_unsupported';

const versionAtLeast = (have: string, need: string) => {
  const a = have.split('.').map(Number);
  const b = need.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return true;
};

export const activeFields = (template: Template, appVersion = '1.0') =>
  template.fields.filter((f) => !f.since || versionAtLeast(appVersion, f.since));

function checkField(field: TemplateField, value: FieldValue | undefined): string | null {
  if (value === undefined || value === null || value === '') return null;
  switch (field.type) {
    case 'date':
      return typeof value === 'string' && isLocalDate(value) ? null : 'expected YYYY-MM-DD';
    case 'time':
      return typeof value === 'string' && isLocalTime(value) ? null : 'expected HH:mm';
    case 'money':
      if (typeof value !== 'number' || !Number.isSafeInteger(value)) return 'expected integer paise';
      return value < 0 ? 'negative amount' : null;
    case 'number':
    case 'odometer':
      return typeof value === 'number' && Number.isFinite(value) ? null : 'expected a number';
    case 'select':
      return typeof value === 'string' && (field.options ?? []).some((o) => o.value === value)
        ? null
        : 'not an option';
    default:
      return typeof value === 'string' ? null : 'expected text';
  }
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_HI = ['जन॰', 'फ़र॰', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल॰', 'अग॰', 'सित॰', 'अक्टू॰', 'नव॰', 'दिस॰'];

/** "14 Mar 2027". Screens use i18n formats; this is only for text baked into titles and summaries. */
export function formatDate(date: LocalDate, locale: Locale): string {
  const { year, month, day } = ymd(date);
  return `${day} ${(locale === 'hi' ? MONTHS_HI : MONTHS_EN)[month - 1]} ${year}`;
}

/** Fills `{key}`, `{key:date}` and `{key:money}` from field values. Unknown or empty keys become "". */
export function fillPlaceholders(
  text: string,
  values: Record<string, FieldValue>,
  locale: Locale,
  fields?: readonly TemplateField[],
): string {
  return text
    .replace(/\{(\w+)(?::(date|money))?\}/g, (_, key: string, kind?: string) => {
      const v = values[key];
      if (v === undefined || v === null || v === '') return '';
      const option = fields?.find((f) => f.key === key)?.options?.find((o) => o.value === v);
      if (option) return option.label[locale];
      if (kind === 'date' && typeof v === 'string' && isLocalDate(v)) return formatDate(v, locale);
      if (kind === 'money' && typeof v === 'number')
        return formatMoney(v as Paise, locale === 'hi' ? 'hi-IN' : 'en-IN');
      return Array.isArray(v) ? v.join(', ') : String(v);
    })
    .replace(/\s*·\s*$/, '')
    .trim();
}

const str = (values: Record<string, FieldValue>, key: string | undefined): string | undefined => {
  if (!key) return undefined;
  const v = values[key];
  return typeof v === 'string' && v !== '' ? v : undefined;
};

function resolveSchedule(
  template: Template,
  values: Record<string, FieldValue>,
  settings: ItemSettings,
): Schedule {
  const s = template.schedule;
  const tz = settings.tz;
  const at = (fixed: LocalTime | undefined, from: string | undefined) => str(values, from) ?? fixed;
  const withAt = <T extends object>(base: T, time: LocalTime | undefined) =>
    time ? { ...base, at: time } : base;
  switch (s.kind) {
    case 'once':
      return withAt({ kind: 'once', on: str(values, s.from) ?? '', tz }, at(s.at, s.atFrom));
    case 'expiry':
      return s.renewEveryMonths
        ? { kind: 'expiry', expiresOn: str(values, s.from) ?? '', tz, renewEveryMonths: s.renewEveryMonths }
        : { kind: 'expiry', expiresOn: str(values, s.from) ?? '', tz };
    case 'repeat': {
      const until = str(values, s.untilFrom);
      const base = {
        kind: 'repeat' as const,
        rrule: str(values, s.rruleFrom) ?? s.rrule,
        start: str(values, s.startFrom) ?? settings.today,
        tz,
      };
      return withAt(until ? { ...base, until } : base, at(s.at, s.atFrom));
    }
    case 'daily_service':
      return withAt({ kind: 'daily_service', days: s.days, tz, start: settings.today }, at(s.at, s.atFrom));
  }
}

export function itemFromTemplate(
  template: Template,
  values: Record<string, FieldValue>,
  settings: ItemSettings,
): Result<ItemDraft, ItemError> {
  const fields = activeFields(template, settings.appVersion);
  const known = new Set(fields.map((f) => f.key));
  for (const key of Object.keys(values)) {
    if (!known.has(key)) return err('field_unknown', key);
  }
  const clean: Record<string, FieldValue> = {};
  for (const field of fields) {
    const v = values[field.key];
    if (field.required && (v === undefined || v === null || v === ''))
      return err('field_required', field.key);
    const problem = checkField(field, v);
    if (problem) return err('field_invalid', `${field.key}: ${problem}`);
    if (v !== undefined && v !== null && v !== '') clean[field.key] = v;
  }

  const schedule = validateSchedule(resolveSchedule(template, clean, settings));
  if (!schedule.ok) return schedule;

  const amount = template.money ? clean[template.money.from] : undefined;
  const person = fields.find((f) => f.type === 'person');
  const personValue = person ? clean[person.key] : undefined;

  return ok({
    templateId: template.id,
    templateVersion: template.version,
    title:
      fillPlaceholders(template.title[settings.locale], clean, settings.locale, template.fields) ||
      template.name[settings.locale],
    fields: clean,
    schedule: schedule.value,
    alertRules: template.alerts.map((r) => ({ ...r, offset: { ...r.offset } })),
    moneyDirection: template.money?.direction ?? null,
    amountPaise: typeof amount === 'number' ? (amount as Paise) : null,
    personId: typeof personValue === 'string' ? personValue : null,
    status: 'active',
  });
}
