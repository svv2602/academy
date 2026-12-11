/** Take away: of `total` things the last `gone` fade out, how many are left? Up to four numbers around the rest. */
import { pick, randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import { THINGS, ladder, numberChoices, tilts, type Spec, type TaskModel } from './types';
import { isTens, roundTen, tensChoices, twoDigit } from './tens';

export interface SubBody {
  thing: string;
  total: number;
  /** How many of the things are gone: the last ones. */
  gone: number;
  /** One tilt per thing, `total` of them. */
  tilt: number[];
  options: number[];
  answer: number;
}
export type SubSpec = Spec<'sub', SubBody>;

/** The largest number of things of a level: 5, 8, 10, then 20; 100 on the levels of numbers to 100 (LEARN-44, ./tens.ts). */
export const MAX = (level: number) => (level === 1 ? 5 : level === 2 ? 8 : level === 3 ? 10 : isTens(level) ? 100 : 20);

/**
 * How many things and how many of them go (the ladder of docs/11-learning.md). Levels 1-3: of 3..5, 8, 10 things at
 * least one goes and one stays, so "1 - 1" never comes (LEARN-13). Level 4: up to 20 without crossing the ten -
 * of 11..19 at most the ones go (17 - 4). Level 5: of 11..18 more than the ones go, 2..9 of them (13 - 6). Levels 6-8:
 * numbers to 100 (`tens`).
 */
function numbers(level: number, rng: Rng): [number, number] {
  if (level === 4) { const total = randInt(11, 19, rng); return [total, randInt(1, total - 10, rng)]; }
  if (isTens(level)) return tens(level, rng);
  if (level >= 5) { const total = randInt(11, 18, rng); return [total, randInt(total - 9, 9, rng)]; }
  const total = randInt(3, MAX(level), rng);
  return [total, randInt(1, total - 1, rng)];
}

/**
 * The numbers of the levels of numbers to 100 (LEARN-44): 6 - round tens, at least one ten left (70 - 20); 7 - no ten
 * crossed: of a two-digit number at most its ones go (38 - 5), or round tens and a ten at least is left (56 - 20); 8 - of
 * a two-digit number more than its ones go, 2..9 of them, so a ten is broken (45 - 8).
 */
function tens(level: number, rng: Rng): [number, number] {
  if (level === 6) { const total = roundTen(2, 10, rng); return [total, roundTen(1, total / 10 - 1, rng)]; }
  if (level === 7) {
    if (rng() < 0.5) { const total = twoDigit(1, 9, 1, 9, rng); return [total, randInt(1, total % 10, rng)]; }
    const total = twoDigit(2, 9, 1, 9, rng);
    return [total, roundTen(1, Math.floor(total / 10) - 1, rng)];
  }
  const total = twoDigit(2, 9, 0, 8, rng);
  return [total, randInt((total % 10) + 1, 9, rng)];
}

export function generate(level: number, rng: Rng): SubSpec {
  const [total, gone] = numbers(level, rng);
  return example(level, total, gone, rng);
}

/**
 * The task "total - gone" of `level` for numbers already chosen: by the generator, or by the planner when it brings
 * back an example with a mistake (LEARN-11, src/game/planner.ts). The rest comes from `rng` in the generator's order.
 */
export function example(level: number, total: number, gone: number, rng: Rng): SubSpec {
  const thing = pick(THINGS, rng);
  const answer = total - gone;
  // numbers to 100 are strips and dots, not things: no tilts (LEARN-44)
  if (isTens(level)) {
    return {
      type: 'sub', level, prompt: 't_sub', cond: { key: 'cond_sub', vars: { a: total, b: gone } },
      hint: level === 8 ? ladder('h1_sub_tens', { key: 'h2_tens', steps: [{ do: 'takeTens' }] })
        : ladder('h1_sub', { key: 'h_left', steps: [{ do: 'countTens', which: 'left' }] }),
      body: { thing, total, gone, tilt: [], options: tensChoices(rng, answer, level), answer },
    };
  }
  const tilt = tilts(total, rng);
  return {
    type: 'sub', level, prompt: 't_sub', cond: { key: 'cond_sub', vars: { a: total, b: gone } },
    hint: level <= 3 ? ladder('h1_sub', { key: 'h_left', steps: [{ do: 'countAloud', which: 'left' }] })
      : level === 4 ? ladder('h1_sub', { key: 'h2_ten', steps: [{ do: 'countOn', which: 'left' }] })
      : ladder('h1_sub_cross', { key: 'h2_sub_cross', steps: [{ do: 'takeToTen' }] }),
    body: { thing, total, gone, tilt, options: numberChoices(rng, answer, level <= 3 ? 10 : 20), answer },
  };
}

export const sub: TaskModel<SubSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
