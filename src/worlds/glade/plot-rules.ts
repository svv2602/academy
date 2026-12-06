import { PLAIN_KINDS, WALL_KINDS } from '../../game/build/pieces';
import { PLANTS, type Plant } from '../../game/build/plants';
import { PLOT } from './layout';

/** The numbers and rules of the plot of «Моя галявина» (./plot.ts), with nothing of three.js or the game: tested alone. */
export const PLOT_SIZE = { w: PLOT.w, d: PLOT.d, h: 3 };
/** The kinds of the bar: the plain ones of the first version, the walls in their three colours, the bed. */
export const PLOT_KINDS: readonly string[] = [...new Set([...PLAIN_KINDS.slice(0, 1), ...WALL_KINDS, ...PLAIN_KINDS.slice(2), 'bed'])];
/** m: the action button «Будувати» shows within this of the plot's middle (the plot and 2.5 m round it). */
export const BUILD_REACH = 6.5;
/** A bed as the place keeps it. */
export interface BedState { plant: Plant; steps: number; day: string }

/** Her first visit of the day `today`: each bed planted on another day grows a step (ripe stays ripe). True if any did. */
export function growBeds(beds: Record<string, BedState>, today: string): boolean {
  let grew = false;
  for (const b of Object.values(beds)) if (b.day !== today) { b.steps = Math.min(2, b.steps + 1); b.day = today; grew = true; }
  return grew;
}
/** The plant of a new bed: the next of the four, by how many beds there are (the seeds of the cat's card come later). */
export const nextPlant = (beds: Record<string, BedState>): Plant => PLANTS[Object.keys(beds).length % PLANTS.length];

