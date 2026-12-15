/**
 * The run after the stork in the reserve (the customer's «да, начинай игры с движением в других мирах» of 2026-12-15): the
 * green star of addition or take away, once a day, is answered by running on the grass west of the yard, between the forest and the polar land: three nests stand
 * in a row, each on a pole (a cart wheel with straw on top of a post, as the storks like), a number on each pole. The stork
 * flies ahead and circles over all three - it does not say which -, and sits in the nest she runs to when it is the right one;
 * a wrong nest is not harmed: the stork shakes its head and the number goes out. The pole and the wheel stand the whole year;
 * snow only dresses them in winter. This is the pure part: the place, the way, the view; the drawing and the frame are
 * ./stork-play.ts and the shared engine (../../game/motion/).
 */
import type { Course } from '../../game/motion/course';

/** The middle of the start line and the way's direction (to the west-north-west, away from the stork who lives on the shore). */
export const STORK_AT = { x: -35, z: 5 } as const;
export const STORK_YAW = 5.5;
export const NEST_ROW = 6;

export const STORK_COURSE: Course = {
  x: STORK_AT.x, z: STORK_AT.z, yaw: STORK_YAW, way: 'run', rowD: NEST_ROW, gap: 3.6, open: 2.4,
  startD: 2.8, startA: 1.8, boundA: 6.2, backD: -1.5, fwdD: NEST_ROW + 2, speed: 5.4, hold: 0.8, springTo: NEST_ROW - 3.2, springS: 0.55,
};

/** m: the pole's height to the wheel; the wheel's radius; the nest's straw on it. */
export const POLE_H = 2.3, WHEEL_R = 0.85, STRAW_H = 0.35;
export const NEST_TOP = POLE_H + STRAW_H;
/**
 * The number's card stands low on the pole, under the nest (so that the stork can fly over it): its middle height and size,
 * m. LABEL_TOP is the top of the card above the ground.
 */
export const CARD_Y = 1.15, LABEL_SIZE = 1.9;
export const LABEL_TOP = CARD_Y + LABEL_SIZE / 2;
/** The stork's circle over the nests: m up (its body, with a bob of BOB), the half-width of its sweep across and along, s a lap. */
export const STORK_FLY = { h: 4.0, across: 5.5, along: 1.0, lap: 7 } as const;
export const BOB = 0.15;
/** m of the stork under and over its body's height (its legs hang, its wings rise). */
export const STORK_UNDER = 0.6, STORK_OVER = 0.7;

/** From behind her and a little above: the three nests across the row, the stork flying over them. */
export const VIEW = { look: { a: 0, d: 1 }, lookH: 1.6, yaw: STORK_YAW + Math.PI, pitch: 0, dist: 4, cat: { a: 2.2, d: 0.6 } } as const;
