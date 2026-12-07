import type { Save } from '../../core/save';
import { loadBuild, put, storeBuild, topAt } from '../../game/build/grid';
import { PLANTS, type Plant } from '../../game/build/plants';
import { PLOT_SIZE, type BedState } from './plot-rules';

/**
 * The bed of «своё» before the glade moves onto its plot (the lead's (б) of 2026-12-07: on her first visit after the
 * first world's finale; the bed itself - src/worlds/fairy/early-bed-rules.ts): a bed in the plot's front row with its
 * plant, step and day; the rabbit, if it came (the carrot ripe), among the guests at its place; the place's first seed
 * already given (`flags.first_seed`). The first world's state is only read; the move is marked in the glade's flags
 * (`bed_moved`), once. Pure over the save: tested alone. Whether it moved.
 */
export const MOVED_TO = { x: 3, z: PLOT_SIZE.d - 1 };

export function moveSeedbed(save: Save, glade: Record<string, unknown>): boolean {
  const fairy = save.worlds.fairy as unknown as Record<string, unknown> | undefined;
  const ff = (fairy?.flags ?? {}) as Record<string, unknown>, flags = ((glade.flags ??= {}) as Record<string, unknown>);
  if (!fairy || fairy.final !== true || !ff.bed_seed || flags.bed_moved) return false;
  flags.bed_moved = true;
  const grid = loadBuild(glade, PLOT_SIZE).grid;
  if (!grid) return true;                         // a plot of a later version: not touched
  // the front row's middle, or the first free cell of the row
  const cells = [MOVED_TO, ...Array.from({ length: PLOT_SIZE.w }, (_, x) => ({ x, z: MOVED_TO.z }))];
  const at = cells.find(({ x, z }) => !topAt(grid, x, z));
  if (!at || !put(grid, at.x, at.z, 'bed')) return true;
  storeBuild(glade, grid);
  flags.first_seed = true;
  const b = fairy.seedbed as { plant?: string; steps?: number; day?: string } | undefined;
  if (b && (PLANTS as readonly string[]).includes(b.plant as string) && Number.isInteger(b.steps) && typeof b.day === 'string') {
    const beds = ((glade.beds ??= {}) as Record<string, BedState>);
    beds[`${at.x},${at.z}`] = { plant: b.plant as Plant, steps: Math.max(0, Math.min(2, b.steps as number)), day: b.day };
    if ((b.steps as number) >= 2) {
      const guests = Array.isArray(glade.guests) ? (glade.guests as string[]) : [];
      if (!guests.includes('rabbit')) glade.guests = [...guests, 'rabbit'];
    }
  }
  return true;
}
