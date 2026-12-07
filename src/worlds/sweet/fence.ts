import { HOUSE } from './layout';

/**
 * Imbir and the case of the bitten fence (a story of a deed, the customer's «я думаю ей понравится - давай делаем все по
 * очереди», 2026-12-07; the lead's (а) and (б) of the same day): the rule and the places, pure (the scene: ./fence-play.ts).
 *
 * His gingerbread fence of PLANKS planks before his house (south of it, toward him). Once his chain is done three planks
 * have half-round bites: BITTEN_PAIR fit together into a round window, the third is cut «for beauty». Imbir sets out to
 * find who did it, icing on his cheek; she puts two bitten planks to each other - the pair makes a round window, and
 * Zheleyka's nose pokes through at once; Imbir owns up. Then she puts round windows into the fence where she likes (1 to
 * PLANKS), and he hands fresh cookies to his guests through one of them. No task, no timer, no stars, nothing to get
 * wrong: a pair that does not fit only sways back. Walked off - the scene starts over.
 *
 * Kept: the world's mark `fence` (src/game/marks.ts): `v` - the planks with a window, their numbers by commas ("1,4,6");
 * none - the scene is due; a damaged one - no windows (and due again).
 */
export const FENCE_MARK = 'fence';
/** The planks of the fence, and m one is wide; the fence's line (z) and its first plank's middle (x), facing south. */
export const PLANKS = 8, PLANK_W = 0.42, PLANK_H = 0.95;
export const FENCE = { x0: HOUSE.x - ((PLANKS - 1) * PLANK_W) / 2, z: HOUSE.z - HOUSE.d / 2 - 1.3 } as const;
/** The bitten planks: the pair whose bites make a round window, and the one bitten for beauty. */
export const BITTEN_PAIR = [2, 3] as const, BEAUTY = 6;
export const BITTEN: readonly number[] = [...BITTEN_PAIR, BEAUTY];
/** Where the action button «🔍 Роздивитися планки» is: before the fence's middle, on its south side; its reach. */
export const LOOK_AT = { x: HOUSE.x, z: FENCE.z - 1.4 } as const;
export const LOOK_R = 1.8;
/** m from the fence: walked further before the windows are set - the scene starts over. */
export const GIVE_UP = 14;

/** The middle of a plank in the world. */
export const plankAt = (i: number) => ({ x: FENCE.x0 + i * PLANK_W, z: FENCE.z });
/** The steps of the scene. */
export type Phase = 'idle' | 'ask' | 'try' | 'nose' | 'own' | 'windows' | 'cookie' | 'done';

/** The windows of the save's mark; damaged - none (null: no mark). */
export function windowsOf(v: string | null | undefined): number[] | null {
  if (v === null || v === undefined) return null;
  const parts = v.split(',');
  const out = parts.map(Number);
  if (!v || out.some((n, i) => !Number.isInteger(n) || n < 0 || n >= PLANKS || String(n) !== parts[i].trim()) || new Set(out).size !== out.length) return [];
  return out.sort((a, b) => a - b);
}
/** The mark's value of the windows set. */
export const windowsValue = (w: readonly number[]): string => [...w].sort((a, b) => a - b).join(',');
/** Due: his chain done, and no fence with her windows yet (a damaged mark - due again). */
export const fenceDue = (chainDone: boolean, v: string | null | undefined): boolean => chainDone && !(windowsOf(v)?.length);
/** Two planks put to each other: whether their bites make a round window (the pair, either way round). */
export const fits = (a: number, b: number): boolean => a !== b && BITTEN_PAIR.includes(a as 2) && BITTEN_PAIR.includes(b as 3);
/** Walked away before the windows were set: the scene starts over. */
export const givenUp = (phase: Phase, at: { x: number; z: number }): boolean =>
  ['ask', 'try', 'nose', 'own', 'windows'].includes(phase) && Math.hypot(at.x - LOOK_AT.x, at.z - LOOK_AT.z) > GIVE_UP;
