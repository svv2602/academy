/**
 * The place of a world's potion as an item of the world's description (part C2b of the cauldron, ./potion-place.ts):
 * kind `potion`, its id the place's flag (`potion_<world>`), done by walking - she stands at its foot, where the cat
 * tells of the potion and the potion's effect starts (the walkthrough drinks it there by its button, tools/world-pass.mjs).
 * Only while the places are on (WORLD_POTIONS): off - no item, the walkthrough as before. Optional: the finale does not
 * wait for it (./describe.ts OPTIONAL_KINDS).
 */
import { WORLD_POTIONS } from './cauldron';
import { marked, type Marks } from './describe';
import { placeFlag } from './potion-place';
import type { WorldItem } from './world';

/** The item of the place of `world`'s potion, its foot `foot`; none while the places are off. */
export function potionItems(ws: Marks, world: string, foot: { x: number; z: number }): WorldItem[] {
  return WORLD_POTIONS.on ? [marked(ws, { kind: 'potion', id: placeFlag(world), how: 'walk', at: { x: foot.x, z: foot.z } })] : [];
}
