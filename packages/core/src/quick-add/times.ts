// Time mentions: "7 baje", "subah 7 baje", "7:30 pm", "shaam 6 baje", "raat 10", "saade 8",
// "at 9 in the morning", "19:30".

import { minutesToTime, type LocalTime } from '../local-date';
import { isDateWord } from './dates';
import { intOf, setOf, type Token } from './text';

export type TimeMention = {
  time: LocalTime;
  from: number;
  to: number;
  confidence: number;
  /** "raat 12", "midnight", "raat 2 baje": past midnight, so it belongs to the next calendar day. */
  afterMidnight?: boolean;
};

type Period = 'am' | 'pm' | 'afternoon' | 'evening' | 'night';

const PERIODS: [Period, Set<string>][] = [
  ['am', setOf('subah subha subeh suba sube savere sawere सुबह सवेरे morning am a.m')],
  ['afternoon', setOf('dopahar dopehar dupahar dopaher dophar दोपहर afternoon')],
  ['evening', setOf('shaam sham shyam शाम evening')],
  ['night', setOf('raat rat रात night tonight')],
  ['pm', setOf('pm p.m')],
];
const periodOf = (w: string | undefined): Period | undefined =>
  w === undefined ? undefined : PERIODS.find(([, set]) => set.has(w))?.[0];

const BAJE = setOf('baje bje baaje bajey बजे oclock clock hr hrs');
const LINK = setOf('ko ke at को के me mein में');
const AT = setOf('at');
const IN_THE = setOf('in the');
const BLOCK_AFTER = setOf(
  'day din days hafte week month mahine saal year tareekh tarikh तारीख दिन हफ्ते महीने साल rs rupee rupaye rupay रुपये रुपए k lakh hazar hazaar thousand',
);
const MODS: [Set<string>, number][] = [
  [setOf('saade sade saadhe sadhe साढे'), 30],
  [setOf('sava sawa सवा'), 15],
  [setOf('paune pone पौने'), -15],
];
const DEDH = setOf('dedh derh डेढ');
const DHAI = setOf('dhai dhaai ढाई');
const NOON = setOf('noon');
const MIDNIGHT = setOf('midnight');

const GLUED = /^(\d{1,2})(?:[:.](\d{2}))?(am|pm|a\.m|p\.m)$/;
const CLOCK = /^(\d{1,2})[:.](\d{2})$/;

function to24(hour: number, period: Period | undefined, wake: boolean): number | undefined {
  if (hour > 23) return undefined;
  if (hour > 12) return period === 'am' ? undefined : hour;
  switch (period ?? (wake ? 'am' : undefined)) {
    case 'am':
      return hour === 12 ? 0 : hour;
    case 'pm':
    case 'evening':
      return hour === 12 ? 12 : hour + 12;
    case 'afternoon':
      return hour <= 6 ? hour + 12 : hour;
    case 'night':
      return hour === 12 ? 0 : hour >= 6 ? hour + 12 : hour;
    default:
      // No period: 1 to 6 is afternoon or evening, 7 to 11 morning.
      return hour === 0 ? 0 : hour <= 6 ? hour + 12 : hour;
  }
}

const DEFAULT_FOR_PERIOD: Record<Period, number> = { am: 8, afternoon: 14, evening: 18, night: 21, pm: 18 };

/**
 * Finds the time in a phrase. `wake` reads an hour without a period as morning ("6 baje utha dena").
 * Returns at most one mention.
 */
export function findTime(
  tokens: Token[],
  blocked: ReadonlySet<number>,
  wake: boolean,
): TimeMention | undefined {
  const n = (i: number) => (blocked.has(i) ? undefined : tokens[i]?.norm);

  /** Reads "[mod] H[:MM]" starting at i. Returns the hour, minutes and last index used. */
  const clockAt = (i: number): { h: number; m: number; end: number; mod: boolean } | undefined => {
    const w = n(i);
    if (w === undefined) return undefined;
    if (DEDH.has(w)) return { h: 1, m: 30, end: i, mod: true };
    if (DHAI.has(w)) return { h: 2, m: 30, end: i, mod: true };
    for (const [set, delta] of MODS) {
      if (set.has(w)) {
        const inner = clockAt(i + 1);
        if (!inner || inner.mod) return undefined;
        const total = inner.h * 60 + inner.m + delta;
        return { h: Math.floor(total / 60), m: total % 60, end: inner.end, mod: true };
      }
    }
    const c = CLOCK.exec(w);
    if (c) {
      const m = Number(c[2]);
      return m < 60 ? { h: Number(c[1]), m, end: i, mod: false } : undefined;
    }
    const h = intOf(tokens[i]);
    if (h !== undefined && w.length <= 2 && h <= 24) return { h, m: 0, end: i, mod: false };
    // "paanch baje", "सात बजे": a number word counts only right before "baje".
    const word = intOf(tokens[i], true);
    if (word !== undefined && word >= 1 && BAJE.has(n(i + 1) ?? ''))
      return { h: word, m: 0, end: i, mod: false };
    return undefined;
  };

  const make = (
    from: number,
    to: number,
    h: number,
    m: number,
    period: Period | undefined,
    confidence: number,
  ): TimeMention | undefined => {
    const hour = to24(h, period, wake);
    if (hour === undefined || hour > 23) return undefined;
    const time = minutesToTime((hour % 24) * 60 + m);
    return period === 'night' && hour < 6
      ? { time, from, to, confidence, afterMidnight: true }
      : { time, from, to, confidence };
  };

  /** A period after the clock: "7 baje subah", "7 in the morning", "7 morning". */
  const periodAfter = (j: number): { period: Period; end: number } | undefined => {
    let k = j;
    while (k <= j + 2 && (n(k) === 'in' || n(k) === 'the' || (n(k) !== undefined && LINK.has(n(k)!)))) k++;
    const p = periodOf(n(k));
    return p ? { period: p, end: k } : undefined;
  };

  for (let i = 0; i < tokens.length; i++) {
    const w = n(i);
    if (w === undefined) continue;

    // 7pm, 7:30am
    const g = GLUED.exec(w);
    if (g) {
      const r = make(i, i, Number(g[1]), Number(g[2] ?? 0), g[3]!.startsWith('a') ? 'am' : 'pm', 0.95);
      if (r) return r;
    }

    if (NOON.has(w)) return { time: '12:00', from: i, to: i, confidence: 0.9 };
    if (MIDNIGHT.has(w)) return { time: '00:00', from: i, to: i, confidence: 0.9, afterMidnight: true };

    // subah 7 baje, raat ko 10, shaam 6:30
    const p = periodOf(w);
    if (p && p !== 'pm') {
      let j = i + 1;
      while (j < i + 3 && n(j) !== undefined && LINK.has(n(j)!)) j++;
      const c = clockAt(j);
      if (c && !BLOCK_AFTER.has(n(c.end + 1) ?? '')) {
        const end = BAJE.has(n(c.end + 1) ?? '') ? c.end + 1 : c.end;
        const r = make(i, end, c.h, c.m, p, 0.95);
        if (r) return r;
      }
    }

    // 7 baje (subah), 7:30 pm, saade 8 baje, 10 a.m
    const c = clockAt(i);
    if (c) {
      const next = n(c.end + 1);
      const explicit =
        next === 'am' || next === 'a.m' ? 'am' : next === 'pm' || next === 'p.m' ? 'pm' : undefined;
      if (explicit) {
        const r = make(i, c.end + 1, c.h, c.m, explicit, 0.95);
        if (r) return r;
      }
      const baje = next !== undefined && BAJE.has(next);
      const before = n(i - 1);
      const at = before !== undefined && AT.has(before);
      const colon = CLOCK.test(n(c.end) ?? '');
      if (baje || ((at || colon || c.mod) && !BLOCK_AFTER.has(next ?? '') && !isDateWord(next ?? ''))) {
        const end = baje ? c.end + 1 : c.end;
        const after = periodAfter(end + 1);
        const from = at ? i - 1 : i;
        const confidence = after ? 0.95 : colon && c.h > 12 ? 0.95 : 0.65;
        const r = make(from, after ? after.end : end, c.h, c.m, after?.period, confidence);
        if (r) return r;
      }
      // "7 morning", "9 night"
      const bare = periodOf(next);
      if (bare && bare !== 'pm' && !BLOCK_AFTER.has(n(i - 1) ?? '') && !IN_THE.has(next ?? '')) {
        const r = make(i, c.end + 1, c.h, c.m, bare, 0.85);
        if (r) return r;
      }
    }
  }

  // A period with no hour: "kal subah", "aaj shaam". A rough default the user can change.
  for (let i = 0; i < tokens.length; i++) {
    const p = periodOf(n(i));
    if (p && p !== 'pm' && p !== 'am') return make(i, i, DEFAULT_FOR_PERIOD[p], 0, undefined, 0.4);
    if (p === 'am' && n(i) !== 'am') return make(i, i, DEFAULT_FOR_PERIOD.am, 0, 'am', 0.4);
  }
  return undefined;
}
