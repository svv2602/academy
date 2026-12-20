/**
 * "How many? - let's count!" in English (Season 2, step 2, part D1): the task of "count" with 1-5 things - the numbers
 * the book has recorded (wordbook §1: one…five) - its answers the digits 1-5. The question and the hint are the cat's
 * recorded lines of "count" (no new line: the lead's decision 2026-11-27); every number is said in English: a thing
 * tapped, the count of the hint, the answer given (./../taskviews/en_count.ts).
 * Step 3 (docs/18, LEARN-22): on level 5 of the English words up to 20 - 11-20 things in frames of ten, as "count" on its
 * top levels, the answer one of four numbers around it; every number said by Pip (`en_n_<n>`, Zephyr; 2026-12-20).
 */
import { pick, randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { WordId } from '../../s2/types';
import { THINGS, ladder, numberChoices, tilts, type Spec, type TaskModel } from './types';
import type { CountBody } from './count';

export type EnCountSpec = Spec<'en_count', CountBody>;

/** The numbers said in English, 1-5 (the words of the book). */
export const EN_NUMBERS = ['one', 'two', 'three', 'four', 'five'] as const satisfies readonly WordId[];
export const TOP = EN_NUMBERS.length;
/** The most things counted, on level 5. */
export const TOP_20 = 20;
/**
 * The clip of number `n`: `en_n_<n>` in Pip's voice (Zephyr) for 1-20 (the customer 2026-12-20: the numbers re-recorded in
 * his voice; the book's words one…five keep their own clips); null outside 1..20.
 */
export const numberClip = (n: number): string | null => (Number.isInteger(n) && n >= 1 && n <= TOP_20 ? `en_n_${n}` : null);
/** The fewest and the most things of a level: up to five, and on level 5 up to twenty. */
export const RANGE = (level: number): [number, number] => (level <= 1 ? [1, 3] : level === 2 ? [2, 4] : level <= 4 ? [3, 5] : [11, TOP_20]);
export const OPTIONS = [1, 2, 3, 4, 5];

export function generate(level: number, rng: Rng): EnCountSpec {
  const n = randInt(...RANGE(level), rng);
  const thing = pick(THINGS, rng);
  const tilt = tilts(n, rng);
  // levels 1-4 keep their five buttons and draw nothing more: one seed still gives the tasks of before
  const options = level <= 4 ? [...OPTIONS] : numberChoices(rng, n, TOP_20);
  return {
    type: 'en_count', level, prompt: 't_count',
    hint: ladder('h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] }),
    body: { thing, n, tilt, options, answer: n },
  };
}

export const en_count: TaskModel<EnCountSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
