/**
 * The cloud ride of the Sky Islands (the customer's «да, начинай игры с движением в других мирах» of 2026-12-15): a green
 * star of addition or take away, once a day in this world, is answered on a small cloud in the open sky - the wind carries
 * her along it, she steers across to the one of three cloud arches that holds the answer and stays in it a moment. The
 * place and the way are here (pure); the drawing and the frame are ./ride-play.ts and the shared engine (../../game/motion/).
 *
 * Where: the empty sky south-west of the map, between the dragon island and the pier, looking away from every island
 * (ride.test.ts: none of them is in the frame). The sky has no draw call to spare, and the frame of the game is the sea of
 * clouds and the sky only, plus four calls of its own (a cloud, the arches, the numbers, the lines of wind). Nothing is taken
 * for a mistake: a wrong arch puffs away and the wind brings her softly back.
 */
import type { Course } from '../../game/motion/course';
import { CASTLE, ISLANDS } from './layout';

/** The middle of the cloud's start, and the direction of its way (from the castle outward). */
export const RIDE_AT = { x: ISLANDS.dragon.x, z: ISLANDS.pier.z } as const;
const OUT = { x: RIDE_AT.x - CASTLE.x, z: RIDE_AT.z - CASTLE.z }, LEN = Math.hypot(OUT.x, OUT.z);
export const RIDE_DIR = { x: OUT.x / LEN, z: OUT.z / LEN } as const;
/** m: the height of the cloud's top (the castle island's top). */
export const RIDE_TOP = 0;
export const RIDE_ROW = 10;

export const RIDE_COURSE: Course = {
  x: RIDE_AT.x, z: RIDE_AT.z, yaw: Math.atan2(RIDE_DIR.x, RIDE_DIR.z), way: 'drift', rowD: RIDE_ROW, gap: 3.0, open: 2.2,
  startD: 0.2, startA: 1.5, boundA: 4.6, backD: -2, fwdD: RIDE_ROW + 3, speed: 3.2,
  hold: 0.3, springTo: RIDE_ROW - 5, springS: 0.8, flow: 2.6, waitD: 3.2, dwellS: 0.8,
};

/** The arch and its number (./ride-play.ts draws them): m over the cloud to the top of the arch, the size of a number's card, the gap above the arch; ARCH_TOP is the top of the card. */
export const ARCH_H = 1.8, LABEL_SIZE = 1.6, LABEL_GAP = 0.1;
export const ARCH_TOP = ARCH_H + LABEL_GAP + LABEL_SIZE;

/** From behind her and a little above: the cloud runs on, the three arches across it with a number over each. */
export const VIEW = { look: { a: 0, d: 5.5 }, lookH: RIDE_TOP + 1.7, yaw: RIDE_COURSE.yaw + Math.PI, pitch: 0.04, dist: 4.0, cat: { a: 3, d: -0.5 } } as const;
