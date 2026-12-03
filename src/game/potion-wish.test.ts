/**
 * The potion she wants (PLAY-48, ./potion-wish.ts): a place told of is wished until taken, and the cauldron's call, the
 * card's choice, the recipe of the day and the magic board take its potion first - the recipe of the day never in the
 * middle of a day.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { RECIPES, WORLD_POTIONS, brewable, wishedRecipe } from './cauldron';
import { offerKinds } from './board-finds';
import { createPotionPlace, potionPlaces } from './potion-place';
import { placeFlag, wishFlag, wishPlace, wishedPotions } from './potion-wish';
import { recipeOfDay, recipeShown, type RecipeDaySave } from './recipe-day';
import { STOCK_MAX } from './shop';
import { addToStash } from './stash';

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null });
/** A save with the fairies, the hub and the forest open (the fireflies' recipe shown) and the stash `stash`. */
function saveWith(stash: Record<string, number>): Save {
  const s = defaultSave();
  s.worlds = { fairy: part(), hub: part(), forest: part() } as never;
  for (const [k, n] of Object.entries(stash)) addToStash(s, k, n);
  return s;
}
/** Enough for the fireflies (two bilberries, a butterfly, a star dust) and for the jumping potion. */
const BOTH = { berry: 2, butterfly: 1, stardust: 1, acorn: 2, feather: 1 };
const DAY = '2026-12-03', NEXT = '2026-12-04';

afterEach(() => { WORLD_POTIONS.on = true; potionPlaces.clear(); });

describe('a place wished', () => {
  it('none at first; the cat told of the forest\'s place - the fireflies wished; the place taken - wished no more', () => {
    const s = saveWith({});
    expect(wishedPotions(s)).toEqual([]);
    wishPlace(s.worlds.forest, 'forest');
    expect([s.worlds.forest.flags[wishFlag('forest')], wishedPotions(s)]).toEqual([true, ['firefly']]);
    s.worlds.forest.flags[placeFlag('forest')] = true;
    expect(wishedPotions(s)).toEqual([]);
  });

  it('the place\'s own word wishes it once said, not when the queue let it go unsaid', () => {
    const s = saveWith({});
    let said = false;
    const g = {
      save: s, ws: s.worlds.forest, worldId: 'forest', busy: false, started: () => true, persist: vi.fn(),
      hero: { root: new THREE.Object3D() }, speech: { later: (_k: string, _h?: number, o?: { then?: (said: boolean) => void }) => { o?.then?.(said); } },
    };
    const place = createPotionPlace(g as never, { potion: 'firefly', at: new THREE.Vector3(), r: 2, open: () => {} });
    place.update(0.1, true);
    expect(wishedPotions(s)).toEqual([]);              // left unsaid
    said = true;
    place.update(0.1, true);
    expect(wishedPotions(s)).toEqual(['firefly']);
    expect(g.persist).toHaveBeenCalled();
  });
});

describe('its potion first', () => {
  it('the cauldron calls to it before the first recipe it could brew; without a wish, as before', () => {
    const s = saveWith(BOTH);
    expect(brewable(s)!.id).toBe('jump');
    wishPlace(s.worlds.forest, 'forest');
    expect(brewable(s)!.id).toBe('firefly');
    s.supplies = { firefly: STOCK_MAX };               // no room for it: the first recipe again
    expect(brewable(s)!.id).toBe('jump');
  });

  it('the card chooses its recipe as it opens, the plain one before the strong one; none without room or wish', () => {
    const s = saveWith({});
    expect(wishedRecipe(s)).toBeNull();
    wishPlace(s.worlds.forest, 'forest');
    expect(wishedRecipe(s)!.id).toBe('firefly');       // chosen even when the finds lack: the cat then says where to get them
    expect(RECIPES.findIndex((r) => r.id === 'firefly')).toBeLessThan(RECIPES.findIndex((r) => r.id === 'firefly3'));
    s.supplies = { firefly: STOCK_MAX };
    expect(wishedRecipe(s)).toBeNull();
  });

  it('the board offers the finds its recipe lacks first', () => {
    const s = saveWith({ acorn: 1, feather: 1, berry: 1, butterfly: 1 });
    const before = offerKinds(s);
    wishPlace(s.worlds.forest, 'forest');
    const now = offerKinds(s);
    expect(now[0]).toBe('berry');                      // the fireflies lack a bilberry (the star dust is never offered)
    expect(now).not.toEqual(before);
  });
});

describe('the recipe of the day and a wish (the lead\'s word: never changed in the middle of a day)', () => {
  it('not shown yet today - the wished recipe; shown today - it stays all day; the wished one the next day', () => {
    const s = saveWith(BOTH);
    const first = recipeOfDay(s, DAY)!;
    expect(first.id).not.toBe('firefly');
    recipeShown(s, first, DAY);                        // the card showed it
    wishPlace(s.worlds.forest, 'forest');              // the cat tells of the burrow later that day
    expect(recipeOfDay(s, DAY)).toBe(first);           // the same all day
    expect(recipeOfDay(s, NEXT)!.id).toBe('firefly');  // the next day the wished one
  });

  it('a day whose recipe has not been shown yet: the wished one at once; brewed today - none, wish or not', () => {
    const s = saveWith(BOTH);
    wishPlace(s.worlds.forest, 'forest');
    expect(recipeOfDay(s, DAY)!.id).toBe('firefly');
    (s as RecipeDaySave).recipeDay = DAY;
    expect(recipeOfDay(s, DAY)).toBeNull();
  });

  it('shown today but no longer brewable: another by her level, not the wished one', () => {
    const s = saveWith(BOTH);
    recipeShown(s, RECIPES.find((r) => r.id === 'compass')!, DAY);   // two feathers, two butterflies: not in the stash
    wishPlace(s.worlds.forest, 'forest');
    const r = recipeOfDay(s, DAY)!;
    expect(r.id).not.toBe('compass');
    expect(r.id).not.toBe('firefly');
  });
});
