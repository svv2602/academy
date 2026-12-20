/**
 * «Смішні задачки» (LEARN-41, docs/19-season-3.md): a funny word problem on the panel - an absurd story of two or three
 * sentences about the residents of the worlds, and its question «скільки?». She reads it herself (the customer,
 * 2026-12-06, «1 - сама»), in the language of the game, and answers with a number. The stories are src/s3/riddle-tales.ts:
 * a template takes new numbers every time, within its ranges and conditions; a fixed story (a catch) is as it is.
 *
 * The hint (LEARN-10): rung 1 - "read it again, slowly" and the question underlined, the words lit one by one (nothing
 * of the answer); rung 2 - "let us count together, step by step": the numbers of the story as groups of their pictures,
 * the number too many crossed out (in a catch, the sentences between the first and the question), the example of the
 * story without its answer; rung 3 - the answer pulses. The cat asks «Прочитай задачку і порахуй!» (`t_riddle`, PLAY-63:
 * the cat's voice only, src/worlds/fairy/voices.ts).
 */
import { pick, randInt, shuffle } from '../../core/util';
import { createRng, type Rng } from '../../core/rng';
import { NO_CAPS, fitsCaps, type CapTerm, type NumberCaps } from './number-cap';
import { TALES, TALE_MAX, holds, isFixedTale, placesOf, sumOf, tell, termsOf, type Slot, type Tale, type TaleTemplate } from '../../s3/riddle-tales';
import { numberChoices, type Hint, type Spec, type TaskModel } from './types';

/** One number of a story as rung 2 draws it: how many, the picture of one, and whether it is the number too many. */
export interface RiddlePart { n: number; emoji: string; extra: boolean }
export interface RiddleBody {
  id: string;
  /** The story in both languages, its numbers in place. */
  uk: string;
  /** The numbers in the order the story names them (rung 2); none in a fixed story. */
  parts: RiddlePart[];
  /** The example the story is, without its answer: "7 + 5", "12 − 3 − 2"; empty in a fixed story. */
  example: string;
  /** A catch: rung 2 crosses out the sentences between the first and the question. */
  trick: boolean;
  options: number[];
  /** The index of the right one in `options`. */
  answer: number;
}
export type RiddleSpec = Spec<'riddle', RiddleBody>;

/** The picture of a number whose story names none. */
export const NO_PICTURE = '●';
/** How many draws of the numbers a template gets to meet its conditions before it counts as broken. */
export const DRAWS = 200;

/** How few stories of her level make the choice too narrow: the levels below that can keep to her numbers add theirs (the customer 2026-12-20). */
export const TALES_ENOUGH = 5;
/** How many of the stories played last a new pick passes over while others are left (the customer 2026-12-20: the same story came in every world). */
export const RECENT_TALES = 4;

/**
 * The stories of `level`: those of it, and while they are fewer than TALES_ENOUGH, those of the levels below as well,
 * the nearest first. With `caps` (her addition and subtraction, ./number-cap.ts) only the stories whose numbers can keep
 * to them; none on any level - those of level 1 as they are (the lowest there is).
 */
export function talesFor(level: number, caps: NumberCaps = NO_CAPS): readonly Tale[] {
  const out: Tale[] = [];
  for (let l = level; l >= 1 && out.length < TALES_ENOUGH; l--) out.push(...TALES.filter((t) => t.level === l && taleFits(t, caps)));
  return out.length ? out : TALES.filter((t) => t.level === 1);
}

/** The ids of the stories played last (Save.riddleLog, the oldest first): the RECENT_TALES a pick passes over. */
export const recentTales = (log: readonly { id: string }[] | undefined): string[] => (log ?? []).slice(-RECENT_TALES).map((e) => e.id);

/** A story of `pool` drawn by `rng`, of those not in `recent` while there is such; one draw either way. */
export function freshTale(pool: readonly Tale[], rng: Rng, recent: readonly string[] = []): Tale {
  const fresh = pool.filter((t) => !recent.includes(t.id));
  return pick(fresh.length ? fresh : pool, rng);
}

/** The numbers of a template as a task counts them: the terms of its answer, the number too many beside. */
const termsFor = (t: TaleTemplate, n: Partial<Record<Slot, number>>): CapTerm[] => [
  ...(termsOf(t.answer) ?? []).map(({ slot, sign }) => ({ n: n[slot]!, sign })),
  ...(t.extra ? [{ n: n[t.extra]!, sign: 1 as const, extra: true }] : []),
];

/** Numbers for a template: each within its range, every condition holding, the answer above 0, nothing on the way above TALE_MAX; within `caps`. */
export function numbersFor(t: TaleTemplate, rng: Rng, caps: NumberCaps = NO_CAPS): Partial<Record<Slot, number>> {
  for (let i = 0; i < DRAWS; i++) {
    const n: Partial<Record<Slot, number>> = {};
    for (const [slot, [lo, hi]] of Object.entries(t.range) as [Slot, readonly [number, number]][]) n[slot] = randInt(lo, hi, rng);
    const sum = sumOf(t.answer, n);
    if (sum.value < 1 || sum.low < 0 || sum.high > TALE_MAX) continue;
    if (Object.values(n).some((v) => v! > TALE_MAX)) continue;
    if (caps !== NO_CAPS && !fitsCaps(termsFor(t, n), caps)) continue;
    if ((t.when ?? []).every((c) => holds(c, n))) return n;
  }
  throw new Error(`the story "${t.id}" found no numbers for its conditions in ${DRAWS} draws`);
}

/**
 * The numbers of a story within `caps` when it can keep to them, else as before. Where few numbers keep to them, the
 * game's draws may miss them all: then those the story was found fitting with (`taleFits`, its own rng).
 */
function capped(t: TaleTemplate, rng: Rng, caps: NumberCaps): Partial<Record<Slot, number>> {
  if (!taleFits(t, caps)) return numbersFor(t, rng);
  try { return numbersFor(t, rng, caps); } catch { return numbersFor(t, createRng(`fits:${t.id}`), caps); }
}

const fitting = new Map<string, boolean>();
/**
 * Whether a story can keep to `caps`: a fixed one by its answer (and the naive one shown beside it), a template by
 * numbers found for it (its own rng: the game's draws stay as they were). Remembered per story and caps.
 */
export function taleFits(t: Tale, caps: NumberCaps): boolean {
  if (caps === NO_CAPS) return true;
  if (isFixedTale(t)) return t.answer <= caps.add.max && (t.naive ?? 0) <= caps.add.max;
  const key = `${t.id}|${JSON.stringify(caps)}`;
  let ok = fitting.get(key);
  if (ok === undefined) {
    try { numbersFor(t, createRng(`fits:${t.id}`), caps); ok = true; } catch { ok = false; }
    fitting.set(key, ok);
  }
  return ok;
}

/** The example of a sum of letters with the numbers in place, minus as "−": "12 − 3 − 2". */
export function exampleOf(sum: string, n: Partial<Record<Slot, number>>): string {
  return (termsOf(sum) ?? []).map(({ slot, sign }, i) => `${i ? (sign < 0 ? ' − ' : ' + ') : ''}${n[slot]}`).join('');
}

/** Four answers to choose from, the right one among them, and those that catch the hasty one: the naive answer, the sum with the number too many. */
function choicesOf(right: number, tempting: number[], rng: Rng): number[] {
  const set = new Set([right, ...tempting.filter((v) => v >= 0 && v <= TALE_MAX && v !== right)].slice(0, 3));
  for (const v of shuffle(numberChoices(rng, right, TALE_MAX, 6), rng)) if (set.size < 4) set.add(v);
  return [...set].sort((a, b) => a - b);
}

/** The three rungs of the hint of a funny word problem (and of an order of the building, ./jobs.ts). */
export const RIDDLE_HINT: Hint = { rungs: [
  { key: 'h2_note', steps: [{ do: 'readAlong' }, { do: 'underlineQuestion' }] },
  { key: 'h2_chain', steps: [{ do: 'showParts' }] },
  { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] },
] };

/** The task of the story `tale` on `level`: its numbers (within `caps`, when the story can keep to them) and the order of its answers from `rng`. */
export function riddleExample(level: number, tale: Tale, rng: Rng, caps: NumberCaps = NO_CAPS): RiddleSpec {
  let body: RiddleBody;
  if (isFixedTale(tale)) {
    const options = choicesOf(tale.answer, tale.naive === undefined ? [] : [tale.naive], rng);
    body = { id: tale.id, uk: tale.uk, parts: [], example: '', trick: tale.kind === 'trick', options, answer: options.indexOf(tale.answer) };
  } else {
    const n = capped(tale, rng, caps), right = sumOf(tale.answer, n).value;
    const parts = placesOf(tale.uk).map(({ slot }) => ({ n: n[slot]!, emoji: tale.emoji?.[slot] ?? NO_PICTURE, extra: slot === tale.extra }));
    // the one who takes every number of the story: the sum with the number too many as well
    const tempting = tale.extra ? [right + n[tale.extra]!] : [];
    const options = choicesOf(right, tempting, rng);
    body = { id: tale.id, uk: tell(tale.uk, 'uk', n), parts, example: exampleOf(tale.answer, n), trick: false, options, answer: options.indexOf(right) };
  }
  return { type: 'riddle', level, prompt: 't_riddle', hint: RIDDLE_HINT, body };
}

/** A story of `level` within `caps`, not one of `recent` (the ids played last, recentTales) while others are left. */
export function generate(level: number, rng: Rng, caps: NumberCaps = NO_CAPS, recent: readonly string[] = []): RiddleSpec {
  return riddleExample(level, freshTale(talesFor(level, caps), rng, recent), rng, caps);
}

export const riddle: TaskModel<RiddleSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, i) => (i === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
