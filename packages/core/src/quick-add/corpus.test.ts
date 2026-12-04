// Phrase corpora for quick add (roadmap M3b). Each phrase has the template, date and time a person
// would expect. The exit bar is 85% per language with no edits; the test prints the misses.

import { templates } from '@munshi/templates';
import { describe, expect, it } from 'vitest';

import en from './corpus/en.json';
import hi from './corpus/hi.json';
import hinglish from './corpus/hinglish.json';
import { parseQuickAdd } from './parse';

type Case = { text: string; template: string; date?: string; time?: string };

// A fixed Friday morning, so relative dates in the corpora have one right answer.
const ctx = { today: '2026-12-04', now: '10:00', tz: 'Asia/Kolkata', templates };

function miss(c: Case): string | null {
  const r = parseQuickAdd(c.text, ctx);
  const wrong: string[] = [];
  if (r.templateId !== c.template) wrong.push(`template ${r.templateId} ≠ ${c.template}`);
  if (c.date !== undefined && r.date !== c.date) wrong.push(`date ${r.date} ≠ ${c.date}`);
  if (c.time !== undefined && r.time !== c.time) wrong.push(`time ${r.time} ≠ ${c.time}`);
  return wrong.length ? `${c.text} → ${wrong.join(', ')}` : null;
}

describe.each([
  ['English', en as Case[]],
  ['Hindi', hi as Case[]],
  ['Hinglish', hinglish as Case[]],
])('quick add corpus: %s', (language, cases) => {
  it('has at least 200 phrases, all naming a real template', () => {
    expect(cases.length).toBeGreaterThanOrEqual(200);
    const ids = new Set(templates.map((t) => t.id));
    for (const c of cases) expect(ids.has(c.template), c.template).toBe(true);
  });

  it('parses at least 85% to the right template, date and time', () => {
    const misses = cases.map(miss).filter((m): m is string => m !== null);
    const rate = (cases.length - misses.length) / cases.length;
    console.info(
      `${language}: ${(rate * 100).toFixed(1)}% (${cases.length - misses.length}/${cases.length})` +
        (misses.length ? `\n  ${misses.join('\n  ')}` : ''),
    );
    expect(rate).toBeGreaterThanOrEqual(0.85);
  });
});
