import type { Save, WorldState } from '../core/save';
import { knownWorlds, type ArtifactWorld } from './artifacts';
import { EASEL_ITEM } from './collections';
import { hasEasel } from './explore';

/**
 * What wakes the arch after a world (the customer's word of 2026-12-16: «порог можно убирать, но я бы оставил картину»):
 * the world done and the picture of its easel set (src/game/easel.ts) - a world with no picture by its final alone, any
 * world with the parents' free pass. The finds, the secrets and the stars are hers to look for or not. Read from the
 * save alone: the hub asks of worlds whose code is not loaded.
 */

/** The flag of the hub's part of the save that marks the arch of a place of the shelf awake (the hub re-exports it). */
export const woke = (shelf: number) => `woke${shelf}`;
/** The world's own flag of the word of the half explored (the rule before the picture): she was told the arch was waking. */
const TOLD_HALF = 'explore_half';
/** A world's own flag that already marks its arch awake (its word of waking said before the arches woke). */
export const HEARD_WAKE: Readonly<Record<string, string>> = { sea: 'sea_wake' };

const part = (save: Save, id: string) => (save.worlds[id] ?? {}) as Partial<WorldState>;
const flagsOf = (save: Save, id: string) => (part(save, id).flags ?? {}) as Record<string, unknown>;

/** Whether the picture of the world `w` is still to be set (a world with no picture: never). */
export const pictureLeft = (save: Save, w: ArtifactWorld): boolean => hasEasel(w) && flagsOf(save, w.id)[EASEL_ITEM] !== true;

/**
 * The arch after the world `w` whose final is played, still shut before this visit to the hub: 'picture' - its picture is
 * not set yet, 'woke' - it is, the arch wakes as she comes to the hub; null - nothing to say of it.
 */
export function archState(save: Save, w: ArtifactWorld): 'picture' | 'woke' | null {
  const next = nextOf(w);
  if (!next || part(save, w.id).final !== true || save.freeArches === true || !hasEasel(w) || archKept(save, next.shelf!, next.id)) return null;
  return pictureLeft(save, w) ? 'picture' : 'woke';
}

/** The same by the id of a world the registry knows; an unknown one - null. */
export const archStateOf = (save: Save, id: string): 'picture' | 'woke' | null => {
  const w = knownWorlds().find((k) => k.id === id);
  return w ? archState(save, w) : null;
};

/** The worlds of the shelf in the order of their places. */
const shelved = (worlds: readonly ArtifactWorld[]) => worlds.filter((w) => w.shelf !== undefined).sort((a, b) => a.shelf! - b.shelf!);

/** The world of the arch after `w`'s; null - none. */
export const nextOf = (w: ArtifactWorld, worlds: readonly ArtifactWorld[] = knownWorlds()): ArtifactWorld | null =>
  w.shelf === undefined ? null : shelved(worlds).find((o) => o.shelf! > w.shelf!) ?? null;

/**
 * An arch kept open - none closes: it woke before (the hub's woke<shelf> or its world's own word), its world was
 * played (its part of the save), or the world before it was half explored under the old rule and the cat said so.
 */
export function archKept(save: Save, shelf: number, id: string): boolean {
  const hub = flagsOf(save, 'hub');
  if (hub[woke(shelf)] === true || (id in HEARD_WAKE && hub[HEARD_WAKE[id]] === true) || save.worlds[id] !== undefined) return true;
  const before = shelved(knownWorlds()).filter((w) => w.shelf! < shelf).pop();
  return !!before && flagsOf(save, before.id)[TOLD_HALF] === true;
}
