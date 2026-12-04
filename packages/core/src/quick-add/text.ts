// Tokenising and spelling normalisation for quick add. Every token keeps its offsets in the
// original phrase, so matched spans can be shown back to the user.

export type Token = {
  /** As typed. */
  raw: string;
  /** Lower case, Hindi digits as ASCII, nukta and chandrabindu folded, plural "s" dropped. */
  norm: string;
  start: number;
  end: number;
};

const DEVANAGARI_DIGITS = '०१२३४५६७८९';
const NUKTA_LETTERS: Record<string, string> = {
  क़: 'क',
  ख़: 'ख',
  ग़: 'ग',
  ज़: 'ज',
  ड़: 'ड',
  ढ़: 'ढ',
  फ़: 'फ',
  य़: 'य',
};

/** Folds the spelling differences people make when typing the same word. */
export function canon(word: string): string {
  let w = word.toLowerCase().normalize('NFC');
  w = w.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
  w = w.replace(/[क़ख़ग़ज़ड़ढ़फ़य़]/g, (c) => NUKTA_LETTERS[c] ?? c);
  w = w.replace(/़/g, '').replace(/ँ/g, 'ं');
  w = w.replace(/[’']s$/, '').replace(/[’']/g, '');
  // Latin plurals: "bills" → "bill", "days" → "day". Short words ("bus", "gas") and "-ss" stay.
  if (/^[a-z]{4,}$/.test(w) && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return w;
}

const TOKEN = /₹|[\p{L}\p{M}\p{N}]+(?:[:/.,\-'’][\p{L}\p{M}\p{N}]+)*/gu;

export function tokenize(phrase: string): Token[] {
  const tokens: Token[] = [];
  for (const m of phrase.normalize('NFC').matchAll(TOKEN)) {
    const raw = m[0];
    const start = m.index ?? 0;
    // "₹1500" and "1500rs" split into a symbol and a number so the amount rules see both.
    const glued = /^(rs\.?|₹)(\d[\d,]*(?:\.\d+)?)$/i.exec(raw) ?? /^(\d[\d,]*(?:\.\d+)?)(rs|k)$/i.exec(raw);
    if (glued && /^\d/.test(glued[1]!)) {
      const n = glued[1]!;
      tokens.push({ raw: n, norm: canon(n), start, end: start + n.length });
      tokens.push({
        raw: glued[2]!,
        norm: canon(glued[2]!),
        start: start + n.length,
        end: start + raw.length,
      });
      continue;
    }
    if (glued) {
      const sym = glued[1]!;
      tokens.push({ raw: sym, norm: canon(sym.replace('.', '')), start, end: start + sym.length });
      tokens.push({
        raw: glued[2]!,
        norm: canon(glued[2]!),
        start: start + sym.length,
        end: start + raw.length,
      });
      continue;
    }
    // "7pm", "7:30am", "5th", "14th" stay whole; the time and date rules read them.
    tokens.push({ raw, norm: canon(raw), start, end: start + raw.length });
  }
  return tokens;
}

/** Splits a phrase of vocabulary into normalised words, the same way phrases are tokenised. */
export const words = (text: string): string[] => tokenize(text).map((t) => t.norm);

/** Small number words used with units: "do din baad", "दो हफ़्ते में", "three days". */
export const NUMBER_WORDS: Record<string, number> = Object.fromEntries(
  (
    [
      [1, 'one a an ek एक'],
      [2, 'two do दो'],
      [3, 'three teen tin तीन'],
      [4, 'four char chaar चार'],
      [5, 'five paanch panch पांच'],
      [6, 'six chhe chhah che छह छः'],
      [7, 'seven saat सात'],
      [8, 'eight aath आठ'],
      [9, 'nine nau नौ'],
      [10, 'ten das दस'],
      [11, 'eleven gyarah ग्यारह'],
      [12, 'twelve barah baarah बारह'],
      [15, 'fifteen pandrah पंद्रह'],
    ] as const
  ).flatMap(([n, list]) => list.split(' ').map((w) => [canon(w), n] as const)),
);

/** A plain non-negative integer token ("7", "15"), or a number word when `allowWords` is set. */
export function intOf(token: Token | undefined, allowWords = false): number | undefined {
  if (!token) return undefined;
  if (/^\d{1,9}$/.test(token.norm)) return Number(token.norm);
  if (allowWords) return NUMBER_WORDS[token.norm];
  return undefined;
}

export const setOf = (list: string): Set<string> => new Set(list.split(/\s+/).filter(Boolean).map(canon));
