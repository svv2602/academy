/**
 * The trail camera of «Заповідник» (WORLD-34; docs/worlds/world-6.md «Задания, разыгранные в мире» item 4), its rules,
 * pure: the heroine sets the camera in a land she picks; on the next day its pictures are ready - 6-10 animals of that
 * land, three kinds; she lays them out in columns by kind (the game's first chart) and the cat asks «Кого було
 * найбільше?» - one kind has the most, always (written to «Порівняння»). The first time the pictures are ready at once,
 * as the first carrot of a bed; waiting for a day takes nothing away.
 *
 * Kept in the world's mark `camera` (src/game/marks.ts): `<land>:<set|ready|seen>` since the day of that state.
 */
import { randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { LandId } from './layout';

export const CAMERA_MARK = 'camera';
/** The lands a camera may stand in (the yard is where it is kept), and the three kinds of animal each one's pictures show. */
export const CAMERA_LANDS = ['forest', 'steppe', 'shore', 'desert', 'polar'] as const satisfies readonly LandId[];
export type CameraLand = typeof CAMERA_LANDS[number];
// Nothing frightening and no emoji of several joined (a ZWJ pair falls apart on an old font): one code point each, three
// shapes unlike each other in every land (the lead, 2026-12-11)
export const ANIMALS: Readonly<Record<CameraLand, readonly [string, string, string]>> = {
  forest: ['🦔', '🐇', '🐗'],
  steppe: ['🐹', '🦅', '🦗'],
  shore: ['🦀', '🐟', '🐦'],
  desert: ['🦎', '🐪', '🦊'],
  polar: ['🐧', '🦭', '🦉'],
};

export type CameraPhase = 'set' | 'ready' | 'seen';
export interface CameraState { land: CameraLand; phase: CameraPhase; day: string }

/** The mark read: null - never set (or a value of another kind). */
export function readCamera(m: { v: string; day: string } | null): CameraState | null {
  if (!m) return null;
  const [land, phase, more] = m.v.split(':');
  return more === undefined && (CAMERA_LANDS as readonly string[]).includes(land) && ['set', 'ready', 'seen'].includes(phase)
    ? { land: land as CameraLand, phase: phase as CameraPhase, day: m.day } : null;
}
export const cameraValue = (land: CameraLand, phase: CameraPhase) => `${land}:${phase}`;

/**
 * The camera set: its pictures are ready at once the first time (no pictures seen yet), else on a later day.
 * Anything else stays as it is; the clock back brings nothing.
 */
export function developed(st: CameraState | null, today: string, firstTime: boolean): boolean {
  return !!st && st.phase === 'set' && (firstTime || today > st.day);
}

/** The pictures of a camera: the kinds of the land, how many of each (one the most, always), the pictures in a row. */
export interface Shots {
  land: CameraLand;
  /** The three kinds, in the order of their columns. */
  kinds: readonly string[];
  /** How many pictures of each kind (in the order of `kinds`). */
  counts: readonly number[];
  /** The pictures as she finds them: each a kind, shuffled. */
  row: readonly string[];
  /** The kind there is most of. */
  answer: string;
}

/**
 * The pictures of `land` for the level of «Порівняння»: 6-10 in all; up to level 2 the most is ahead of the next by two
 * at least, from 3 by one; no kind is missing.
 */
export function shotsOf(land: CameraLand, level: number, rng: Rng): Shots {
  const kinds = shuffle([...ANIMALS[land]], rng), gap = level <= 2 ? 2 : 1;
  for (;;) {
    const total = randInt(6, 10, rng);
    const top = randInt(Math.ceil(total / 3) + 1, total - 2, rng);
    const second = randInt(1, Math.min(top - gap, total - top - 1), rng);
    const third = total - top - second;
    if (second < 1 || third < 1 || third > top - gap || top - second < gap) continue;
    const counts = shuffle([top, second, third], rng);
    const row = shuffle(kinds.flatMap((k, i) => Array.from({ length: counts[i] }, () => k)), rng);
    return { land, kinds, counts, row, answer: kinds[counts.indexOf(top)] };
  }
}
