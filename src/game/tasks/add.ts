/** Add two groups of the same thing: a + b = ? The answer is picked from up to four numbers around the sum. */
import { pick, randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import { THINGS, ladder, numberChoices, tilts, type Spec, type TaskModel } from './types';
import { isTens, roundTen, tensChoices, twoDigit } from './tens';

export interface AddBody {
  thing: string;
  a: number;
  b: number;
  /** One tilt per thing: the `a` things of the first group, then the `b` of the second. */
  tilt: number[];
  options: number[];
  answer: number;
}
export type AddSpec = Spec<'add', AddBody>;

/** The largest sum of a level: 5, 8, 10, then 20; 100 on the levels of numbers to 100 (LEARN-44, ./tens.ts). */
export const MAX = (level: number) => (level === 1 ? 5 : level === 2 ? 8 : level === 3 ? 10 : isTens(level) ? 100 : 20);

/**
 * The two numbers of a level (the ladder of docs/11-learning.md). Levels 1-3: a + b up to 5, 8, 10; from level 2 never
 * 1 + 1 (LEARN-13: such a pair is drawn again, so every other pair keeps the draws of before). Level 4: up to 20 without
 * crossing the ten - a ten and some (10..18) plus a one-digit number whose ones still fit (12 + 5). Level 5: two
 * one-digit numbers that cross the ten (8 + 5), the sum 11..18. Levels 6-8: numbers to 100 (`tens`).
 */
function numbers(level: number, rng: Rng): [number, number] {
  if (level === 4) { const a = randInt(10, 18, rng); return [a, randInt(1, 19 - a, rng)]; }
  if (isTens(level)) return tens(level, rng);
  if (level >= 5) { const a = randInt(2, 9, rng); return [a, randInt(11 - a, 9, rng)]; }
  const max = MAX(level);
  for (;;) {
    const a = randInt(1, max - 1, rng), b = randInt(1, max - a, rng);
    if (level < 2 || a !== 1 || b !== 1) return [a, b];
  }
}

/**
 * The two numbers of the levels of numbers to 100 (LEARN-44): 6 - two round tens, the sum up to 100 (30 + 40); 7 - no
 * ten crossed: a two-digit number and ones that still fit in its ten (34 + 5), or a round ten (34 + 20), the sum up to
 * 99; 8 - a two-digit number and ones that cross its ten (38 + 7), the sum up to 98.
 */
function tens(level: number, rng: Rng): [number, number] {
  if (level === 6) { const a = roundTen(1, 9, rng); return [a, roundTen(1, 10 - a / 10, rng)]; }
  if (level === 7) {
    if (rng() < 0.5) { const a = twoDigit(1, 9, 1, 8, rng); return [a, randInt(1, 9 - (a % 10), rng)]; }
    const a = twoDigit(1, 8, 1, 9, rng);
    return [a, roundTen(1, 9 - Math.floor(a / 10), rng)];
  }
  const a = twoDigit(1, 8, 2, 9, rng);
  return [a, randInt(11 - (a % 10), 9, rng)];
}

export function generate(level: number, rng: Rng): AddSpec {
  const [a, b] = numbers(level, rng);
  return example(level, a, b, rng);
}

/**
 * The task "a + b" of `level` for numbers already chosen: by the generator, or by the planner when it brings back an
 * example with a mistake (LEARN-11, src/game/planner.ts). The rest - the things, their tilts, the choices - comes from
 * `rng` in the order the generator always drew it, so one seed still builds the same task.
 */
export function example(level: number, a: number, b: number, rng: Rng): AddSpec {
  const thing = pick(THINGS, rng);
  const answer = a + b;
  // numbers to 100 are strips and dots, not things: no tilts (LEARN-44)
  if (isTens(level)) {
    return {
      type: 'add', level, prompt: 't_add', cond: { key: 'cond_add', vars: { a, b } },
      hint: level === 8 ? ladder('h1_add_tens', { key: 'h2_tens', steps: [{ do: 'fillTens' }] })
        : ladder('h1_tens', { key: 'h2_tens', steps: [{ do: 'countTens', which: 'all' }] }),
      body: { thing, a, b, tilt: [], options: tensChoices(rng, answer, level), answer },
    };
  }
  const tilt = tilts(a + b, rng);
  return {
    type: 'add', level, prompt: 't_add', cond: { key: 'cond_add', vars: { a, b } },
    hint: level <= 3 ? ladder('h1_add', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] })
      : level === 4 ? ladder('h1_ten', { key: 'h2_ten', steps: [{ do: 'countOn', which: 'all' }] })
      : ladder('h1_add_cross', { key: 'h2_add_cross', steps: [{ do: 'fillTen' }] }),
    body: { thing, a, b, tilt, options: numberChoices(rng, answer, level <= 3 ? 10 : 20), answer },
  };
}

export const add: TaskModel<AddSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
