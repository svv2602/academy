/**
 * The gates with a number (A5d, the customer's word of 2026-12-15 «динамичной и играбельной»): a green star of addition or
 * take away is answered by running - three gates stand in a row on level ground, each with a number, and the heroine runs
 * through the one that is the answer. This module is the pure part: the place, the numbers, the judging of a run. The
 * drawing and the frame are ./gates-play.ts.
 *
 * Nothing is taken for a mistake (a wrong gate springs her softly back); no time is asked.
 */
import type { Rng } from '../../core/rng';
import { isTens } from '../../game/tasks/tens';

/** The place of the arena: level meadow near the first world's start, clear of trees, the pond, rocks and places (gates.test.ts). The row runs along +z from `z`. */
export const ARENA = { x: 20, z: 14 } as const;
/** m from her start to the row of gates; between the centres of two gates; the opening of a gate (between its posts). */
export const ROW_D = 7, GAP = 3.6, OPEN = 2.4;
/** m her start is behind the arena's origin line, the bounds she may run in: across (± from the middle), back and forward. */
export const START_D = 1.4, BOUND_A = 6.2, BOUND_BACK = -1.5, BOUND_FWD = ROW_D + 2;
/** m/s she runs at (the game's own run, ../../core/tuning). */
export const RUN = 5.4;
/** m the row holds her off before the posts, and how far a wrong gate springs her back. */
export const HOLD = 0.3, SPRING_TO = ROW_D - 3.2;
/** s the spring lasts; the gate wobbles as long. */
export const SPRING_S = 0.55;

/** Where the three gates stand across the row: -GAP, 0, GAP. */
export const gateCentres = (): number[] => [-GAP, 0, GAP];

/** A place in the arena: `a` across (to the right of the way from the camera), `d` along the row's way. */
export interface Spot { a: number; d: number }
export const toWorld = (s: Spot) => ({ x: ARENA.x + s.a, z: ARENA.z + s.d });
export const toArena = (x: number, z: number): Spot => ({ a: x - ARENA.x, d: z - ARENA.z });

/** The gate whose opening holds `a` (inside its posts with the posts' width kept clear), -1 - none. */
export function gateOf(a: number): number {
  const c = gateCentres();
  for (let i = 0; i < c.length; i++) if (Math.abs(a - c[i]) < OPEN / 2 - 0.15) return i;
  return -1;
}

/**
 * One step of her run: from `p` by `v` (m/s, in arena axes) for `dt`: kept in the bounds, and held off the row of gates
 * except in an opening. `through` - the gate she has run into this step (its opening, past the row), else -1.
 */
export function run(p: Spot, v: { a: number; d: number }, dt: number): { to: Spot; through: number } {
  let a = Math.max(-BOUND_A, Math.min(BOUND_A, p.a + v.a * dt)), d = Math.max(BOUND_BACK, Math.min(BOUND_FWD, p.d + v.d * dt));
  let through = -1;
  if (d > ROW_D - HOLD) {
    const g = gateOf(a);
    if (g < 0) {
      // the posts and the wall between the gates: along the row she slides, she does not go through
      d = Math.min(d, ROW_D - HOLD);
      if (p.d > ROW_D - HOLD) d = p.d;     // already past it (the spring has her back, a gate she may stand in)
    } else if (d >= ROW_D) through = g;
  }
  return { to: { a, d }, through };
}

/** The numbers of a run: the answer and two others, in an order that tells nothing. */
export function gateNumbers(answer: number, slip: number | null, level: number, rng: Rng, pool: readonly number[] = []): number[] {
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
