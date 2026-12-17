/**
 * The jelly trampoline of the Sweet Land (the customer's word of 2026-12-17: games like the catch-up in the other worlds,
 * «что дальше или выше прыгнет»): a big raspberry jelly on the meadow, three sweets hanging over it at three heights. She
 * jumps on it; a jump pressed near the moment she touches the jelly throws her higher the next time, a jump not pressed
 * only bounces her softly lower. No task, no timer, nothing to lose: she may leave at any moment and play again.
 *
 * Here: the place, the shape, the rules of the bounce (pure), the day's mark. The scene is ./jelly-play.ts.
 */
import { GRAVITY } from '../../core/tuning';
import type { Save } from '../../core/save';
import { handsAt, jumpApex } from '../../game/collections';

/** The middle of the jelly: the meadow north-east of the spawn, in sight of it, off the ways, the stars, the finds and the residents (./jelly.test.ts). */
export const JELLY_AT = { x: 58.5, z: -9.5 } as const;
/** m: the jelly's radius at the ground and the width of its sloping rim; m: its height in the middle over its lowest ground. */
export const JELLY = { r: 3.6, rim: 1.3, rise: 0.5 } as const;

/** m up from the jelly's top to the middle of each sweet, in the order of the levels that reach it; the sweet's side-step from the middle (m, rad), its colour and its size (the highest is the biggest). */
export const SWEETS = [
  { h: 3.45, off: 1.0, turn: 0.4, tint: '#ff4fa3', size: 1.6 },
  { h: 4.3, off: 1.1, turn: 2.5, tint: '#16d68a', size: 1.8 },
  { h: 5.4, off: 0.9, turn: 4.6, tint: '#ffb400', size: 2.2 },
] as const;
/** m: a sweet is touched this near across (a little more than a find's: she steers in the air). */
export const SWEET_R = 1.3;

/** The speed up (m/s) of the bounce at each level: 1 - soft, 4 - the highest, that reaches the highest sweet. */
export const LEVEL_SPEED = [0, 4.6, 7.2, 9.0, 11.0] as const;
export const TOP_LEVEL = LEVEL_SPEED.length - 1;
/** s: a jump pressed this long before she touches the jelly - or just as she does - is «near the moment». Generous: she is six. */
export const PRESS_WINDOW = 0.5;

/** m she rises over the jelly's top at a level, feet. */
export const peakAt = (level: number): number => jumpApex(LEVEL_SPEED[level], GRAVITY);
/** m: a sweet is touched with its middle this far over her hands too (the sweet has a size). */
export const SWEET_SLACK = 0.3;
/** m over the jelly's top a sweet's middle may hang to be touched at the top of a hop of a level. */
export const reachAt = (level: number): number => handsAt(peakAt(level), 1) + SWEET_SLACK;

/** The jelly's height over its base at `d` m from its middle: the flat top inside, a slope down to the ground at the rim. */
export function profile(d: number): number {
  if (d >= JELLY.r) return 0;
  const k = Math.min(1, (JELLY.r - d) / JELLY.rim);
  return JELLY.rise * Math.sin((k * Math.PI) / 2);
}

/** Whether (x, z) is on the jelly's meadow with `margin` m round it (the sweets and flowers keep off it). */
export function inJelly(x: number, z: number, margin = 0): boolean {
  return Math.hypot(x - JELLY_AT.x, z - JELLY_AT.z) <= JELLY.r + margin;
}

/** What the jelly does with a landing: the level after it, and whether the jump was pressed near the moment. */
export function landed(level: number, since: number): { level: number; good: boolean } {
  const good = since <= PRESS_WINDOW;
  return { good, level: good ? Math.min(TOP_LEVEL, level + 1) : Math.max(1, level - 1) };
}

/** Seconds until her feet at `y` going up at `vy` (m/s) meet the top `top` again; 0 if she is under it already. */
export function timeToTouch(y: number, vy: number, top: number): number {
  const disc = vy * vy + 2 * GRAVITY * (y - top);
  return disc < 0 ? 0 : Math.max(0, (vy + Math.sqrt(disc)) / GRAVITY);
}

/** The stars of the first top sweet of `day`; 0 - given already, or the clock turned back (the catch-up's rule). */
export function jellyReward(s: Pick<Save, 'jelly'>, day: string): number {
  const m = s.jelly ?? {};
  s.jelly = { ...m, played: true };
  if (m.paid !== undefined && m.paid >= day) return 0;
  s.jelly.paid = day;
  return 3;
}

/** Whether the cat still asks by itself: never played, not asked this day, a first request of a resident done. */
export function jellyAsks(s: Pick<Save, 'jelly'>, day: string, helped: boolean): boolean {
  const m = s.jelly;
  return helped && !m?.played && !(m?.asked !== undefined && m.asked >= day);
}

/** The walkthrough's lever (`__game.jelly`, ?debug only): the game never pulls it. Held: no card. */
export const jellyState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };
