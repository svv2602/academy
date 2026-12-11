/**
 * The answers of the skills for the parents' report (the customer's word of 2026-11-26: «отчёт … делаем»): every task
 * recorded (src/game/skills.ts `recordTask`) leaves its answer - the last ANSWERS_KEPT of a skill (`save.answers`) and
 * the day's sums (`save.skillDays`, the last SKILL_DAYS_KEPT days). New optional fields of the save, no new version.
 * `skillReport` reads them for the parents' section (src/ui/ui.ts): the share right of the last answers, the mean
 * time of an answer, the kinds hardest for the child now, this week against the week before.
 */
import { ANSWERS_KEPT, SKILL_DAYS_KEPT, type Save, type SkillAnswer } from '../core/save';
import { dayKey } from './playtime';
import { READ_MS } from './tasks/condition';

/** ms: an answer timed longer than this (the child went away from the screen) is counted as this. */
export const MS_MAX = 120_000;

/**
 * The time of an answer in the level rule (LEARN-15, the amendment of 2026-12-01; the rule itself: src/game/skills.ts
 * `recordTask`). A right answer at the first try that took long was most likely not found by the child alone (she went
 * to ask): it is paid as any other and raises no level. Nothing of this is ever shown to the child.
 *
 * PICKED WITHOUT THE PLAYER'S DATA (2026-12-01): the bounds below are a guess at what a child of six or seven needs to
 * hear the question and answer by herself. To be checked against the times of a real save (`save.answers`) and mended.
 */
const SHORT = 30_000, LONG = 45_000;
/**
 * ms: the bound of an answer typed in digits (LEARN-29, the numbers to 100 from level 6): the digits are found and tapped
 * one by one and given by ✓ - one bound for every type, as long as the longest of the table (the customer's «3 -
 * понижается (не меняем)» of 2026-12-06: the rule of long answers stays, the panel only gets its own bound).
 */
export const TYPED_BOUND = LONG;
/**
 * ms by the type of a task: an answer longer than this is long, unless her own usual time allows more (`slowAfter`).
 * One answer to give - SHORT; several numbers to work through, or a text to read - LONG. A type not named here is not
 * judged by the time at all (`UNTIMED` and the tasks in the world).
 */
export const SLOW_BOUND: Readonly<Record<string, number>> = {
  count: SHORT, add: SHORT, sub: SHORT, compare: SHORT, pattern: SHORT, odd: SHORT, missing: SHORT, neighbors: SHORT, signs: SHORT,
  en_tap: SHORT, en_count: SHORT,
  order: LONG, house: LONG, note: LONG, sum3: LONG, gap: LONG, chain: LONG, exprs: LONG, story: LONG,
  // step 3 of Season 2: the first letter of a word heard (LEARN-35); several things to give by number and colour
  // (LEARN-34), a sign to read (LEARN-38), a word to read or put together (LEARN-36), answers to hear and choose (LEARN-37), a recipe to read and
  // follow (LEARN-39)
  en_letter: SHORT,
  en_give: LONG, tell: LONG, en_word: LONG, en_talk: LONG, recipe: LONG,
  // a story to read and work out (LEARN-41) - no data of hers yet: to be checked against save.answers
  riddle: LONG,
  // the measures of the school of the sea: a picture to count, one number - but a unit to think of: as a story
  measure: LONG,
  // the time of the reserve: a face to read, the answer written - as the measures
  time: LONG,
  // the logic tasks of the pack (LEARN-33) with one answer to work out: a row of numbers, a row of figures, a table
  seq: LONG, rowfix: LONG, matrix: LONG,
};
/**
 * The types long by their nature, where the time says nothing of what she knows: the pairs, the sequence repeated, the
 * sorting, the puzzle, the differences - and of the pack of the logic tasks (LEARN-33) the figures to count, the square
 * of pictures and the sticks. Never judged by the time (a test holds this list and `SLOW_BOUND` against the types of
 * the panel and of the pack: a new type must be put into one of them).
 */
export const UNTIMED: readonly string[] = ['pairs', 'simon', 'sort', 'puzzle', 'diff', 'figcount', 'latin', 'sticks'];
/** Her own usual time: the median of her last clean answers of the type given in time, once there are this many. */
export const SLOW_SAMPLES = 5;
/** An answer is long from this many of her usual times. */
export const SLOW_TIMES = 3;
/** ms: the most the bound grows to by her own time - else a slow child's bound would pass MS_MAX and the rule end quietly. */
export const SLOW_CAP = 90_000;

/** How a right answer went by the clock: in time, long, or out of the measure (the doubt is the child's). */
export type Pace = 'quick' | 'slow' | 'away';

const median = (list: number[]) => { const a = [...list].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

/**
 * ms after which an answer of `type` is long for this child now; null - the type is not judged by the time. The bound of
 * the type, or SLOW_TIMES of her own usual time when that is more (never above SLOW_CAP): a child who counts slowly by
 * herself is not taken for one who asks. Her usual time is read off the clean answers of this type given in time - a long
 * one never moves it, so asking again and again cannot buy a wider bound; the level is not looked at, so the first
 * answers of a new level are judged by the bound of the type and what she needed a level below, never by less.
 * `words` - the words of the condition she read on the panel (./tasks/condition.ts): READ_MS each is added to the bound
 * of the type (the plan of 2026-12-11: the condition is read, not heard - reading is no asking).
 */
export function slowAfter(s: Pick<Save, 'answers'>, skill: string, type: string, typed = false, words = 0): number | null {
  const own0 = Object.hasOwn(SLOW_BOUND, type) ? SLOW_BOUND[type] : null;
  const bound = own0 === null ? null : typed ? Math.max(own0, TYPED_BOUND) : own0;
  if (bound === null) return null;
  const base = Math.min(SLOW_CAP, bound + READ_MS * Math.max(0, words));
  const own = (s.answers?.[skill] ?? []).flatMap((a) => (a.t === type && a.ok === 1 && a.ms !== undefined && a.p === undefined ? [a.ms] : []));
  return own.length < SLOW_SAMPLES ? base : Math.min(SLOW_CAP, Math.max(base, SLOW_TIMES * median(own)));
}

/**
 * The pace of a right answer at the first try with no helper, before it is written down (`noteAnswer`); null - not
 * judged: a task in the world (no time), a type of UNTIMED. Out of the measure - the page was hidden during the answer
 * (`away`), or its time ran to MS_MAX: the level does not grow for it, and it is no long answer either.
 */
export function paceOf(s: Pick<Save, 'answers'>, skill: string, note?: { type?: string; ms?: number; away?: boolean; typed?: boolean; words?: number }): Pace | null {
  if (!note?.type || note.ms === undefined || !Number.isFinite(note.ms) || note.ms < 0) return null;
  const after = slowAfter(s, skill, note.type, note.typed === true, note.words ?? 0);
  if (after === null) return null;
  if (note.away === true || note.ms >= MS_MAX) return 'away';
  return note.ms > after ? 'slow' : 'quick';
}
/** The wrong answers of a kind among the last ones from which it is named hard. */
export const HARD_WRONG = 3;

/**
 * One answer: the task's type, whether it was right at the first try with no helper, its ms (none for a task in the
 * world), its pace when it was judged (`paceOf`).
 */
export interface AnswerNote { type: string; ok: boolean; ms?: number; pace?: Pace | null }

/** Writes the answer `a` of `skill` on the day `day`: into the last answers and the day's sums, the oldest dropped. */
export function noteAnswer(s: Pick<Save, 'answers' | 'skillDays'>, skill: string, a: AnswerNote, day = dayKey(new Date())) {
  const ms = a.ms === undefined || !Number.isFinite(a.ms) || a.ms < 0 ? undefined : Math.round(Math.min(a.ms, MS_MAX));
  const list = ((s.answers ??= {})[skill] ??= []);
  const p = a.pace === 'slow' ? 1 : a.pace === 'away' ? 2 : undefined;
  list.push({ t: a.type, ok: a.ok ? 1 : 0, d: day, ...(ms === undefined ? {} : { ms }), ...(p === undefined ? {} : { p }) });
  if (list.length > ANSWERS_KEPT) list.splice(0, list.length - ANSWERS_KEPT);
  const days = (s.skillDays ??= {});
  const c = ((days[day] ??= {})[skill] ??= { n: 0, ok: 0, ms: 0, k: 0 });
  c.n++; if (a.ok) c.ok++;
  if (ms !== undefined) { c.ms += ms; c.k++; }
  for (const old of Object.keys(days).sort().slice(0, -SKILL_DAYS_KEPT)) delete days[old];
}

export interface SkillReport {
  /** The last answers, the oldest first: right at the first try or not. */
  last: boolean[];
  /** Of them right. */
  right: number;
  /** The mean ms of the last answers that were timed; null - none was. */
  meanMs: number | null;
  /** Of the last answers: right but long (no level for them, three in a row step it down), and right but out of the measure. */
  slow: number; away: number;
  /** The types with the most wrong answers among the last ones (HARD_WRONG at least), the hardest first, two at most. */
  hard: string[];
  /** This week (today and the 6 days before) against the 7 before it: answers and right ones; the trend when both have answers. */
  week: { now: { n: number; ok: number }; before: { n: number; ok: number }; trend: 'up' | 'same' | 'down' | null };
}

/** The local day `n` days before `day` (YYYY-MM-DD). */
const back = (day: string, n: number) => { const [y, m, d] = day.split('-').map(Number); return dayKey(new Date(y, m - 1, d - n)); };

/** The report of `skill` as of the day `today`. */
export function skillReport(s: Pick<Save, 'answers' | 'skillDays'>, skill: string, today = dayKey(new Date())): SkillReport {
  const list: readonly SkillAnswer[] = s.answers?.[skill] ?? [];
  const timed = list.filter((a) => a.ms !== undefined);
  const wrongBy = new Map<string, number>();
  for (const a of list) if (!a.ok) wrongBy.set(a.t, (wrongBy.get(a.t) ?? 0) + 1);
  const hard = [...wrongBy.entries()].filter(([, n]) => n >= HARD_WRONG).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => t);
  const sum = (from: number, to: number) => {
    let n = 0, ok = 0;
    for (let i = from; i < to; i++) { const c = s.skillDays?.[back(today, i)]?.[skill]; if (c) { n += c.n; ok += c.ok; } }
    return { n, ok };
  };
  const now = sum(0, 7), before = sum(7, 14);
  let trend: SkillReport['week']['trend'] = null;
  if (now.n > 0 && before.n > 0) {
    const d = now.ok / now.n - before.ok / before.n;
    trend = d > 0.1 ? 'up' : d < -0.1 ? 'down' : 'same';
  }
  return {
    last: list.map((a) => a.ok === 1), right: list.filter((a) => a.ok === 1).length,
    meanMs: timed.length ? timed.reduce((t, a) => t + (a.ms ?? 0), 0) / timed.length : null,
    slow: list.filter((a) => a.p === 1).length, away: list.filter((a) => a.p === 2).length,
    hard, week: { now, before, trend },
  };
}
