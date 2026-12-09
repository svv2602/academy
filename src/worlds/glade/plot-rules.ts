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


/**
 * The kinds of seed she holds, in the order of `order` (src/game/build/plants.ts PLANTS): one kind - «Посадити» plants it
 * at once; more - she picks one on a card of their pictures (the customer's word of 2026-12-09: «ок, делаем сразу все
 * пункты по максимуму»; building-and-farm-recommendations §4).
 */
export function seedKinds(seeds: Partial<Record<Plant, number>>, order: readonly Plant[]): Plant[] {
  return order.filter((p) => (seeds[p] ?? 0) > 0);
}

/** s of game time: each step of the first carrot's quick growth after her watering (shown; the save has it ripe at once). */
export const QUICK_STEP_S = 2.5;
/** The place's flag of the first carrot's quick growth: once a game. */
export const QUICK_FLAG = 'quick_carrot';

/**
 * Whether a bed she plants herself now grows ripe in this very visit (the same day, the recommendations §4: she plants,
 * picks and feeds the rabbit in one game): a carrot, while the place has no first carrot picked (`first.carrot`) and the
 * quick growth has not been given yet. Only her own planting asks this - a bed moved from the first world's wicket
 * (./early-move.ts) or one the cat plants (`catPlant`) keeps the days.
 */
export function quickFirst(ws: Record<string, unknown>, plant: Plant): boolean {
  if (plant !== 'carrot') return false;
  const first = ws.first as Record<string, unknown> | undefined, flags = ws.flags as Record<string, unknown> | undefined;
  return !(first && typeof first === 'object' && first.carrot) && flags?.[QUICK_FLAG] !== true;
}
