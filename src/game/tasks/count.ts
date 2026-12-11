/**
 * Count the things: how many are there? Levels 1-3: up to 10, the answer picked from the numbers 1..10. Levels 4-5
 * (LEARN-05, the ladder of docs/11-learning.md): 11-15 and 16-20 things, shown in ten frames, the answer picked from up
 * to four numbers around it within 0..20. Levels 6-8 (LEARN-44): numbers to 100 as strips of ten and dots of one.
 */
import { pick, randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { Key } from '../../ui/strings';
import { THINGS, ladder, numberChoices, tilts, type Spec, type TaskModel } from './types';
import { isTens, tensChoices } from './tens';

export interface CountBody {
  thing: string;
  n: number;
  /** One tilt per thing, degrees. */
  tilt: number[];
  options: number[];
  answer: number;
  /**
   * Numbers to 100 (LEARN-44): how many strips of ten are drawn; the rest of `n` are dots of one - ten and more of
   * them on level 8, a ten to be gathered from the dots (2 strips and 14 dots: 34). Absent below level 6.
   */
  tens?: number;
}
export type CountSpec = Spec<'count', CountBody>;

export const OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** The fewest and the most things of a level, 1-5 (levels 6-8 draw strips and dots, `tens`). */
export const RANGE = (level: number): [number, number] =>
  (level === 1 ? [3, 6] : level === 2 ? [5, 9] : level === 3 ? [7, 10] : level === 4 ? [11, 15] : [16, 20]);
/** The things the bank asks to count by name ("Скільки тут яблук?", R37): the mushroom and the cherry have no clip. */
export const ITEM: Record<string, string | undefined> = {
  '🌸': 'flower', '🦋': 'butterfly', '🍓': 'strawberry', '⭐': 'star', '🐞': 'ladybug', '🍎': 'apple', '🌼': 'flower', '🐟': 'fish',
};
/** The largest answer of the ladder. */
export const TOP = 20;

/**
 * The strips and the dots of the levels of numbers to 100 (LEARN-44): 6 - round tens, strips only (30); 7 - strips and
 * up to nine dots (34); 8 - ten to nineteen dots beside the strips, one ten of them to gather (2 strips and 14 dots: 34).
 */
function tens(level: number, rng: Rng): { n: number; tens: number } {
  if (level === 6) { const t = randInt(2, 10, rng); return { n: 10 * t, tens: t }; }
  if (level === 7) { const t = randInt(1, 9, rng); return { n: 10 * t + randInt(1, 9, rng), tens: t }; }
  const t = randInt(1, 8, rng), dots = randInt(10, 19, rng);
  return { n: 10 * t + dots, tens: t };
}

export function generate(level: number, rng: Rng): CountSpec {
  if (isTens(level)) {
    const { n, tens: t } = tens(level, rng), thing = pick(THINGS, rng);
    return {
      type: 'count', level, prompt: 't_count',
      hint: ladder('h1_tens', { key: 'h2_tens', steps: [{ do: 'countTens', which: 'all' }] }),
      body: { thing, n, tilt: [], options: tensChoices(rng, n, level), answer: n, tens: t },
    };
  }
  const n = randInt(...RANGE(level), rng);
  const thing = pick(THINGS, rng), item = ITEM[thing];
  const tilt = tilts(n, rng);
  // levels 1-3 keep their ten buttons and draw nothing more, so one seed still gives the tasks of before
  const options = level <= 3 ? [...OPTIONS] : numberChoices(rng, n, TOP);
  return {
    type: 'count', level, prompt: 't_count', cond: item ? { key: `cond_count_${item}` as Key } : undefined,
    hint: level <= 3 ? ladder('h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] })
      : ladder('h1_ten', { key: 'h2_ten', steps: [{ do: 'countOn', which: 'all' }] }),
    body: { thing, n, tilt, options, answer: n },
  };
}

export const count: TaskModel<CountSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
