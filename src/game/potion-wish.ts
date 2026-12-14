/**
 * The potion she wants (PLAY-48, the episodes of the worlds; the customer's word of 2026-12-03 «по рекомендации»): a place
 * of a world's potion (./potion-place.ts) whose word the cat has said - «Тут допоможе чарівне зілля з котла», and the
 * forest's burrow «Світлячки б її освітили!» - is wished until it is taken. The cauldron's call (./cauldron.ts `brewable`),
 * the card of the cauldron, the recipe of the day (./recipe-day.ts) and the magic board (./board-finds.ts) then take the
 * wished potion first: one nearest step from the place to the cauldron and back.
 * Its memory is a flag of the world's part of the save, `ws.flags.potion_<world>_wish` - no new version; a place taken
 * (`ws.flags.potion_<world>`) wishes nothing any more.
 * The wings of a world (./world-wings.ts) wish its potion too: the card of the wings opened with the potion short marks
 * `ws.flags.wings_wish` (./dialogue.ts), and the potion is wished while her stock has none of it and the wings are not
 * hers - the cauldron calls to it, its card opens with it, the book's page «Рецепти» marks its recipe (src/ui/book.ts).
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

/** The flag of a world's wings wishing its potion: the card of the wings showed it short. */
export const WINGS_WISH = 'wings_wish';

/** The wings of `ws`'s world wish its potion (the card showed it short); `false` - no more (the wings are hers). */
export function wishWings(ws: WorldState, on = true): void {
  if (on) ws.flags[WINGS_WISH] = true;
  else delete ws.flags[WINGS_WISH];
}

/** Whether the wings of `world` wish its potion now: marked, and none of it in her stock. */
export function wingsWish(s: Pick<Save, 'worlds'> & { supplies?: Save['supplies'] }, world: string): boolean {
  const p = WORLD_POTION_IDS.find((x) => WORLD_OF_POTION[x] === world);
  return !!p && s.worlds?.[world]?.flags[WINGS_WISH] === true && !(s.supplies?.[p] ?? 0);
}

/** The potions wished now - their places told of and not taken, or wished by the wings -, in the order of the worlds' potions. */
export function wishedPotions(s: Pick<Save, 'worlds'> & { supplies?: Save['supplies'] }): WorldPotionId[] {
  return WORLD_POTION_IDS.filter((p) => {
    const w = WORLD_OF_POTION[p], f = s.worlds?.[w]?.flags;
    return !!f && ((f[wishFlag(w)] === true && f[placeFlag(w)] !== true) || wingsWish(s, w));
  });
}
