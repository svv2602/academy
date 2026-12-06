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
import type { Rng } from '../../core/rng';
import { TALES, TALE_MAX, holds, isFixedTale, placesOf, sumOf, tell, termsOf, type Slot, type Tale, type TaleTemplate } from '../../s3/riddle-tales';
import { numberChoices, type Hint, type Spec, type TaskModel } from './types';

/** One number of a story as rung 2 draws it: how many, the picture of one, and whether it is the number too many. */
export interface RiddlePart { n: number; emoji: string; extra: boolean }
export interface RiddleBody {
  id: string;
  /** The story in both languages, its numbers in place. */
  uk: string; ru: string;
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

/** The stories of `level`: those of it; a level with none takes those of the nearest level below. */
export function talesFor(level: number): readonly Tale[] {
  for (let l = level; l >= 1; l--) { const own = TALES.filter((t) => t.level === l); if (own.length) return own; }
  return TALES.filter((t) => t.level === 1);
}

/** Numbers for a template: each within its range, every condition holding, the answer above 0, nothing on the way above TALE_MAX. */
export function numbersFor(t: TaleTemplate, rng: Rng): Partial<Record<Slot, number>> {
  for (let i = 0; i < DRAWS; i++) {
    const n: Partial<Record<Slot, number>> = {};
    for (const [slot, [lo, hi]] of Object.entries(t.range) as [Slot, readonly [number, number]][]) n[slot] = randInt(lo, hi, rng);
    const sum = sumOf(t.answer, n);
    if (sum.value < 1 || sum.low < 0 || sum.high > TALE_MAX) continue;
    if (Object.values(n).some((v) => v! > TALE_MAX)) continue;
    if ((t.when ?? []).every((c) => holds(c, n))) return n;
  }
  throw new Error(`the story "${t.id}" found no numbers for its conditions in ${DRAWS} draws`);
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

/** The task of the story `tale` on `level`: its numbers and the order of its answers from `rng`. */
export function riddleExample(level: number, tale: Tale, rng: Rng): RiddleSpec {
  let body: RiddleBody;
  if (isFixedTale(tale)) {
    const options = choicesOf(tale.answer, tale.naive === undefined ? [] : [tale.naive], rng);
    body = { id: tale.id, uk: tale.uk, ru: tale.ru, parts: [], example: '', trick: tale.kind === 'trick', options, answer: options.indexOf(tale.answer) };
  } else {
    const n = numbersFor(tale, rng), right = sumOf(tale.answer, n).value;
    const parts = placesOf(tale.uk).map(({ slot }) => ({ n: n[slot]!, emoji: tale.emoji?.[slot] ?? NO_PICTURE, extra: slot === tale.extra }));
    // the one who takes every number of the story: the sum with the number too many as well
    const tempting = tale.extra ? [right + n[tale.extra]!] : [];
    const options = choicesOf(right, tempting, rng);
    body = { id: tale.id, uk: tell(tale.uk, 'uk', n), ru: tell(tale.ru, 'ru', n), parts, example: exampleOf(tale.answer, n), trick: false, options, answer: options.indexOf(right) };
  }
  return { type: 'riddle', level, prompt: 't_riddle', hint: RIDDLE_HINT, body };
}

export function generate(level: number, rng: Rng): RiddleSpec {
  return riddleExample(level, pick(talesFor(level), rng), rng);
}

export const riddle: TaskModel<RiddleSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, i) => (i === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
