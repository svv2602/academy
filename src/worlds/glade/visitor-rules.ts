import { GUESTS, type GuestId } from '../../game/build/guests';
import type { GardenPlant, Plant } from '../../game/build/plants';

/**
 * Who comes for which crop - the customer's list of 2026-12-06 12:50 («по гостям - 2»): the carrot's rabbit, the pumpkin's
 * mouse, the sunflower's tit, the strawberry's snail - and where each lives by the plot (./visitors.ts). Pure: tested alone.
 * The worlds' own plants bring no guest: their crops feed the worlds' pets (the customer's «а - кормим питомцев миров»).
 */
export const GUEST_OF: Readonly<Record<GardenPlant, GuestId>> = { carrot: 'rabbit', pumpkin: 'mouse', sunflower: 'tit', strawberry: 'snail' };
export const PLANT_OF = Object.fromEntries(Object.entries(GUEST_OF).map(([p, g]) => [g, p])) as Record<GuestId, GardenPlant>;
/** The guest a crop brings, if any. */
export const guestOf = (plant: Plant): GuestId | null => (GUEST_OF as Partial<Record<Plant, GuestId>>)[plant] ?? null;
/** Each guest's place: on the meadow either side of the plot (./layout.ts PLOT), off it and off the way to the wicket. */
export const HOMES: Record<GuestId, { x: number; z: number }> = { rabbit: { x: 6.5, z: -3 }, mouse: { x: -6.5, z: -3 }, tit: { x: 6.5, z: -8 }, snail: { x: -6.5, z: -8 } };

/** The guests who came (`worlds.glade.guests`), read through: what is not a guest, or twice, is dropped. */
export function guestsOf(ws: Record<string, unknown>): GuestId[] {
  const list = Array.isArray(ws.guests) ? ws.guests : [];
  const ok = [...new Set(list.filter((x): x is GuestId => (GUESTS as readonly unknown[]).includes(x)))];
  ws.guests = ok;
  return ok;
}
