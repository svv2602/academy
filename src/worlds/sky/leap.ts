/**
 * The leap «Хто далі» of the Sky Islands (./leap-play.ts holds the scene; the place is layout.ts LEAP): she runs out on a
 * cloud deck and jumps at the line; a jump pressed in the last metres before it throws her over the open clouds to the
 * field - the nearer to the line she jumps the farther she lands; a flag stands where she came down, the farthest of
 * the visit is gold. Nothing is timed or lost: a short jump is only a short jump, and the best is her own.
 * The rules are plain numbers here so that the scene, the walkthrough and the test read the same ones.
 */
import type { Save } from '../../core/save';
import { dailyAsks, dailyReward } from '../../game/daily-play';
import { LEAP, leapFrame } from './layout';

/** s: the flight of the long jump; the scene leads her along the arc and ignores the stick meanwhile. */
export const FLIGHT_S = 1.1;
/** m: the highest point of the arc over the deck. */
export const APEX = 3.2;
/** m past the line: the shortest and the farthest landing of a leap pressed in the window. */
export const REACH = { min: 6, max: 18 } as const;
/** s: the soft slide of her back to the start of the deck on «Назад». */
export const BACK_S = 1.5;
/** m: the flag stands this far apart from another, sideways, so that the flags of a visit do not hide each other. */
export const FLAG_GAP = 0.9;

/** Whether a jump started at `u` m of the deck is in the window of the long one. */
export const inWindow = (u: number): boolean => u >= LEAP.windowFrom && u <= LEAP.windowTo;

/** Where along the line (u, m) a leap pressed at `u` lands: the nearer to the line the farther; always on the field. */
export function landingU(u: number): number {
  const k = Math.max(0, Math.min(1, 1 - Math.abs(LEAP.line - u) / (LEAP.line - LEAP.windowFrom)));
  const at = LEAP.line + REACH.min + (REACH.max - REACH.min) * k;
  return Math.max(LEAP.fieldFrom + 0.6, Math.min(LEAP.fieldTo - 0.5, at));
}

/** The leap's distance in whole metres: from the line to where she came down (1…99). */
export function metres(u: number): number {
  return Math.max(1, Math.min(99, Math.round(u - LEAP.line)));
}

/** The height of the arc `s` (0…1 of the flight) over the deck's top. */
export const arcY = (s: number): number => 4 * APEX * s * (1 - s);

/** Which of the places of the leap she stands on now: the deck, the field, or neither (an island or a bridge). */
export function leapSide(x: number, z: number): 'deck' | 'field' | null {
  const { u, w } = leapFrame(x, z), a = Math.abs(w);
  if (u >= LEAP.deckFrom && u <= LEAP.deckTo && a <= LEAP.deckW / 2 + 0.6) return 'deck';
  if (u >= LEAP.fieldFrom - 0.6 && u <= LEAP.fieldTo + 0.6 && a <= LEAP.fieldW / 2 + 0.6) return 'field';
  return null;
}

/**
 * What the record of a landing is: the leap in metres against the best before. The first leap of all is no record (nothing
 * to beat; the word of the record is for a leap that beats one), a leap as far as the best is not either.
 */
export function isRecord(best: number | undefined, m: number): boolean {
  return best !== undefined && m > best;
}

/** The best kept: the farther of the old and the new one (whole metres). */
export const bestOf = (best: number | undefined, m: number): number => Math.max(best ?? 0, m);

/** The stars of the first leap that came down on the field on `day`; 0 - given already, or the clock turned back. */
export const leapReward = (s: Pick<Save, 'leap'>, day: string): number => dailyReward(s, 'leap', day);

/** Whether the cat still asks by itself: never played, not asked this day, a first request of a resident done. */
export const leapAsks = (s: Pick<Save, 'leap'>, day: string, helped: boolean): boolean => dailyAsks(s, 'leap', day, helped);

/** The walkthrough's lever (`__game.leap`, ?debug only): the game never pulls it. Held: no card. */
export const leapState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };
