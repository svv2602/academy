/**
 * The run after the stork in the reserve (the customer's «да, начинай игры с движением в других мирах» of 2026-12-15): the
 * green star of addition or take away, once a day, is answered by running on the grass west of the yard, between the forest and the polar land: three nests stand
 * in a row, each on a pole (a cart wheel with straw on top of a post, as the storks like), a number under each. The stork
 * flies ahead and circles over all three - it does not say which -, and sits in the nest she runs to when it is the right one;
 * a wrong nest is not harmed: the stork shakes its head and the number goes out. The pole and the wheel stand the whole year;
 * snow only dresses them in winter. This is the pure part: the place, the way, the view; the drawing and the frame are
 * ./stork-play.ts and the shared engine (../../game/motion/).
 */
import type { Course } from '../../game/motion/course';

/** The middle of the start line and the way's direction (to the west-north-west, away from the stork who lives on the shore). */
export const STORK_AT = { x: -35, z: 5 } as const;
export const STORK_YAW = 5.5;
export const NEST_ROW = 9;

export const STORK_COURSE: Course = {
  x: STORK_AT.x, z: STORK_AT.z, yaw: STORK_YAW, way: 'run', rowD: NEST_ROW, gap: 3.6, open: 2.4,
  startD: 1.4, boundA: 6.2, backD: -1.5, fwdD: NEST_ROW + 2, speed: 5.4, hold: 0.4, springTo: NEST_ROW - 3.2, springS: 0.55,
};

/** m: the pole's height to the wheel; the wheel's radius; the nest's straw on it; the card of a number and the gap under it. */
export const POLE_H = 1.9, WHEEL_R = 0.85, STRAW_H = 0.35;
export const NEST_TOP = POLE_H + STRAW_H;
export const LABEL_SIZE = 1.5, LABEL_GAP = 0.15;
/** m above the ground to the top of the number's card: the numbers stand low, on posts, the stork flies over them. */
export const LABEL_TOP = LABEL_GAP + LABEL_SIZE;
/** The stork's circle over the nests: m up, the half-width of its sweep across and along, s a lap. */
export const STORK_FLY = { h: 4.0, across: 6.5, along: 2.2, lap: 7 } as const;

/** From behind her and a little above: the three nests across the row, the stork flying over them. */
export const VIEW = { look: { a: 0, d: 3 }, lookH: 1.2, yaw: STORK_YAW + Math.PI, pitch: 0.04, dist: 6.5, cat: { a: 2.2, d: 0.6 } } as const;
