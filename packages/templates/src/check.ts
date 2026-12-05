// Checks beyond the zod shape (docs/architecture/templates.md#validation).

import { parseRRule, type Template } from '@munshi/core';

const PLACEHOLDER = /\{(\w+)(?::(date|money))?\}/g;

const localizedStrings = (t: Template) =>
  [t.name, t.title, t.summary, ...t.fields.map((f) => f.label)].filter((x) => x !== undefined);

/** Returns a list of problems; empty means the template is good. */
export function checkTemplate(t: Template, packIds: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const fields = new Map(t.fields.map((f) => [f.key, f]));
  if (fields.size !== t.fields.length) problems.push('duplicate field keys');
  if (!packIds.has(t.pack)) problems.push(`unknown pack ${t.pack}`);
  if (!t.id.startsWith(`${t.pack}.`)) problems.push(`id ${t.id} is not in pack ${t.pack}`);

  for (const text of localizedStrings(t)) {
    for (const lang of ['en', 'hi'] as const) {
      for (const [, key, kind] of text[lang].matchAll(PLACEHOLDER)) {
        const f = fields.get(key!);
        if (!f) problems.push(`placeholder {${key}} names no field`);
        else if (kind === 'date' && f.type !== 'date') problems.push(`{${key}:date} is not a date field`);
        else if (kind === 'money' && f.type !== 'money') problems.push(`{${key}:money} is not a money field`);
      }
    }
  }

  const refs: [string | undefined, string[]][] = [];
  const s = t.schedule;
  if (s.kind === 'once') refs.push([s.from, ['date']], [s.atFrom, ['time']]);
  if (s.kind === 'expiry') refs.push([s.from, ['date']]);
  if (s.kind === 'repeat')
    refs.push(
      [s.startFrom, ['date']],
      [s.untilFrom, ['date']],
      [s.atFrom, ['time']],
      [s.rruleFrom, ['select']],
    );
  if (s.kind === 'daily_service') refs.push([s.atFrom, ['time']]);
  if (t.money) refs.push([t.money.from, ['money']]);
  for (const [key, types] of refs) {
    if (key === undefined) continue;
    const f = fields.get(key);
    if (!f) problems.push(`${key} names no field`);
    else if (!types.includes(f.type)) problems.push(`${key} should be ${types.join('/')}, is ${f.type}`);
  }
  if ((s.kind === 'once' || s.kind === 'expiry') && !fields.get(s.from)?.required)
    problems.push(`${s.from} drives the schedule and must be required`);

  if (s.kind === 'repeat') {
    const r = parseRRule(s.rrule);
    if (!r.ok) problems.push(`rrule ${s.rrule}: ${r.error}`);
    for (const o of (s.rruleFrom && fields.get(s.rruleFrom)?.options) || []) {
      const ro = parseRRule(o.value);
      if (!ro.ok) problems.push(`rrule ${o.value}: ${ro.error}`);
    }
  }
  if ((t.action === 'checkin') !== (t.checkin !== undefined))
    problems.push('checkin options go with the checkin action');
  if (t.fields.filter((f) => f.role === 'primaryDate').length > 1) problems.push('more than one primaryDate');
  for (const f of t.fields) {
    if (f.type === 'select' && !f.options?.length) problems.push(`select ${f.key} has no options`);
  }
  return problems;
}
