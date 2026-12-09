import { pieces, type Grid } from '../../game/build/grid';
import { shapeOf } from '../../game/build/pieces';
import type { Plant } from '../../game/build/plants';
import { PLOT } from './layout';
import type { BedState } from './plot-rules';

/**
 * Who lives in a little house of the plot (the customer's «да, так» of 2026-12-07 on the lead's plan; the guest's house is
 * the reward `pethouse`, src/game/build/pieces.ts). A house standing on the ground is a home for a guest or a pet of a
 * world living on the glade when its plant's crop is by it: a bed of that plant in a cell beside the house (its four
 * sides), or that crop in the store. One house, one animal: in the order given (the guests as they came, then the pets),
 * each takes the nearest such house that is free to its own place. A house of none stands empty. Nothing is kept: it
 * follows from the plot, the beds, the store and who lives here. Pure: tested alone.
 */
/** A house: its cell and turn, and the middle of its plot when it is not the first (./layout.ts PLOT_NORTH). */
export interface House { x: number; z: number; rot: number; at?: { x: number; z: number } }
export interface Lodger { id: string; plant: Plant | null; home: { x: number; z: number } }
/** Where a house's animal stands: at its door, facing out; m in front of the house's middle. */
export const AT_DOOR = 0.42;

/** The middle of a cell of the plot in the world. */
export const cellWorld = (x: number, z: number, at: { x: number; z: number } = PLOT) => ({ x: at.x + x - PLOT.w / 2 + 0.5, z: at.z + z - PLOT.d / 2 + 0.5 });
/** The houses of a plot on the ground (a house on a floor is no home: no way up to it); `at` - its plot's middle, not the first's. */
export const housesOf = (g: Grid, at?: { x: number; z: number }): House[] => pieces(g).filter((p) => p.f === 0 && shapeOf(p.piece.kind) === 'pethouse')
  .map((p) => ({ x: p.x, z: p.z, rot: p.piece.rot, ...(at ? { at } : {}) }));
/** The door of a house in the world: its door looks to +z turned by `rot` quarters (src/game/build/render.ts). */
export function doorOf(h: House): { x: number; z: number; facing: number } {
  const m = cellWorld(h.x, h.z, h.at), facing = (h.rot * Math.PI) / 2;
  return { x: m.x + Math.sin(facing) * AT_DOOR, z: m.z + Math.cos(facing) * AT_DOOR, facing };
}
/** Whether the plant's crop is by the house: a bed of it beside, or the crop in the store. */
export function cropBy(h: House, plant: Plant, beds: Readonly<Record<string, BedState>>, crops: Readonly<Partial<Record<Plant, number>>>): boolean {
  if ((crops[plant] ?? 0) >= 1) return true;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => beds[`${h.x + dx},${h.z + dz}`]?.plant === plant);
}
/** Who lives in which house: id -> its house. `beds` - the beds of the house's own plot (a function of the house with two plots). */
export function lodge(lodgers: readonly Lodger[], houses: readonly House[], beds: Readonly<Record<string, BedState>> | ((h: House) => Readonly<Record<string, BedState>>), crops: Readonly<Partial<Record<Plant, number>>>): Record<string, House> {
  const out: Record<string, House> = {}, taken = new Set<string>();
  const bedsOf = (h: House) => (typeof beds === 'function' ? beds(h) : beds);
  const key = (h: House) => `${h.at?.x ?? 'a'},${h.at?.z ?? 'a'}:${h.x},${h.z}`;
  for (const a of lodgers) {
    if (!a.plant) continue;
    let best: House | null = null, bd = Infinity;
    for (const h of houses) {
      if (taken.has(key(h)) || !cropBy(h, a.plant, bedsOf(h), crops)) continue;
      const m = cellWorld(h.x, h.z, h.at), d = Math.hypot(m.x - a.home.x, m.z - a.home.z);
      if (d < bd) { bd = d; best = h; }
    }
    if (best) { out[a.id] = best; taken.add(key(best)); }
  }
  return out;
}
