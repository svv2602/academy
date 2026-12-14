/**
 * Where the sparkles lead for a world's wings short of their potion (the customer's «ок, делаем» of 2026-12-14, the order
 * the lead set the same day): the wings wish their potion (./potion-wish.ts `wingsWish`) and the stash lacks the star dust
 * of its recipe - to the nearest mysterious star not solved (each gives a star dust once a day, ./stardust.ts); the dust
 * there, or no star left - to the way to the Great Tree, where the cauldron is (the sea has no such arch: nowhere); the
 * potion in her stock - back to the resident with the wings. Below the chain's guide and a resident's ask of a potion
 * (./explore-lead.ts asks this after them). Pure: the places are given.
 */
import type { Save } from '../core/save';
import { RECIPES } from './recipes';
import { WINGS_WISH, wingsWish } from './potion-wish';
import { stock } from './shop';
import { inStash } from './stash';
import { wingsGiven, type WingsOffer } from './world-wings';

export interface XZ { readonly x: number; readonly z: number }

export interface WingsPlaces<P extends XZ> {
  /** Where she stands. */
  readonly hero: XZ;
  /** The mysterious stars of the world not solved. */
  readonly mysteries: readonly P[];
  /** The way to the Great Tree (its arch's spot); null - none. */
  readonly tree: P | null;
  /** The resident who gives the wings, where it stands; null - not there. */
  readonly resident: P | null;
}

/** Whether the stash lacks the star dust of the plain recipe of `o`'s potion. */
export function dustShort(s: Pick<Save, 'stash'>, o: WingsOffer): boolean {
  const r = RECIPES.find((x) => x.gives === o.potion && !x.makes);
  return !!r && inStash(s, 'stardust') < (r.need.stardust ?? 0);
}

/** Where the sparkles lead for the wings of `world` (its flags in the save), or null: no lead of the wings. */
export function wingsLead<P extends XZ>(s: Save, world: string, o: WingsOffer | null, at: WingsPlaces<P>): P | null {
  if (!o || wingsGiven(s, o) || s.worlds?.[world]?.flags[WINGS_WISH] !== true) return null;
  if (!wingsWish(s, world)) return stock(s, o.potion) > 0 ? at.resident : null;
  if (dustShort(s, o) && at.mysteries.length) {
    let best = at.mysteries[0], d = Infinity;
    for (const p of at.mysteries) { const k = Math.hypot(p.x - at.hero.x, p.z - at.hero.z); if (k < d) { d = k; best = p; } }
    return best;
  }
  return at.tree;
}
