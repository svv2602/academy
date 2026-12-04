/**
 * The mark of Zheleyka's dance (PLAY-53): the Sweet Land keeps it (src/worlds/sweet/dance.ts), the hub reads it
 * (src/worlds/hub/ring-play.ts `dancePlay`) - shared here, so the hub does not take the Sweet Land's code into the core.
 */
import type { WorldState } from '../core/save';
import { markOf } from './marks';

/** The world's mark of the dance, in the Sweet Land (src/game/marks.ts). */
export const DANCE_MARK = 'dance';
/** The pet that dances (src/game/pets.ts PETS). */
export const DANCER = 'zheleyka';

/** The mark of a dance, the tiles in their order counted from 1: [1, 2, 0] -> «2-3-1». */
export const danceMark = (order: readonly number[]): string => order.map((i) => i + 1).join('-');

/** The dance a mark keeps (tile indices), null - none or a damaged one: three different tiles of 1..3. */
export function danceOf(v: string | undefined | null): number[] | null {
  if (typeof v !== 'string' || !/^[1-3]-[1-3]-[1-3]$/.test(v)) return null;
  const o = v.split('-').map((s) => Number(s) - 1);
  return new Set(o).size === 3 ? o : null;
}

/** The dance the Sweet Land keeps in a save, read without creating its part. */
export const keptDance = (worlds: Record<string, unknown>): number[] | null => {
  const w = worlds.sweet;
  return typeof w === 'object' && w !== null ? danceOf(markOf(w as Partial<WorldState>, DANCE_MARK)?.v) : null;
};
