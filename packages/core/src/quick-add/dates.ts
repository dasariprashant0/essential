// Date mentions: "14 Mar 2027", "14/3/2027", "March 14", "kal", "parso", "next Monday",
// "in 3 days", "3 din baad", "agle mahine 5 tareekh", "15 तारीख को".

import {
  addDays,
  addMonths,
  daysInMonth,
  isLocalDate,
  isoWeekday,
  makeDate,
  ymd,
  type LocalDate,
} from '../local-date';
import { intOf, setOf, type Token } from './text';

export type DateMention = {
  date: LocalDate;
  from: number;
  to: number;
  confidence: number;
  /** Preceded by "till", "by", "tak", "due": the date something is due. */
  due: boolean;
};

const MONTHS: Record<string, number> = {};
(
  [
    [1, 'jan january janvari janwari जनवरी'],
    [2, 'feb february febuary farvari farwari फरवरी'],
    [3, 'mar march मार्च'],
    [4, 'apr april aprail अप्रैल अप्रेल'],
    [5, 'may मई'],
    [6, 'jun june जून'],
    [7, 'jul july julai जुलाई'],
    [8, 'aug august agast अगस्त'],
    [9, 'sep sept september sitambar सितंबर सितम्बर'],
    [10, 'oct october aktubar अक्टूबर अक्तूबर'],
    [11, 'nov november navambar नवंबर नवम्बर'],
    [12, 'dec december disambar दिसंबर दिसम्बर'],
  ] as const
).forEach(([n, list]) => setOf(list).forEach((w) => (MONTHS[w] = n)));

const WEEKDAYS: Record<string, number> = {};
(
  [
    [1, 'monday mon somvar somwar सोमवार'],
    [2, 'tuesday tue tues mangalvar mangalwar मंगलवार'],
    [3, 'wednesday wed budhvar budhwar बुधवार'],
    [4, 'thursday thu thur thurs guruvar guruwar brihaspativar गुरुवार बृहस्पतिवार'],
    [5, 'friday fri shukravar shukrawar shukarvar शुक्रवार'],
    [6, 'saturday sat shanivar shaniwar शनिवार'],
    [7, 'sunday sun ravivar raviwar itvar itwar रविवार इतवार'],
  ] as const
).forEach(([n, list]) => setOf(list).forEach((w) => (WEEKDAYS[w] = n)));

const TODAY = setOf('today aaj aj आज tonight');
const TOMORROW = setOf('tomorrow tmrw tmr tomorow tommorow');
const YESTERDAY = setOf('yesterday');
const KAL = setOf('kal कल');
const PARSO = setOf('parso parson parsoo परसों परसो');
const NARSO = setOf('narso narson नरसों');
const NEXT = setOf('next coming agle agla agli agale अगले अगला अगली upcoming');
const THIS = setOf('this is iss इस');
const AFTER = setOf('after baad bad बाद later mein me mai main में');
const IN = setOf('in after for within');
const DAY = setOf('day din dino dinon दिन दिनों');
const WEEK = setOf('week wk hafta hafte hafton हफ्ता हफ्ते हफ्तों सप्ताह');
const MONTH = setOf('month mahina mahine mahino महीना महीने महीनों');
const YEAR = setOf('year yr saal sal साल वर्ष');
const TAREEKH = setOf('tareekh tarikh tareek tarik tarekh तारीख तारिख date');
const DUE = setOf('till until by before due tak तक upto deadline last wapas vapas वापस back');
const KO = setOf('ko को');
const END = setOf('end');
const LAST = setOf('last aakhri akhri aakhiri akhiri आख़िरी आखिरी');
const DAY_WORDS = setOf('day din tareekh tarikh तारीख दिन date');
const MONTH_END = setOf('aakhir akhir ant अंत आख़िर आखिर');

/** The last day of this month, or of next month once today is past it (never, but kept simple). */
function monthEnd(today: LocalDate): LocalDate {
  const { year, month } = ymd(today);
  return makeDate(year, month, daysInMonth(year, month));
}
const PAST = setOf(
  'was were went had did ago tha thi gaya gayi gaye hua hui huaa liya liye diya diye kiya kiye mila mili था थी थे गया गई गए गये हुआ हुई लिया लिए दिया दिए किया मिला मिली',
);

const ORDINAL = /^(\d{1,2})(st|nd|rd|th)$/;
const NUMERIC = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/;

const dayOf = (t: Token | undefined): number | undefined => {
  if (!t) return undefined;
  const o = ORDINAL.exec(t.norm);
  const n = o ? Number(o[1]) : intOf(t);
  return n !== undefined && n >= 1 && n <= 31 ? n : undefined;
};

const yearOf = (t: Token | undefined): number | undefined => {
  const n = intOf(t);
  return n !== undefined && t!.norm.length === 4 && n >= 1900 && n <= 2199 ? n : undefined;
};

function safe(year: number, month: number, day: number): LocalDate | undefined {
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return undefined;
  const d = makeDate(year, month, day);
  return isLocalDate(d) ? d : undefined;
}

/** The next time this day and month comes round, today included. */
function upcomingDayMonth(today: LocalDate, month: number, day: number): LocalDate | undefined {
  // 29 Feb comes round only in leap years, so look up to eight years ahead.
  const { year } = ymd(today);
  for (let y = year; y <= year + 8; y++) {
    const d = safe(y, month, day);
    if (d && d >= today) return d;
  }
  return undefined;
}

/** The next time this day of the month comes round, today included. */
function upcomingDay(today: LocalDate, day: number, monthsAhead = 0): LocalDate | undefined {
  const base = addMonths(makeDate(ymd(today).year, ymd(today).month, 1), monthsAhead);
  const { year, month } = ymd(base);
  const d = safe(year, month, Math.min(day, daysInMonth(year, month)));
  if (!d) return undefined;
  if (monthsAhead === 0 && d < today) return upcomingDay(today, day, 1);
  return d;
}

/** Next given weekday, 1 to 7 days ahead. */
function upcomingWeekday(today: LocalDate, weekday: number): LocalDate {
  const diff = (weekday - isoWeekday(today) + 7) % 7;
  return addDays(today, diff === 0 ? 7 : diff);
}

/** Finds every date mention. `used` marks tokens that belong to a mention. */
export function findDates(
  tokens: Token[],
  today: LocalDate,
  blocked: ReadonlySet<number> = new Set(),
): DateMention[] {
  const found: DateMention[] = [];
  const past = isPastTense(tokens);
  const n = (i: number) => tokens[i]?.norm;
  const taken = new Set<number>(blocked);
  const push = (from: number, to: number, date: LocalDate | undefined, confidence: number) => {
    if (!date) return false;
    for (let k = from; k <= to; k++) if (taken.has(k)) return false;
    for (let k = from; k <= to; k++) taken.add(k);
    const before = n(from - 1);
    const twoBefore = n(from - 2);
    const after = n(to + 1);
    const due = (before && DUE.has(before)) || (twoBefore && DUE.has(twoBefore)) || (after && DUE.has(after));
    found.push({ date, from, to, confidence, due: Boolean(due) });
    return true;
  };

  for (let i = 0; i < tokens.length; i++) {
    if (taken.has(i)) continue;
    const w = n(i)!;

    // last day of the month, month end, aakhri tareekh, mahine ke aakhir mein
    if (LAST.has(w) && DAY_WORDS.has(n(i + 1) ?? '')) {
      let end = i + 1;
      if (n(end + 1) === 'of') end++;
      if (n(end + 1) === 'the') end++;
      if (MONTH.has(n(end + 1) ?? '')) end++;
      if (push(i, end, monthEnd(today), 0.8)) continue;
    }
    if (MONTH.has(w) && (END.has(n(i + 1) ?? '') || MONTH_END.has(n(i + 2) ?? ''))) {
      const end = END.has(n(i + 1) ?? '') ? i + 1 : i + 2;
      if (push(i, end, monthEnd(today), 0.75)) continue;
    }

    // 14/3/2027, 14-03-27, 14.3
    const num = NUMERIC.exec(w);
    if (num) {
      const day = Number(num[1]);
      const month = Number(num[2]);
      let year = num[3] ? Number(num[3]) : undefined;
      if (year !== undefined && year < 100) year += 2000;
      const date = year ? safe(year, month, day) : upcomingDayMonth(today, month, day);
      if (date && push(i, i, date, year ? 0.95 : 0.85)) continue;
    }

    // 14 Mar 2027, 14th March, 14 मार्च
    const d1 = dayOf(tokens[i]);
    if (d1 !== undefined) {
      let j = i + 1;
      if (n(j) === 'of') j++;
      const month = MONTHS[n(j) ?? ''];
      if (month) {
        const year = yearOf(tokens[j + 1]);
        const date = year ? safe(year, month, d1) : upcomingDayMonth(today, month, d1);
        if (push(i, year ? j + 1 : j, date, year ? 0.95 : 0.85)) continue;
      }
    }

    // March 14, March 14th 2027, March 2029
    const m1 = MONTHS[w];
    if (m1 && !(w === 'may' && dayOf(tokens[i + 1]) === undefined && !yearOf(tokens[i + 1]))) {
      const d = dayOf(tokens[i + 1]);
      if (d !== undefined) {
        const year = yearOf(tokens[i + 2]);
        const date = year ? safe(year, m1, d) : upcomingDayMonth(today, m1, d);
        if (push(i, year ? i + 2 : i + 1, date, year ? 0.95 : 0.85)) continue;
      }
      const year = yearOf(tokens[i + 1]);
      if (year && push(i, i + 1, safe(year, m1, 1), 0.6)) continue;
      // A bare month: its first day, next time it comes round.
      if (push(i, i, upcomingDayMonth(today, m1, 1), 0.5)) continue;
    }

    // agle mahine 5 tareekh, next month 5th, is mahine 25 tareekh
    if ((NEXT.has(w) || THIS.has(w)) && MONTH.has(n(i + 1) ?? '')) {
      const ahead = NEXT.has(w) ? 1 : 0;
      let j = i + 2;
      if (['ki', 'ke', 'की', 'के', 'ka', 'का', 'on', 'the'].includes(n(j) ?? '')) j++;
      const d = dayOf(tokens[j]);
      if (d !== undefined) {
        const end = TAREEKH.has(n(j + 1) ?? '') ? j + 1 : j;
        if (push(i, end, upcomingDay(today, d, ahead), 0.9)) continue;
      }
      if (END.has(n(j) ?? '')) {
        const first = addMonths(makeDate(ymd(today).year, ymd(today).month, 1), ahead);
        const { year, month } = ymd(first);
        if (push(i, j, makeDate(year, month, daysInMonth(year, month)), 0.8)) continue;
      }
      if (ahead && push(i, i + 1, addMonths(today, 1), 0.7)) continue;
    }

    // 5 tareekh (ko), 5th (of this month)
    if (d1 !== undefined && TAREEKH.has(n(i + 1) ?? '')) {
      if (push(i, i + 1, upcomingDay(today, d1), 0.8)) continue;
    }
    // "15 ko": a bare day of the month
    if (d1 !== undefined && /^\d+$/.test(w) && KO.has(n(i + 1) ?? '')) {
      if (push(i, i + 1, upcomingDay(today, d1), 0.6)) continue;
    }
    const ord = ORDINAL.exec(w);
    if (ord && !MONTH.has(n(i + 1) ?? '') && push(i, i, upcomingDay(today, Number(ord[1])), 0.75)) continue;

    // in 3 days, 3 din baad, do hafte mein, 2 weeks later, after 6 months
    const count = intOf(tokens[i], true);
    if (count !== undefined && count > 0 && count < 1000) {
      const unit = n(i + 1) ?? '';
      const step = DAY.has(unit)
        ? (d: LocalDate) => addDays(d, count)
        : WEEK.has(unit)
          ? (d: LocalDate) => addDays(d, 7 * count)
          : MONTH.has(unit)
            ? (d: LocalDate) => addMonths(d, count)
            : YEAR.has(unit)
              ? (d: LocalDate) => addMonths(d, 12 * count)
              : undefined;
      const before = n(i - 1);
      const after = n(i + 2);
      if (step && ((before && IN.has(before)) || (after && AFTER.has(after)))) {
        const from = before && IN.has(before) && !taken.has(i - 1) ? i - 1 : i;
        const to = after && AFTER.has(after) ? i + 2 : i + 1;
        if (push(from, to, step(today), 0.9)) continue;
      }
    }

    // next week, agle hafte, next year, agle saal, agle mahine
    if (NEXT.has(w)) {
      const unit = n(i + 1) ?? '';
      if (WEEK.has(unit) && push(i, i + 1, addDays(today, 7), 0.7)) continue;
      if (YEAR.has(unit) && push(i, i + 1, addMonths(today, 12), 0.6)) continue;
    }

    // next Monday, agle somvar, this friday, coming sunday, शुक्रवार को
    const wd = WEEKDAYS[w];
    if (wd) {
      const before = n(i - 1);
      const from = before && (NEXT.has(before) || THIS.has(before)) && !taken.has(i - 1) ? i - 1 : i;
      if (push(from, i, upcomingWeekday(today, wd), 0.85)) continue;
    }

    // day after tomorrow
    if (w === 'day' && n(i + 1) === 'after' && TOMORROW.has(n(i + 2) ?? '')) {
      if (push(i, i + 2, addDays(today, 2), 0.95)) continue;
    }
    if (TODAY.has(w) && push(i, i, today, 0.95)) continue;
    if (TOMORROW.has(w) && push(i, i, addDays(today, 1), 0.95)) continue;
    if (YESTERDAY.has(w) && push(i, i, addDays(today, -1), 0.95)) continue;
    // "kal" is yesterday or tomorrow; read it as tomorrow unless the phrase is in the past tense.
    // "kal tak" is a deadline, so tomorrow whatever the tense.
    const yesterday = past && !DUE.has(n(i + 1) ?? '');
    if (KAL.has(w) && push(i, i, addDays(today, yesterday ? -1 : 1), yesterday ? 0.7 : 0.85)) continue;
    if (PARSO.has(w) && push(i, i, addDays(today, past ? -2 : 2), 0.8)) continue;
    if (NARSO.has(w) && push(i, i, addDays(today, 3), 0.75)) continue;
  }
  return found;
}

/** Picks the date the item is about: a due date if one is named, else the earliest not in the past. */
export function primaryDate(
  found: DateMention[],
  today: LocalDate,
  pastTense = false,
): DateMention | undefined {
  if (found.length === 0) return undefined;
  const due = found.filter((d) => d.due);
  if (due.length) return due[due.length - 1];
  const ahead = [...found.filter((d) => d.date >= today)].sort((a, b) => (a.date < b.date ? -1 : 1));
  // "Gave him 500 today, back in 2 weeks": in a past-tense phrase the later date is the one ahead.
  if (ahead.length) return pastTense ? ahead[ahead.length - 1] : ahead[0];
  return found[0];
}

const FOR = setOf('ke के');
/** "diye the", "liya", "दिए थे"; but not "ke liye" / "के लिए", which means "for". */
export const isPastTense = (tokens: Token[]) =>
  tokens.some((t, i) => PAST.has(t.norm) && !FOR.has(tokens[i - 1]?.norm ?? ''));

/** A month or weekday name, or "tareekh": a number next to one is a date, not a time or amount. */
export const isDateWord = (norm: string): boolean =>
  MONTHS[norm] !== undefined || WEEKDAYS[norm] !== undefined || TAREEKH.has(norm);
