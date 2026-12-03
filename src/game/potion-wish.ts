/**
 * The potion she wants (PLAY-48, the episodes of the worlds; the customer's word of 2026-12-03 «по рекомендации»): a place
 * of a world's potion (./potion-place.ts) whose word the cat has said - «Тут допоможе чарівне зілля з котла», and the
 * forest's burrow «Світлячки б її освітили!» - is wished until it is taken. The cauldron's call (./cauldron.ts `brewable`),
 * the card of the cauldron, the recipe of the day (./recipe-day.ts) and the magic board (./board-finds.ts) then take the
 * wished potion first: one nearest step from the place to the cauldron and back.
 * Its memory is a flag of the world's part of the save, `ws.flags.potion_<world>_wish` - no new version; a place taken
 * (`ws.flags.potion_<world>`) wishes nothing any more.
 * No import of the cauldron or of the place here: both read it.
 */
import type { Save, WorldState } from '../core/save';
import { WORLD_OF_POTION, WORLD_POTION_IDS, type WorldPotionId } from './shop';

/** The flag of a world's place taken (also its point in ./explore.ts and its item's mark, ./potion-item.ts). */
export const placeFlag = (world: string) => `potion_${world}`;
/** The flag of a world's place wished: the cat has told of it. */
export const wishFlag = (world: string) => `potion_${world}_wish`;

/** The cat has told of the place of `world`: its potion is wished from now on, until the place is taken. */
export function wishPlace(ws: WorldState, world: string): void {
  ws.flags[wishFlag(world)] = true;
}

/** The potions wished now - their places told of and not taken -, in the order of the worlds' potions. */
export function wishedPotions(s: Pick<Save, 'worlds'>): WorldPotionId[] {
  return WORLD_POTION_IDS.filter((p) => {
    const w = WORLD_OF_POTION[p], f = s.worlds?.[w]?.flags;
    return !!f && f[wishFlag(w)] === true && f[placeFlag(w)] !== true;
  });
}
