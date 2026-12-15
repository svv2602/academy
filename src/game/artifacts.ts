import type { Save, WorldState } from '../core/save';
import type { CollectKinds } from './collections';

/**
 * The artifacts the heroine has brought back (WORLD-01, the hub's tree, the shelf of the book): one per world that
 * has one - a world with a place on the shelf (`WorldDef.shelf`) - brought back when its final is played
 * (`save.worlds[<id>].final`). Read from the save alone, nothing stored of its own: the hub (its tree grows by their
 * number, R33), the shelf and the shop count the same.
 *
 * The worlds come from the registry (src/worlds/index.ts), handed in by src/main.ts at the start (`knowWorlds`): the
 * game's own code never imports the registry (it imports the game).
 */
/** `test`: a test world (WorldDef.test) - the hub puts it behind a free arch (src/worlds/hub/portals.ts). */
/** `secrets`, `collect`: the world's secrets and collections (WorldDef) - the keepsakes of the hub's tree (src/worlds/hub/keepsakes.ts). */
/**
 * `place`: a place of her own, not a world of chains (WORLD-29, «Моя галявина»): no artifact, no place on the shelf, no
 * arch, no world template, no explorer's key - she goes there through its wicket (src/worlds/glade/).
 */
export interface ArtifactWorld {
  readonly id: string; readonly shelf?: number; readonly test?: boolean; readonly place?: boolean;
  readonly secrets?: readonly string[]; readonly collect?: CollectKinds;
  /** Each resident of the world with the number of steps of his chain: the book counts the world's crystals from the save by it. */
  readonly folk?: Readonly<Record<string, number>>;
}

let known: readonly ArtifactWorld[] = [];
/** The worlds of the registry with their places on the shelf (src/main.ts, at the start). */
export function knowWorlds(worlds: readonly ArtifactWorld[]): void { known = worlds; }
/** The worlds known, for the shelf (src/ui/book.ts). */
export const knownWorlds = (): readonly ArtifactWorld[] => known;

/** The stored progress of a world, read without creating it (asking changes nothing). */
const stored = (save: Save, id: string): Partial<WorldState> => {
  const w = save.worlds[id] as unknown;
  return typeof w === 'object' && w !== null ? w as Partial<WorldState> : {};
};

/** Whether the artifact of the world `id` is back. */
export const artifactBack = (save: Save, id: string): boolean => stored(save, id).final === true;

/** The ids of the worlds whose artifacts are back, in the order of their places on the shelf. */
export function artifactsBack(save: Save, worlds: readonly ArtifactWorld[] = known): string[] {
  return worlds.filter((w) => w.shelf !== undefined && artifactBack(save, w.id))
    .sort((a, b) => a.shelf! - b.shelf!).map((w) => w.id);
}

/** How many artifacts are back: the stage of the hub's tree (R11, R33). */
export const artifactCount = (save: Save, worlds: readonly ArtifactWorld[] = known): number => artifactsBack(save, worlds).length;

/** How many residents of the world have finished their chains out of all (the counter of the world on the screen), from the save alone; null - the world's folk is not known. */
export function folkDone(save: Save, w: ArtifactWorld): { got: number; of: number } | null {
  if (!w.folk) return null;
  const quests = (stored(save, w.id).quests ?? {}) as Record<string, number>, ids = Object.keys(w.folk);
  return { got: ids.filter((id) => (quests[id] ?? 0) >= w.folk![id]).length, of: ids.length };
}
