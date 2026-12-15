/**
 * The potion she wants (PLAY-48, ./potion-wish.ts): a place told of is wished until taken, and the cauldron's call, the
 * card's choice and the magic board take its potion first.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { WORLD_POTIONS, brewable, wishedRecipe } from './cauldron';
import { offerKinds } from './board-finds';
import { createPotionPlace, potionPlaces } from './potion-place';
import { placeFlag, wishFlag, wishPlace, wishedPotions } from './potion-wish';
import { STOCK_MAX } from './shop';
import { addToStash } from './stash';

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null });
/** A save with the fairies, the hub, the forest and the sea open (the recipes of both shown) and the stash `stash`. */
function saveWith(stash: Record<string, number>): Save {
  const s = defaultSave();
  s.worlds = { fairy: part(), hub: part(), forest: part(), sea: part() } as never;
  for (const [k, n] of Object.entries(stash)) addToStash(s, k, n);
  return s;
}
/** Enough for the fireflies (three cones, a butterfly) and for the bubbles (three shells, a cone). */
const BOTH = { cone: 4, butterfly: 1, shell: 3 };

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
    expect(brewable(s)!.id).toBe('firefly');
    wishPlace(s.worlds.sea, 'sea');
    expect(brewable(s)!.id).toBe('bubbles');
    s.supplies = { bubbles: STOCK_MAX };               // no room for it: the first recipe again
    expect(brewable(s)!.id).toBe('firefly');
  });

  it('the card chooses its recipe as it opens; none without room or wish', () => {
    const s = saveWith({});
    expect(wishedRecipe(s)).toBeNull();
    wishPlace(s.worlds.forest, 'forest');
    expect(wishedRecipe(s)!.id).toBe('firefly');       // chosen even when the finds lack: the cat then says where to get them
    s.supplies = { firefly: STOCK_MAX };
    expect(wishedRecipe(s)).toBeNull();
  });

  it('the board offers the finds its recipe lacks first', () => {
    const s = saveWith({ acorn: 1, feather: 1, cone: 3 });
    const before = offerKinds(s);
    expect(before[0]).toBe('butterfly');               // the recipe nearest to done: the fireflies lack a butterfly
    wishPlace(s.worlds.sea, 'sea');
    const now = offerKinds(s);
    expect(now[0]).toBe('shell');                      // the bubbles she wants lack shells
    expect(now).not.toEqual(before);
  });
});
