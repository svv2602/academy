/**
 * The glaze slide of the Sweet Land (the customer's «да, начинай игры с движением в других мирах» of 2026-12-15): a green star
 * of addition or take away, once a day in this world, is answered by sliding - the icing slope carries her down, she steers
 * across to the one of three gingerbread arches that holds the answer and stays in it a moment. The place and the way are
 * here (pure); the drawing and the frame are ./slide-play.ts and the shared engine (../../game/motion/).
 *
 * The arena is the quiet meadow between the candy garden and the cake palace, clear of every resident, star, find, way and
 * the river (slide.test.ts); the sweets and flowers leave it free (./scenery.ts, ./life.ts `inSlide`). Nothing is taken for
 * a mistake: an arch crumbles into sugar and the slope brings her softly back.
 */
import type { Course } from '../../game/motion/course';

export const SLIDE_AT = { x: -12, z: -54 } as const;
export const SLIDE_ROW = 10;
/** m the slope's top stands over the floor at the way's back end; it falls evenly to the floor at its far end. */
export const SLIDE_TOP = 5.5;

export const SLIDE_COURSE: Course = {
  x: SLIDE_AT.x, z: SLIDE_AT.z, yaw: 0, way: 'drift', rowD: SLIDE_ROW, gap: 4.0, open: 3.0,
  startD: 0.2, startA: 2.0, boundA: 5.9, backD: -2, fwdD: SLIDE_ROW + 3, speed: 3.2,
  hold: 0.3, springTo: SLIDE_ROW - 5, springS: 0.8, flow: 2.6, waitD: 3.2, dwellS: 0.8,
};

/** m the slope stands over the floor at `d` along the way. */
export function slideHeight(d: number, c: Course = SLIDE_COURSE): number {
  const k = Math.min(1, Math.max(0, (d - c.backD) / (c.fwdD - c.backD)));
  return SLIDE_TOP * (1 - k);
}

/** Whether a world point lies in the arena with `margin` m round it (the scenery keeps off it). */
export function inSlide(x: number, z: number, margin = 0): boolean {
  const c = SLIDE_COURSE, dx = x - c.x, dz = z - c.z;
  return Math.abs(dx) <= c.boundA + 1 + margin && dz >= c.backD - 1 - margin && dz <= c.fwdD + 2 + margin;
}

/** The arch and its number (./slide-play.ts draws them): m over the arch's foot to the top of the label. */
export const ARCH_H = 2.75, LABEL_SIZE = 1.7;
export const ARCH_TOP = ARCH_H + 0.45 + LABEL_SIZE;

/** From behind and above the slope: she slides down it, the three arches across the middle, the number over each. */
export const VIEW = { look: { a: 0, d: 5.0 }, lookH: slideHeight(5.0) + 2.2, yaw: Math.PI, pitch: 0.3, dist: 4.6, cat: { a: 3, d: -0.5 } } as const;
