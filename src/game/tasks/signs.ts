/**
 * The signs (LEARN-09): two numbers up to 20 and the empty place between them; the child puts the sign `>`, `<` or `=`.
 * Level 5 of comparing (the ladder of docs/11-learning.md), and its 6-8 up to 100 (LEARN-44, `tens`); the type is the
 * same on every level, the skill plays it from its 5 on (`BY_LEVEL` of `tasks/index.ts`). Equal numbers come up.
 */
import { pick, randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import { THINGS, ladder, type Spec, type TaskModel } from './types';
import { isTens, roundTen, twoDigit } from './tens';

/** The sign between two numbers, as the child puts it: the open side faces the larger number. */
export type Sign = '>' | '<' | '=';
/** The three sign buttons, always in this order. */
export const SIGNS: readonly Sign[] = ['>', '<', '='];
export interface SignsBody {
  /** The two numbers, left and right of the empty place of the sign. */
  a: number;
  b: number;
  /** What the hint lays the numbers out as: one thing for both. */
  thing: string;
  options: readonly Sign[];
  answer: Sign;
}
export type SignsSpec = Spec<'signs', SignsBody>;

/** The largest number of the signs (up to 20, as level 4 of comparing), and how often the two numbers are the same. */
export const SIGNS_MAX = 20, SAME = 0.25;
export const signOf = (a: number, b: number): Sign => (a > b ? '>' : a < b ? '<' : '=');

/**
 * The two numbers of the levels of numbers to 100 (LEARN-44), the same in a quarter of the tasks: 6 - round tens (30 and
 * 70); 7 - two-digit numbers of other tens, the tens decide (34 and 52); 8 - the tens alike, the ones decide (37 and 34),
 * or the digits swapped (34 and 43) - the place of a digit is what it is worth.
 */
function tens(level: number, rng: Rng): [number, number] {
  if (level === 6) { const a = roundTen(1, 10, rng); if (rng() < SAME) return [a, a]; let b = roundTen(1, 9, rng); if (b >= a) b += 10; return [a, b]; }
  if (level === 7) {
    const a = twoDigit(1, 9, 1, 9, rng);
    if (rng() < SAME) return [a, a];
    let t = randInt(1, 8, rng); if (t >= Math.floor(a / 10)) t++;
    return [a, 10 * t + randInt(1, 9, rng)];
  }
  const a = twoDigit(1, 9, 1, 9, rng);
  if (rng() < SAME) return [a, a];
  const tn = Math.floor(a / 10), u = a % 10;
  if (u !== tn && rng() < 0.5) return [a, 10 * u + tn];                // the digits swapped
  let v = randInt(0, 8, rng); if (v >= u) v++;
  return [a, 10 * tn + v];
}

export function generate(level: number, rng: Rng): SignsSpec {
  if (isTens(level)) {
    const [a, b] = tens(level, rng), thing = pick(THINGS, rng);
    return {
      type: 'signs', level, prompt: 't_signs',
      // Rung 2: both numbers as strips and dots, the tens matched first, then the ones (LEARN-44)
      hint: ladder('h1_signs', { key: 'h2_signs_tens', steps: [{ do: 'compareTens' }] }),
      body: { a, b, thing, options: SIGNS, answer: signOf(a, b) },
    };
  }
  const a = randInt(1, SIGNS_MAX, rng);
  // Equal numbers come up (the sign "="), otherwise the second is any other number of 1..20.
  let b = a;
  if (rng() >= SAME) { b = randInt(1, SIGNS_MAX - 1, rng); if (b >= a) b++; }
  const thing = pick(THINGS, rng);
  return {
    type: 'signs', level, prompt: 't_signs',
    // Rung 2 (R13: "the hint shows both numbers as things"): both numbers in ten frames, matched in pairs.
    hint: ladder('h1_signs', { key: 'h2_signs', steps: [{ do: 'pairUp' }] }),
    body: { a, b, thing, options: SIGNS, answer: signOf(a, b) },
  };
}

export const signs: TaskModel<SignsSpec, null, Sign> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
