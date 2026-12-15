/**
 * The gates with a number (A5d, the customer's word of 2026-12-15 «динамичной и играбельной»): a green star of addition or
 * take away is answered by running - three gates stand in a row on level ground, each with a number, and the heroine runs
 * through the one that is the answer. This module is the pure part: the place, the numbers, the judging of a run. The
 * drawing and the frame are ./gates-play.ts.
 *
 * Nothing is taken for a mistake (a wrong gate springs her softly back); no time is asked.
 */
import { centres, run as motionRun, targetOf, toArena as motionToArena, toWorld as motionToWorld, type Course, type Spot } from '../../game/motion/course';
import { shuffle, slipOf, targetNumbers } from '../../game/motion/numbers';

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

/** The course of the gates in the shared engine (../../game/motion/): she runs. */
export const COURSE: Course = {
  x: ARENA.x, z: ARENA.z, yaw: 0, way: 'run', rowD: ROW_D, gap: GAP, open: OPEN,
  startD: START_D, boundA: BOUND_A, backD: BOUND_BACK, fwdD: BOUND_FWD, speed: RUN, hold: HOLD, springTo: SPRING_TO, springS: SPRING_S,
};

/** Where the three gates stand across the row: -GAP, 0, GAP. */
export const gateCentres = (): number[] => centres(COURSE);

export type { Spot };
export const toWorld = (s: Spot) => motionToWorld(COURSE, s);
export const toArena = (x: number, z: number): Spot => motionToArena(COURSE, x, z);

/** The gate whose opening holds `a`, -1 - none. */
export const gateOf = (a: number): number => targetOf(COURSE, a);

/** One step of her run through the gates (../../game/motion/course.ts `run`). */
export const run = (p: Spot, v: { a: number; d: number }, dt: number) => motionRun(COURSE, p, v, dt);

/** The numbers of a run: the answer and two others, in an order that tells nothing. */
export const gateNumbers = targetNumbers;
export { shuffle, slipOf };
