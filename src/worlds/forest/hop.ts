/**
 * The stumps of the forest's stream (the customer's «да, начинай игры с движением в других мирах» of 2026-12-15): a green star
 * of addition or take away, once a day in this world, is answered by hopping across the stream - she goes along its bank,
 * stays by the stump that holds the answer and hops onto it. The place and the way are here (pure); the drawing and the
 * frame are ./hop-play.ts and the shared engine (../../game/motion/, way `hop`).
 *
 * The arena is a straight reach of the stream in the quiet south between the grove and the Ash, found by the scan of
 * hop.test.ts: she stands on the near bank, three stumps stand in the water along the stream, a hop's length across. No tree or lantern
 * stands on the bank where she goes (hop.test.ts); nothing is taken for a mistake: a stump
 * sinks with a splash and she hops back to the bank.
 */
import type { Course } from '../../game/motion/course';
import { STREAM, STREAM_HALF } from './layout';
import { WATER_Y } from './terrain';

/** The stream's point the arena stands at: between the 4th and 5th of its points, this share along the stretch. */
const AT_SHARE = 0.229;
const A = STREAM[3], B = STREAM[4], LEN = Math.hypot(B.x - A.x, B.z - A.z);
const P = { x: A.x + (B.x - A.x) * AT_SHARE, z: A.z + (B.z - A.z) * AT_SHARE };
const T = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN };
/** The way across, from the south-east bank to the stream (the camera looks along it). */
const N = { x: -T.z, z: T.x };

export const HOP_ROW = 5;
/** m from the bank's edge where she stands to the stumps. */
export const HOP_REACH = 2.6;

export const HOP_COURSE: Course = {
  x: P.x - N.x * HOP_ROW, z: P.z - N.z * HOP_ROW, yaw: Math.atan2(N.x, N.z), way: 'hop', rowD: HOP_ROW, gap: 3.0, open: 2.0,
  startD: HOP_ROW - HOP_REACH, startA: 1.0, boundA: 4.6, backD: -1.5, fwdD: HOP_ROW + 1.5, speed: 3.2,
  hold: 0, springTo: HOP_ROW - HOP_REACH, springS: 0.8, waitD: HOP_REACH, dwellS: 0.6, hop: { s: 0.75, h: 0.9 },
};

/** m: the top of a stump over the world's zero (the water is at WATER_Y). */
export const STUMP_TOP = WATER_Y + 0.7;

/** The stump and its number (./hop-play.ts draws them): m over the stump's top to the top of the label. */
export const LABEL_SIZE = 1.7, LABEL_GAP = 0.5;
export const STUMP_LABEL_TOP = LABEL_GAP + LABEL_SIZE;

/** From behind her on the bank: the stumps across the stream, a number over each. */
export const VIEW = { look: { a: 0, d: 3.6 }, lookH: STUMP_TOP + 1.4, yaw: HOP_COURSE.yaw + Math.PI, pitch: 0.3, dist: 4.8, cat: { a: 3, d: -0.5 } } as const;

export const STREAM_BED_HALF = STREAM_HALF;
