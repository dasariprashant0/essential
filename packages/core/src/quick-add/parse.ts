// Quick add (ADR 0015): one phrase in English, Hindi or Hinglish becomes a template guess with
// its fields filled and a confidence per field. Rule-based and on-device; no network.

import type { FieldValue } from '../item';
import { addDays, timeToMinutes, type LocalDate, type LocalTime } from '../local-date';
import type { Template, TemplateField } from '../template';
import { findAmounts } from './amounts';
import { findDates, isPastTense, primaryDate } from './dates';
import { matchTemplate } from './match';
import { setOf, tokenize, type Token } from './text';
import { findTime } from './times';

export type QuickAddContext = {
  /** The user's today, `YYYY-MM-DD`. */
  today: LocalDate;
  /** The user's current wall-clock time; a time with no date is read as today if still ahead. */
  now?: LocalTime;
  /** IANA zone; kept for when relative times ("in 2 hours") land. */
  tz?: string;
  /** Templates to choose from, usually `templates` from @munshi/templates. */
  templates: readonly Template[];
};

export type QuickAddSpanKind = 'template' | 'date' | 'time' | 'amount' | 'person' | 'label';
export type QuickAddSpan = { kind: QuickAddSpanKind; start: number; end: number; text: string };

export type QuickAddResult = {
  templateId: string | null;
  /** Values keyed by the template's field keys, ready for `itemFromTemplate`. Empty without a template. */
  fields: Record<string, FieldValue>;
  /** 0 to 1 per filled field key, plus `templateId`. */
  confidence: Record<string, number>;
  /** The words that are left once dates, times, amounts and template words are taken out. */
  title: string;
  date: LocalDate | null;
  time: LocalTime | null;
  amountPaise: number | null;
  person: string | null;
  spans: QuickAddSpan[];
};

const WAKE = setOf('wake jagana jaga utha uthana uthaana jagaana जगाना जगा उठा उठाना');
const REMIND = setOf('remind reminder yaad याद');
const TONIGHT = setOf('tonight');
const PERSON_AFTER = setOf('ko se को से');
const PERSON_BEFORE = setOf('to from');
const STOP = setOf(`
  on at the a an my for to of in is are by due me please pls plz remind reminder set add renew renewal
  renewed expire expiry expiring end ending till until before from and with pay paying payment next this
  it i we our about will be need has have get every monthly yearly also up wake new reminder date due on
  lagbhag around approx want should must coming khatam khatm ho rahi raha rahe hogi hoga hoti
  ko ka ki ke hai hain he se tak par pe mein me mai main dena do karna karo kar yaad dilana dila dilao
  wala wali wale laga lagao lagana bhi aur h jana jaana jaane mera meri mere wapas paise paisa rupee
  को का की के है हैं से तक पर में देना दो करना करो याद दिलाना दिला वाला वाली वाले लगा लगाना दें दीजिए और
  मेरा मेरी मेरे भी हो होगा होगी खत्म ना था थी पैसे जाना है।
  month months week weeks day days daily weekly year years mahina mahine hafta hafte din saal roz
  महीना महीने हफ़्ता हफ़्ते दिन साल रोज़
`);
/** Words that describe the thing and stay in the label even when a template matched on them. */
const DESCRIPTIVE = setOf('car bike scooty scooter activa कार बाइक स्कूटी स्कूटर');

const span = (
  kind: QuickAddSpanKind,
  tokens: Token[],
  from: number,
  to: number,
  phrase: string,
): QuickAddSpan => {
  const start = tokens[from]!.start;
  const end = tokens[to]!.end;
  return { kind, start, end, text: phrase.slice(start, end) };
};

const isLatinName = (t: Token) => /^\p{Lu}\p{Ll}+$/u.test(t.raw);
const isWord = (t: Token) => /^[\p{L}\p{M}]+$/u.test(t.raw);

function labelField(fields: TemplateField[]): TemplateField | undefined {
  const text = fields.filter((f) => f.type === 'text' && f.role !== 'reference');
  return text.find((f) => f.required) ?? text[0];
}

export function parseQuickAdd(phrase: string, ctx: QuickAddContext): QuickAddResult {
  const text = phrase.normalize('NFC');
  const tokens = tokenize(text);
  const blocked = new Set<number>();
  const block = (from: number, to: number) => {
    for (let i = from; i <= to; i++) blocked.add(i);
  };
  const spans: QuickAddSpan[] = [];
  const has = (set: Set<string>) => tokens.some((t) => set.has(t.norm));

  // Order matters: times and explicit amounts claim "7.30 pm" and "1.5 lakh" before the date rules
  // could read them as 7 March or 1 May.
  const time = findTime(tokens, blocked, has(WAKE));
  if (time) {
    block(time.from, time.to);
    spans.push(span('time', tokens, time.from, time.to, text));
  }
  let amount = findAmounts(tokens, blocked, false)[0];
  if (amount) block(amount.from, amount.to);
  const dates = findDates(tokens, ctx.today, blocked);
  for (const d of dates) block(d.from, d.to);
  const date = primaryDate(dates, ctx.today, isPastTense(tokens));

  const match = matchTemplate(tokens, blocked, ctx.templates);
  let templateId = match.templateId;
  let templateConfidence = match.confidence;
  let template = templateId ? ctx.templates.find((t) => t.id === templateId) : undefined;

  // A clock time for something with no time field is a reminder at that time: an alarm.
  const alarm = ctx.templates.find((t) => t.id === 'dates.alarm');
  const keepTopic = new Set<number>();
  const hasTimeField = (t: Template) => t.fields.some((f) => f.type === 'time');
  if (alarm && time && (!template || (!hasTimeField(template) && time.confidence >= 0.6))) {
    if (template) for (const i of match.matched) keepTopic.add(i);
    templateConfidence = template ? 0.6 : 0.45;
    template = alarm;
    templateId = alarm.id;
  } else if (alarm && !template && date && has(REMIND)) {
    template = alarm;
    templateId = alarm.id;
    templateConfidence = 0.4;
  }

  const fieldList = template?.fields ?? [];
  const wantsMoney = fieldList.some((f) => f.type === 'money');
  if (!amount && wantsMoney) {
    amount = findAmounts(tokens, blocked, true)[0];
    if (amount) block(amount.from, amount.to);
  }
  if (amount) spans.push(span('amount', tokens, amount.from, amount.to, text));

  // A time with no date: today if it's still ahead, else tomorrow.
  let dateConfidence = date?.confidence ?? 0;
  let dateValue: LocalDate | null = date?.date ?? null;
  if (!dateValue && has(TONIGHT)) {
    dateValue = ctx.today;
    dateConfidence = 0.9;
  }
  // "aaj raat 12 baje", "tonight at 1": the night of that day, which is the next calendar date.
  if (dateValue && time?.afterMidnight) dateValue = addDays(dateValue, 1);
  if (!dateValue && time && template && template.fields.some((f) => f.role === 'primaryDate')) {
    const ahead = ctx.now ? timeToMinutes(time.time) > timeToMinutes(ctx.now) : true;
    dateValue = ahead ? ctx.today : addDays(ctx.today, 1);
    dateConfidence = 0.6;
  }
  if (date) spans.push(span('date', tokens, date.from, date.to, text));

  // The person: a word before "ko"/"se", after "to"/"from", or a capitalised name.
  const used = (i: number) => blocked.has(i) || (match.anyMatched.has(i) && !keepTopic.has(i));
  let personIndex: number | undefined;
  const personField = fieldList.find((f) => f.type === 'person' && f.role === 'counterparty');
  if (personField) {
    for (let i = 0; i < tokens.length && personIndex === undefined; i++) {
      const t = tokens[i]!;
      if (used(i) || !isWord(t) || STOP.has(t.norm)) continue;
      const after = tokens[i + 1]?.norm;
      const before = tokens[i - 1]?.norm;
      if ((after && PERSON_AFTER.has(after)) || (before && PERSON_BEFORE.has(before)) || isLatinName(t))
        personIndex = i;
    }
  }
  const person = personIndex !== undefined ? tokens[personIndex]!.raw : null;
  if (personIndex !== undefined) spans.push(span('person', tokens, personIndex, personIndex, text));

  // What's left is the label.
  const labelKey = template ? labelField(fieldList)?.key : undefined;
  const leftover = tokens.filter((t, i) => {
    if (i === personIndex || blocked.has(i) || STOP.has(t.norm) || !/[\p{L}\p{N}]/u.test(t.raw)) return false;
    if (keepTopic.has(i)) return true;
    if (match.anyMatched.has(i)) return labelKey === 'vehicle' && DESCRIPTIVE.has(t.norm);
    return true;
  });
  const titleText = leftover.map((t) => t.raw.replace(/['’]s$/, '')).join(' ');
  const title = titleText ? titleText[0]!.toUpperCase() + titleText.slice(1) : '';
  for (const i of match.anyMatched) if (!keepTopic.has(i)) spans.push(span('template', tokens, i, i, text));

  const fields: Record<string, FieldValue> = {};
  const confidence: Record<string, number> = {};
  if (templateId) confidence.templateId = templateConfidence;
  if (template) {
    const dateField = fieldList.find((f) => f.role === 'primaryDate');
    if (dateField && dateValue) {
      fields[dateField.key] = dateValue;
      confidence[dateField.key] = dateConfidence;
    }
    const timeField = fieldList.find((f) => f.type === 'time');
    if (timeField && time) {
      fields[timeField.key] = time.time;
      confidence[timeField.key] = time.confidence;
    }
    const moneyField =
      fieldList.find((f) => f.role === 'amount') ?? fieldList.find((f) => f.type === 'money');
    if (moneyField && amount) {
      fields[moneyField.key] = amount.paise;
      confidence[moneyField.key] = amount.confidence;
    }
    if (personField && person) {
      fields[personField.key] = person;
      confidence[personField.key] = 0.7;
    }
    const labelTarget = labelKey ?? (personField && !person ? personField.key : undefined);
    if (labelTarget && title) {
      fields[labelTarget] = title;
      confidence[labelTarget] = 0.6;
    }
  }
  if (title) {
    const idx = tokens.map((t, i) => (leftover.includes(t) ? i : -1)).filter((i) => i >= 0);
    spans.push(span('label', tokens, idx[0]!, idx[idx.length - 1]!, text));
  }
  spans.sort((a, b) => a.start - b.start);

  return {
    templateId: templateId ?? null,
    fields,
    confidence,
    title,
    date: dateValue,
    time: time?.time ?? null,
    amountPaise: amount?.paise ?? null,
    person,
    spans,
  };
}
