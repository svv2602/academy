/**
 * The short adventure of a golden star (Season 2, step 3; PLAY-34 as docs/18 adds to it; the customer's word of
 * 2026-12-02 on the advice of how to keep her interest: «пункт 5 пропускаем - остальные четыре в работу по твоей
 * рекомендации»). Once a day in a world, the first golden star solved goes on: Pip names one of two places of reading
 * seen from the star (LEARN-40 `readPlaces`, 8-25 m from it) - «Look by the pond!» - and at that place his gift sparkles:
 * one find of the world, the one she has fewest of (as a resident pays, PLAY-40). Nothing happens at the other place and
 * nothing is taken; the gift waits there until the end of the day; the adventure gives no stars (the star gave them).
 * With English off the same comes of the first star of the day of any colour, the cat naming the place in the language of
 * the game. Everything is chosen by the day and the world, never by the game's randomness.
 * The state is the world's, an optional field like `ws.mystery`: `ws.trail = { day, star, place, found }`.
 */
import type { WorldState } from '../core/save';
import { createRng } from '../core/rng';
import { shuffle } from '../core/util';
import type { ReadPlace } from './worldtasks/signpost';

/** m from the star a place of the adventure lies: near enough to be seen, far enough to run to. */
export const TRAIL_NEAR = 8, TRAIL_FAR = 25;
/** m from the place of the gift she finds it. */
export const TRAIL_R = 2.5;

export interface TrailState { day: string; star: number; place: string; other: string; found: boolean }
type TrailWorld = WorldState & { trail?: TrailState };

/** The adventure of `day` in `ws`: none yet that day (or a damaged state) - null. */
export function trailOf(ws: WorldState, day: string): TrailState | null {
  const t = (ws as TrailWorld).trail;
  return t && typeof t === 'object' && t.day === day && typeof t.place === 'string' ? t : null;
}
/** Starts the adventure of `day` in `ws` from the star `star`: the place of the gift and the other one. */
export function startTrail(ws: WorldState, day: string, star: number, place: string, other: string): TrailState {
  return ((ws as TrailWorld).trail = { day, star, place, other, found: false });
}

/**
 * The two places of an adventure from the star at `at`: of the world's places those 8-25 m away (too few - the nearest),
 * two of them by the day; the first is the place of the gift. Null - the world has fewer than two places.
 */
export function trailPlaces(places: readonly ReadPlace[], at: { x: number; z: number }, worldId: string, day: string): [ReadPlace, ReadPlace] | null {
  if (places.length < 2) return null;
  const d = (p: ReadPlace) => Math.hypot(p.x - at.x, p.z - at.z);
  const ring = places.filter((p) => d(p) >= TRAIL_NEAR && d(p) <= TRAIL_FAR);
  const pool = ring.length >= 2 ? ring : [...places].sort((a, b) => d(a) - d(b)).slice(0, 2);
  const [place, other] = shuffle(pool, createRng(`trail:${worldId}:${day}`));
  return [place, other];
}

/**
 * Who tells the way and by which line: Pip in English (`trail_<world>_<place>`, the book's voice until his own), the cat
 * in the language of the game with English off (`<world>_trail_<place>`: a line of the world's own, recorded in the
 * world's voice - the valley's in the core, src/s2/strings-tasks.ts; a world's key starts with the world's id).
 */
export const trailLine = (worldId: string, place: string, english: boolean) => (english ? `trail_${worldId}_${place}` : `${worldId}_trail_${place}`);
/** Pip's word when she has found his gift. */
export const TRAIL_FOUND = 'trail_found';

/**
 * A tap on Pip while the gift of today's adventure waits (src/game/pip-world.ts): he says the way again. The stars of the
 * world entered (./mystery-stars.ts) hold it: `again()` says the hint and is true, or false - no gift waits, nothing said.
 * With English off there is no Pip: a tap on the cat says its line again while the bubble shows it (VOICE-08).
 */
export const trailHint: { again: (() => boolean) | null } = { again: null };
