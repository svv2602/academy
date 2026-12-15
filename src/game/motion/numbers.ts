/**
 * The numbers on the targets of a game of motion (the gates of the first world, the rings of the sea, ...): the answer and
 * two others, in an order that tells nothing. Pure; no world or resident is named here (shared-code.test.ts).
 */
import type { Rng } from '../../core/rng';
import { isTens } from '../tasks/tens';

/** The numbers of a game: the answer and two others, the answer not to be guessed by its place or its size. */
export function targetNumbers(answer: number, slip: number | null, level: number, rng: Rng, pool: readonly number[] = []): number[] {
  const cap = isTens(level) ? 100 : level === 1 ? 5 : level === 2 ? 8 : level === 3 ? 10 : 20;
  let others: number[];
  if (isTens(level)) {
    // numbers to 100: the panel's own choices around the answer (round tens or the ones next to it)
    const lower = pool.filter((n) => n < answer && n >= 0).sort((x, y) => y - x), upper = pool.filter((n) => n > answer).sort((x, y) => x - y);
    const kinds: number[][] = [];
    if (lower.length && upper.length) kinds.push([lower[0], upper[0]]);
    if (upper.length >= 2) kinds.push([upper[0], upper[1]]);
    if (lower.length >= 2) kinds.push([lower[0], lower[1]]);
    others = kinds.length ? kinds[Math.floor(rng() * kinds.length)] : [answer + 10, Math.max(0, answer - 10)];
  } else {
    // a pair of the neighbours - the answer is sometimes the middle one, sometimes the lowest, sometimes the highest
    const ok = (n: number) => n >= 0 && n <= cap + 1;
    const pairs = ([[-1, 1], [1, 2], [-2, -1]] as const).map(([p, q]) => [answer + p, answer + q]).filter(([p, q]) => ok(p) && ok(q));
    const pair = pairs.length ? pairs[Math.floor(rng() * pairs.length)] : [answer + 1, answer + 2];
    others = [...pair];
    // sometimes one of them is the usual slip (the other sign), when it lies in her numbers
    if (slip !== null && slip !== answer && ok(slip) && !others.includes(slip) && rng() < 0.4) others[Math.floor(rng() * 2)] = slip;
  }
  return shuffle([answer, ...others], rng);
}

/** The order of `list` mixed by `rng` (a copy). */
export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** What the usual wrong answer to `a ± b` is: the other sign's, when it is a number she knows. */
export const slipOf = (type: 'add' | 'sub', a: number, b: number): number | null => (type === 'add' ? (a - b > 0 ? a - b : null) : a + b);
