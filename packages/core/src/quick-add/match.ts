// Picks a template from the words left over once dates, times and amounts are taken out.
// Each template's own name and keywords (en and hi) count, weighted down when many templates
// share a word, plus the synonym table.

import type { Template } from '../template';
import { CO_OCCURRENCES, SYNONYMS } from './synonyms';
import { setOf, words, type Token } from './text';

type Phrase = { template: string; words: string[]; score: number };
type Index = { phrases: Phrase[]; co: { template: string; all: Set<string>[]; score: number }[] };

const NAME_STOP = setOf('a an the or on of i my money date and for your का की के या पर में मैंने किसी');

const cache = new WeakMap<readonly Template[], Index>();

function buildIndex(templates: readonly Template[]): Index {
  const cached = cache.get(templates);
  if (cached) return cached;
  const known = new Set(templates.map((t) => t.id));
  const own = new Map<string, Set<string>>(); // phrase → templates using it as a keyword or name
  const perTemplate = new Map<string, { phrase: string; weight: number }[]>();
  for (const t of templates) {
    const list: { phrase: string; weight: number }[] = [];
    const add = (text: string, weight: number) => {
      const key = words(text).join(' ');
      if (!key) return;
      list.push({ phrase: key, weight });
      if (!own.has(key)) own.set(key, new Set());
      own.get(key)!.add(t.id);
    };
    for (const text of [...t.keywords.en, ...t.keywords.hi]) add(text, 1);
    for (const name of [t.name.en, t.name.hi]) {
      add(name, 1);
      for (const w of words(name.replace(/\(.*?\)/g, ''))) if (!NAME_STOP.has(w)) add(w, 0.5);
    }
    perTemplate.set(t.id, list);
  }
  const phrases: Phrase[] = [];
  const seen = new Set<string>();
  for (const [id, list] of perTemplate) {
    for (const { phrase, weight } of list) {
      const k = `${id}|${phrase}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const parts = phrase.split(' ');
      phrases.push({ template: id, words: parts, score: (weight * parts.length) / own.get(phrase)!.size });
    }
  }
  for (const syn of SYNONYMS) {
    if (!known.has(syn.template)) continue;
    const parts = words(syn.phrase);
    if (parts.length)
      phrases.push({ template: syn.template, words: parts, score: (syn.weight ?? 3) * parts.length });
  }
  const co = CO_OCCURRENCES.filter((c) => known.has(c.template)).map((c) => ({
    template: c.template,
    all: c.all.map((alts) => setOf(alts)),
    score: c.weight ?? 3,
  }));
  const index = { phrases, co };
  cache.set(templates, index);
  return index;
}

export type TemplateMatch = {
  templateId: string | null;
  confidence: number;
  /** Token indexes that matched the chosen template. */
  matched: Set<number>;
  /** Token indexes that matched any template. */
  anyMatched: Set<number>;
  scores: Map<string, number>;
};

export function matchTemplate(
  tokens: Token[],
  blocked: ReadonlySet<number>,
  templates: readonly Template[],
): TemplateMatch {
  const index = buildIndex(templates);
  const norms = tokens.map((t, i) => (blocked.has(i) ? undefined : t.norm));

  type Hit = { template: string; from: number; len: number; score: number };
  const hits: Hit[] = [];
  for (const p of index.phrases) {
    for (let i = 0; i + p.words.length <= norms.length; i++) {
      if (p.words.every((w, k) => norms[i + k] === w))
        hits.push({ template: p.template, from: i, len: p.words.length, score: p.score });
    }
  }
  // Longer phrases win their words: "owes me" beats "owe", "udhaar diya" beats "udhaar".
  hits.sort((a, b) => b.len - a.len);
  const claimed = new Map<number, number>(); // token → length of the phrase that claimed it
  const scores = new Map<string, number>();
  const tokensFor = new Map<string, Set<number>>();
  const anyMatched = new Set<number>();
  const credit = (template: string, score: number, idx: number[]) => {
    scores.set(template, (scores.get(template) ?? 0) + score);
    if (!tokensFor.has(template)) tokensFor.set(template, new Set());
    for (const i of idx) {
      tokensFor.get(template)!.add(i);
      anyMatched.add(i);
    }
  };
  // The same template scores a span once, at its best weight, however many keywords contain it.
  const bestHit = new Map<string, Hit>();
  for (const h of hits) {
    const key = `${h.template}|${h.from}|${h.len}`;
    if ((bestHit.get(key)?.score ?? -1) < h.score) bestHit.set(key, h);
  }
  for (const h of bestHit.values()) {
    const idx = Array.from({ length: h.len }, (_, k) => h.from + k);
    if (idx.some((i) => (claimed.get(i) ?? 0) > h.len)) continue;
    for (const i of idx) claimed.set(i, Math.max(claimed.get(i) ?? 0, h.len));
    credit(h.template, h.score, idx);
  }
  for (const c of index.co) {
    const idx: number[] = [];
    const ok = c.all.every((alts) => {
      const i = norms.findIndex((w) => w !== undefined && alts.has(w));
      if (i >= 0) idx.push(i);
      return i >= 0;
    });
    if (ok) credit(c.template, c.score, idx);
  }

  // Ties go to the template listed first, so packs order the guesses.
  const order = new Map(templates.map((t, i) => [t.id, i]));
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1] || order.get(a[0])! - order.get(b[0])!);
  const [best, second] = ranked;
  if (!best || best[1] < 0.3)
    return { templateId: null, confidence: 0, matched: new Set(), anyMatched, scores };
  const margin = second ? 1 - second[1] / best[1] : 1;
  const strength = Math.min(1, best[1] / 4);
  const confidence = Math.round(Math.min(0.97, 0.3 + 0.4 * margin + 0.3 * strength) * 100) / 100;
  return {
    templateId: best[0],
    confidence,
    matched: tokensFor.get(best[0]) ?? new Set(),
    anyMatched,
    scores,
  };
}
