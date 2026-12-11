import type { Save, WorldState } from '../core/save';

/**
 * The babies saved in «Заповідник» (PLAY-69; docs/worlds/world-6.md «Спасённые звери и вольер на галявине»), what the
 * reserve and «Моя галявина» share: their ids, the list kept in the reserve's optional field `rescued`, and the pen
 * given with the first of them (src/game/build/pieces.ts PEN_SHAPES). Which resident's chain saves which one is the
 * reserve's own (src/worlds/reserve/rescued.ts); where they live on the glade - src/worlds/glade/babies.ts. Their figures:
 * src/game/pet-shape.ts SHAPES.
 */
export const BABY_IDS = ['leveret', 'marmot', 'gull', 'fennec', 'seal'] as const;
export type BabyId = (typeof BABY_IDS)[number];
/** The world that keeps them. */
export const RESCUE_WORLD = 'reserve';
/** The kind of the pen on the plot. */
export const PEN_KIND = 'pen';
/** How many babies one pen holds. */
export const PEN_HOLDS = 3;

/** The babies saved, as stored: strings only, each once (an unknown id - a later build's - kept). */
export function rescuedOf(ws: Pick<WorldState, 'rescued'> | undefined): string[] {
  const r = ws?.rescued as unknown;
  return Array.isArray(r) ? [...new Set(r.filter((x): x is string => typeof x === 'string' && x !== ''))] : [];
}
/** The babies saved in a save, read without creating the reserve's state; only the ids this build knows. */
export const babiesOf = (save: Save): BabyId[] =>
  rescuedOf(save.worlds[RESCUE_WORLD] as WorldState | undefined).filter((id): id is BabyId => (BABY_IDS as readonly string[]).includes(id));

/** The pen given (once: `parts` only grows): true when it was given now. */
export function givePen(save: Pick<Save, 'parts'>): boolean {
  if ((save.parts?.[PEN_KIND] ?? 0) >= 1) return false;
  save.parts = { ...save.parts, [PEN_KIND]: 1 };
  return true;
}
