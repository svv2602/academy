import { PLOT_KINDS } from '../../game/build/pieces';
import type { Plant } from '../../game/build/plants';
import { PLOT } from './layout';

/** The numbers and rules of the plot of «Моя галявина» (./plot.ts), with nothing of three.js or the game: tested alone. */
export const PLOT_SIZE = { w: PLOT.w, d: PLOT.d, h: 3 };
/** The kinds of the bar (src/game/build/pieces.ts). */
export { PLOT_KINDS };
/** m: the action button «Будувати» shows within this of the plot's middle (the plot and 2.5 m round it). */
export const BUILD_REACH = 6.5;
/** A bed as the place keeps it. */
export interface BedState { plant: Plant; steps: number; day: string }

/** Her first visit of the day `today`: each bed of an earlier day grows a step (ripe stays ripe). True if any did. */
export function growBeds(beds: Record<string, BedState>, today: string): boolean {
  let grew = false;
  // the one rule of a day of the game (the lead's word of 2026-12-06, as the flower beds' and the riddle of the day's): a
  // step only on a day later than the day of the last one - clocks put back give none, and take nothing (days are
  // YYYY-MM-DD: their order is the order of their text)
  for (const b of Object.values(beds)) if (today > b.day) { b.steps = Math.min(2, b.steps + 1); b.day = today; grew = true; }
  return grew;
}

