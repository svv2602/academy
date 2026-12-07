/**
 * Gromykhalo's first flight (the pilot of a story, the customer's word of 2026-12-07 ≈14:10: «тексты - ок, облачко - 3,
 * После полёта дракон остаётся у края — ок»): the places and the course, pure (the scene: ./flight-play.ts).
 *
 * The dragon who said «don't look down» and ended his chain «I'll sit away from the edge» flies, once she helps him: she
 * picks one of three little clouds off the edge of his island, walks with him to the edge, says «you can do it» -
 * and he flies to the cloud by himself. No task: no wrong answer, no timer, no stars, no skill. After it he lives by the
 * edge (FLOWN_HOME) and his word of a meeting again is of the flight.
 */
import { ISLANDS } from './layout';

export interface Spot { x: number; z: number }
const D = ISLANDS.dragon;
/**
 * rad (atan2(dx, dz) from the island's middle): the edge of the flight - off the bridge to the castle (1.57), the nook's
 * way (-1.22) and the islet's deck (2.79), the one way from his place to it clear of the trees and the hiding bushes
 * (./flight.test.ts).
 */
export const FLIGHT_DIR = 0.7;
const along = (r: number, side = 0): Spot => ({ x: D.x + Math.sin(FLIGHT_DIR) * r + Math.cos(FLIGHT_DIR) * side, z: D.z + Math.cos(FLIGHT_DIR) * r - Math.sin(FLIGHT_DIR) * side });
/** Where she stands at the edge with him (inside the cloud rail at r - 0.3), and where he stands beside her. */
export const EDGE = along(D.r - 1.6, -1.2), EDGE_DRAGON = along(D.r - 2.2, 1.6);
/** Where he lives after his flight: nearer the edge than before (his chain's place is the island's middle + (3, 2.5)), facing out. */
export const FLOWN_HOME = along(D.r - 4.2, 2);
export const FLOWN_HEADING = FLIGHT_DIR;
/** His chain's place (./index.ts FRIENDS: the island's middle + (3, 2.5)). */
export const DRAGON_HOME: Spot = { x: D.x + 3, z: D.z + 2.5 };
/**
 * Where the action button «☁️ Допоможи Громихалу» is, a little cloud over it: on his way to the edge, out of the reach of
 * his talk (4.2 m round him) - the later spot of a frame wins (src/game/player.ts spotInReach), and his talk stays his
 * for every replay; HELP_R its reach.
 */
export const HELP_AT: Spot = (() => {
  const dx = EDGE_DRAGON.x - DRAGON_HOME.x, dz = EDGE_DRAGON.z - DRAGON_HOME.z, d = Math.hypot(dx, dz);
  return { x: DRAGON_HOME.x + (dx / d) * 6, z: DRAGON_HOME.z + (dz / d) * 6 };
})();
export const HELP_R = 1.8, TALK_R = 4.2;
/** The three little clouds she picks from, near, middle and far off the edge (m from the island's middle, and aside). */
export const CLOUDS: readonly Spot[] = [along(D.r + 3, -4), along(D.r + 6.5, 1), along(D.r + 10, 5.5)];
/** Where the cloud she picked comes to: just off the rail, before the edge - his flight's end. */
export const LANDING = along(D.r + 2.6, 1.6);
/** m over the island's top: the clouds float at this height (the edge is the island's top). */
export const CLOUD_Y = 0.2;
/** m: how near the edge she counts as there with him; how far from the island's middle the scene is given up (off it). */
export const AT_EDGE = 3, GIVE_UP = D.r + 4;
/** s of game time: the picked cloud's glide in, his walk's pace (m/s), his flight, the cloud's way back with him. */
export const GLIDE_S = 1.6, WALK_SPEED = 1.8, FLIGHT_S = 2.6, BACK_S = 2.2;
/** m: the top of his flight's arc over the straight line. */
export const ARC = 2.6;

/** The course of the scene. */
export type Phase = 'idle' | 'ask' | 'pick' | 'edge' | 'cheer' | 'flight' | 'landed' | 'back' | 'done';

/** A point of his flight at u (0..1) from `a` to `b`, the arc's top ARC over the line: x, y over the top, z. */
export function arcAt(a: Spot, b: Spot, u: number): { x: number; y: number; z: number } {
  const k = Math.min(1, Math.max(0, u));
  return { x: a.x + (b.x - a.x) * k, y: 4 * ARC * k * (1 - k), z: a.z + (b.z - a.z) * k };
}

/** Whether the scene is given up: she walked off the island (or far from it) while it waited on her. */
export const givenUp = (phase: Phase, at: Spot) => (phase === 'ask' || phase === 'pick' || phase === 'edge') && Math.hypot(at.x - D.x, at.z - D.z) > GIVE_UP;

/** Of the three clouds, the one a tap at the pixel distances `dist` picks (within `reach` px), nearest first; -1 - none. */
export function pickCloud(dist: readonly number[], reach: number): number {
  let best = -1;
  dist.forEach((d, i) => { if (d <= reach && (best < 0 || d < dist[best])) best = i; });
  return best;
}
