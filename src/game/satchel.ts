/**
 * The satchel on her side (PLAY-61, the explorer's backpack of the deferred episodes of the worlds; the customer's word
 * of 2026-12-04 «На боку (Recommended)», the lead's «да» of 2026-12-04 to the plan): a pouch on her belt, her favourite
 * find on its flap (its shape: ./gear-shapes.ts, worn: ./gear.ts slot `side`).
 *
 * - Given with the first collection gathered whole (a set of SET_SIZE finds of one kind, ./collections.ts): worn at once
 *   with that kind on its flap, the cat's word of the event `satchel_got` (VOICE-17, it waits for a quiet moment).
 * - A save that had a whole set before the satchel was in the game has it too, not worn, and no word: the book's button
 *   🎒 shows it (nothing in the e2e saves changes on the heroine).
 * - Chosen in the book (src/ui/book.ts, the button 🎒 by the page of the collections): a kind found at least once in its
 *   world, or none - the satchel taken off.
 * - Never sold, never lost; no stars, no skill. The save: `owned` holds `satchel` once given, `gear.side` whether it is
 *   worn, `satchelFind` the kind on its flap - added without a new version (src/core/save.ts).
 */
import type { Save } from '../core/save';
import { knownWorlds } from './artifacts';
import { COLLECT_KINDS, gotFlag, isSet, isSpecial, itemsOf, kindsOf, setDone, setKindsOf, type CollectKind } from './collections';
import type { Gear } from './gear';

/** The satchel's id (./gear.ts GEAR): the thing worn in the slot `side`. */
export const SATCHEL = 'satchel';

/**
 * The finds of a world, read only: nothing is written to a world's save - no world, no list, or a damaged one is none.
 * (./collections.ts foundOf makes the list where there is none: on entering a world that wrote `found: []` into every
 * other world's save, and the check of a world's walkthrough holds the other worlds unchanged - CI 47374216233.)
 */
const found = (save: Save, id: string): readonly number[] => {
  const f = save.worlds[id]?.found;
  return Array.isArray(f) && f.every((n) => Number.isInteger(n)) ? f : [];
};

/** Whether a collection of any world is whole in the save (the registry knows every world's: ./artifacts.ts). */
export function anySetDone(save: Save): boolean {
  return knownWorlds().some((w) => !!w.collect && setKindsOf(w.collect).some((k) => setDone(w.collect!, k, found(save, w.id))));
}

/** Whether she has the satchel: given, or a whole set in a save of before it. */
export const hasSatchel = (save: Save): boolean => save.owned.includes(SATCHEL) || anySetDone(save);

/**
 * The kinds she may put on its flap: of every world, those of a set with at least one found, and the special finds
 * taken at least once (PLAY-41, the flag of their world) - in the order of the worlds and their lists.
 */
export function satchelKinds(save: Save): CollectKind[] {
  const out: CollectKind[] = [];
  for (const w of knownWorlds()) {
    if (!w.collect) continue;
    const f = found(save, w.id);
    for (const k of kindsOf(w.collect)) if (isSet(k) && itemsOf(w.collect, k).some((i) => f.includes(i)) && !out.includes(k)) out.push(k);
  }
  for (const k of Object.keys(COLLECT_KINDS) as CollectKind[]) {
    if (isSpecial(k) && save.worlds[COLLECT_KINDS[k].world]?.flags?.[gotFlag(k)] === true && !out.includes(k)) out.push(k);
  }
  return out;
}

/** The kind on its flap as the save holds it: one she may put there, else none (a damaged or a later version's value). */
export function satchelFindOf(save: Save): CollectKind | null {
  const k = save.satchelFind;
  return typeof k === 'string' && satchelKinds(save).includes(k as CollectKind) ? (k as CollectKind) : null;
}

/** Whether she wears it now (the save's word, and she has it). */
export const satchelWorn = (save: Save): boolean => save.gear.side === SATCHEL && hasSatchel(save);

/**
 * A set just gathered whole, of `kind` (./collect-items.ts): the first time, the satchel given and worn with that kind on
 * its flap. False - it was given already: nothing changes.
 */
export function giveSatchel(save: Save, kind: CollectKind): boolean {
  if (save.owned.includes(SATCHEL)) return false;
  save.owned = [...save.owned, SATCHEL];
  save.gear = { ...save.gear, side: SATCHEL };
  save.satchelFind = kind;
  return true;
}

/** A choice in the book: `kind` on the flap and the satchel worn; null - taken off (its kind kept for the next time). */
export function chooseSatchel(save: Save, kind: CollectKind | null): boolean {
  if (!hasSatchel(save)) return false;
  if (kind === null) { save.gear = { ...save.gear, side: null }; return true; }
  if (!satchelKinds(save).includes(kind)) return false;
  if (!save.owned.includes(SATCHEL)) save.owned = [...save.owned, SATCHEL];
  save.gear = { ...save.gear, side: SATCHEL };
  save.satchelFind = kind;
  return true;
}

/** Puts on the heroine what the save says of the satchel: worn or not, the kind on its flap. */
export function wearSatchel(save: Save, gear: Gear): void {
  const on = satchelWorn(save);
  gear.set('side', on ? SATCHEL : null);
  gear.setFind(on ? satchelFindOf(save) : null);
}

let wearNow: (() => void) | null = null;
/** The game's way to put on what the save says now (src/game/start.ts, the world's gear): the gift and the book call it. */
export function onSatchelWear(fn: (() => void) | null): void { wearNow = fn; }
/** Puts the satchel on as the save says, now (nothing before the game has said how). */
export function wearSatchelNow(): void { wearNow?.(); }
