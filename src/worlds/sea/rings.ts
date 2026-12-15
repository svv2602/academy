/**
 * The bubble rings of the sea (the customer's «да, начинай игры с движением в других мирах» of 2026-12-15): a green star of
 * addition or take away, once a day in the sea, is answered by swimming - the current carries her on, she steers across
 * to the one of three rings of bubbles that holds the answer and stays in it a moment. The place and the way are here
 * (pure); the drawing and the frame are ./rings-play.ts and the shared engine (../../game/motion/).
 *
 * The arena lies clear of every resident, find, star, the ship and the castle (rings.test.ts); the corals, kelp and rocks
 * leave it free (./scenery.ts `inRings`). Nothing is taken for a mistake: a ring pops and the current brings her back.
 */
import type { Course } from '../../game/motion/course';

/** The place: the open water north of the middle, the current running to the south (+z) over level floor. */
export const RINGS_AT = { x: 6, z: -58 } as const;
export const RINGS_ROW = 10;
/** m over the floor she swims at in the game (a little over her usual swimming height: the rings hang at her height). */
export const RINGS_HEIGHT = 1.1;

export const RINGS_COURSE: Course = {
  x: RINGS_AT.x, z: RINGS_AT.z, yaw: 0, way: 'drift', rowD: RINGS_ROW, gap: 4.6, open: 3.4,
  startD: 0, startA: 2.3, boundA: 6.9, backD: -2, fwdD: RINGS_ROW + 3, speed: 3.2,
  hold: 0.3, springTo: RINGS_ROW - 5, springS: 0.8, flow: 2.2, waitD: 3.2, dwellS: 0.8,
};

/** Whether a world point lies in the arena with `margin` m round it (the scenery keeps off it). */
export function inRings(x: number, z: number, margin = 0): boolean {
  const c = RINGS_COURSE, dx = x - c.x, dz = z - c.z;
  return Math.abs(dx) <= c.boundA + 1 + margin && dz >= c.backD - 1 - margin && dz <= c.fwdD + 2 + margin;
}
