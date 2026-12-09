import type { Plant } from '../../game/build/plants';
import type { BedState } from './plot-rules';

/**
 * The harvest of «Моя галявина» (PLAY-68, the customer's «ок» of 2026-12-06 ≈12:35: the crop lures and feeds the pets): a
 * ripe bed (two steps grown) is picked by the action button «Зібрати»; the crop goes to the place's store, the bed empties
 * and waits for a new seed (PLAY-68; its piece stays on the plot, ./plot.ts). The first crop of a plant brings its guest
 * (./guests.ts). Pure: tested alone.
 *
 * The place's fields (optional, as `beds`): `crops` - how many of each plant she has, `first` - the day each plant was first
 * picked. A field of a wrong shape is read empty, a value of a wrong kind dropped.
 */
export type Crops = Partial<Record<Plant, number>>;
export type Firsts = Partial<Record<Plant, string>>;
export const RIPE = 2;

/** The place's store of crops, read through (repaired in place: a count that is not a whole number above 0 is dropped). */
export function cropsOf(ws: Record<string, unknown>): Crops {
  const c = ws.crops;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return (ws.crops = {}) as Crops;
  for (const [k, v] of Object.entries(c)) if (!Number.isInteger(v) || (v as number) < 1) delete (c as Record<string, unknown>)[k];
  return c as Crops;
}
/** The days each plant was first picked, read through (a value that is not text is dropped). */
export function firstsOf(ws: Record<string, unknown>): Firsts {
  const f = ws.first;
  if (!f || typeof f !== 'object' || Array.isArray(f)) return (ws.first = {}) as Firsts;
  for (const [k, v] of Object.entries(f)) if (typeof v !== 'string') delete (f as Record<string, unknown>)[k];
  return f as Firsts;
}

/** Ripe: grown its two steps. */
export const ripe = (b: BedState | undefined) => !!b && b.steps >= RIPE;

/**
 * Picks the bed at (x, z) if it is ripe: one crop of its plant into the store, the bed empty (gone from `beds`; its piece
 * stays on the plot), the first day marked. Returns the plant and whether it was its first crop; null - nothing ripe there (nothing changes).
 */
export function pick(ws: Record<string, unknown>, beds: Record<string, BedState>, x: number, z: number, today: string): { plant: Plant; first: boolean } | null {
  const key = `${x},${z}`, b = beds[key];
  if (!ripe(b)) return null;
  const crops = cropsOf(ws), firsts = firstsOf(ws);
  crops[b.plant] = (crops[b.plant] ?? 0) + 1;
  const first = !firsts[b.plant];
  if (first) firsts[b.plant] = today;
  delete beds[key];
  return { plant: b.plant, first };
}

/** Takes one crop of `plant` from the store (feeding a guest); false - there is none. */
export function take(ws: Record<string, unknown>, plant: Plant): boolean {
  const crops = cropsOf(ws), n = crops[plant] ?? 0;
  if (n < 1) return false;
  if (n === 1) delete crops[plant]; else crops[plant] = n - 1;
  return true;
}
