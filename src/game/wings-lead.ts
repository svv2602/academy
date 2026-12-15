/**
 * Where the sparkles lead for a world's wings short of their potion (the customer's «ок, делаем» of 2026-12-14, the order
 * the lead set the same day): the wings wish their potion (./potion-wish.ts `wingsWish`) and the stash lacks the finds of
 * its own world that the recipe asks (three common ones, ./recipes.ts) - to the nearest such find not taken yet; the finds
 * there (or none left in sight) - to the way to the Great Tree, where the cauldron is (the sea has no such arch: nowhere);
 * the potion in her stock - back to the resident with the wings. Below the chain's guide and a resident's ask of a potion
 * (./explore-lead.ts asks this after them). Pure: the places are given.
 */
import type { Save } from '../core/save';
import { COLLECT_KINDS, type CollectKind } from './collections';
import { RECIPES } from './recipes';
import { WINGS_WISH, wingsWish } from './potion-wish';
import { WORLD_OF_POTION, stock } from './shop';
import { inStash } from './stash';
import { wingsGiven, type WingsOffer } from './world-wings';

export interface XZ { readonly x: number; readonly z: number }

export interface WingsPlaces<P extends XZ> {
  /** Where she stands. */
  readonly hero: XZ;
  /** The finds of the world not taken yet, with their kinds. */
  readonly finds: readonly { readonly kind: string; readonly pos: P }[];
  /** The way to the Great Tree (its arch's spot); null - none. */
  readonly tree: P | null;
  /** The resident who gives the wings, where it stands; null - not there. */
  readonly resident: P | null;
}

/** The finds of its own world that the stash lacks for the plain recipe of `o`'s potion (the kinds of the world played). */
export function kindsShort(s: Pick<Save, 'stash'>, o: WingsOffer): CollectKind[] {
  const r = RECIPES.find((x) => x.gives === o.potion);
  if (!r) return [];
  return (Object.keys(r.need) as CollectKind[]).filter((k) => COLLECT_KINDS[k].world === WORLD_OF_POTION[o.potion] && inStash(s, k) < (r.need[k] ?? 0));
}

/** Where the sparkles lead for the wings of `world` (its flags in the save), or null: no lead of the wings. */
export function wingsLead<P extends XZ>(s: Save, world: string, o: WingsOffer | null, at: WingsPlaces<P>): P | null {
  if (!o || wingsGiven(s, o) || s.worlds?.[world]?.flags[WINGS_WISH] !== true) return null;
  if (!wingsWish(s, world)) return stock(s, o.potion) > 0 ? at.resident : null;
  const short = kindsShort(s, o);
  if (short.length) {
    let best: P | null = null, d = Infinity;
    for (const f of at.finds) {
      if (!short.includes(f.kind as CollectKind)) continue;
      const k = Math.hypot(f.pos.x - at.hero.x, f.pos.z - at.hero.z);
      if (k < d) { d = k; best = f.pos; }
    }
    if (best) return best;
  }
  return at.tree;
}
