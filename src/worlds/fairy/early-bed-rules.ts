import { PLANTS, type Plant } from '../../game/build/plants';
import { QUESTS, chainDone } from './quests';

/**
 * «Своё» before the glade (the customer's «да, делаем 2, потом 1», 2026-12-07; the lead's (а) and (б) of the same day):
 * once the unicorn's chain is done and before the finale, the cat gives her a seed and a garden bed stands by the first
 * world's wicket to the glade (./layout.ts GLADE_WICKET). She plants it, its carrot grows at once, in the same game
 * (the customer's «семечко пусть растёт сразу», 2026-12-16: a step every SEED_STEP_S of game time in this world, a
 * sprout, a bush, ripe in ~26 s), and a step on a later day as before (saves with a bed planted); ripe, the rabbit runs
 * up when she is near and stays by it - nothing is picked here, the crop waits for the glade. After the finale, on her first visit to
 * the glade, the bed moves onto its plot with its step, the rabbit among its guests (src/worlds/glade/early-move.ts).
 * Pure: tested alone.
 *
 * The world's optional fields: `worlds.fairy.seedbed = { plant, steps, day }` (planted; none - empty or not yet), and its
 * flag `bed_seed` (the cat's seed given: the bed stands). A damaged `seedbed` is none.
 */
export interface Seedbed { plant: Plant; steps: number; day: string }
type FairyState = { quests: Record<string, number>; final?: boolean; flags: Record<string, unknown> } & Record<string, unknown>;

const UNICORN = QUESTS.find((q) => q.id === 'unicorn')!;
/** The steps of a bed: a sprout, a bush, ripe. */
export const RIPE = 2;

/** The planted bed of the save; damaged - none. */
export function seedbedOf(ws: Record<string, unknown>): Seedbed | null {
  const b = ws.seedbed as Partial<Seedbed> | undefined;
  if (!b || typeof b !== 'object') return null;
  const ok = (PLANTS as readonly string[]).includes(b.plant as string) && Number.isInteger(b.steps) && (b.steps as number) >= 0 && (b.steps as number) <= RIPE
    && typeof b.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.day);
  return ok ? (b as Seedbed) : null;
}
/** s of game time in the first world for a step of a planted bed: sprout → bush → ripe in twice this. */
export const SEED_STEP_S = 13;
/** A step on: the sprout becomes a bush, the bush ripens (by time, or by a day later); whether it grew. */
export function stepSeedbed(b: Seedbed | null, today: string): boolean {
  if (!b || b.steps >= RIPE) return false;
  b.steps += 1; b.day = today;
  return true;
}
/**
 * Where the sparkles lead to the bed: the seed is in her hands and not planted (it stands by the wicket and the cat said
 * only «біля хвіртки»), or the carrot is ripe and the rabbit has not come to her yet.
 */
export const bedCalls = (ws: FairyState, b: Seedbed | null, seeds: number, rabbitSeen: boolean): boolean =>
  bedShown(ws) && (b ? rabbitCame(b) && !rabbitSeen : seeds > 0);
/** The cat's seed is due: the unicorn's chain done, the finale not yet, the seed not given. */
export const seedDue = (ws: FairyState): boolean => chainDone(ws, UNICORN) && !ws.final && !ws.flags.bed_seed;
/** The bed stands by the wicket: the seed given and the finale not yet (after it the bed is the glade's). */
export const bedShown = (ws: FairyState): boolean => !ws.final && !!ws.flags.bed_seed;
/** The rabbit has come: the carrot ripe. */
export const rabbitCame = (b: Seedbed | null): boolean => !!b && b.steps >= RIPE;
/**
 * A step on her first visit of a day later than the day of the last step (the rule of the glade's beds,
 * src/worlds/glade/plot-rules.ts growBeds): clocks put back give none. Whether it grew.
 */
export function growSeedbed(b: Seedbed | null, today: string): boolean {
  if (!b || b.steps >= RIPE || !(today > b.day)) return false;
  b.steps += 1; b.day = today;
  return true;
}
