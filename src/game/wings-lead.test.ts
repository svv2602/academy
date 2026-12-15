/**
 * The way to a world's wings (./wings-lead.ts, ./potion-wish.ts; the customer's «ок, делаем» of 2026-12-14): the card of
 * the wings short of their potion wishes it - the cauldron's call, its card and the board take it first -, the sparkles
 * of the world lead to a find of the recipe while the stash lacks it, else to the way to the Tree, and back to the
 * resident once the potion is hers; the plain potions of the worlds brew two.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { RECIPES, brewable, finishBrew, makesOf, roomFor, startBrew, wishedRecipe } from './cauldron';
import { offerKinds } from './board-finds';
import { WINGS_WISH, wishWings, wingsWish, wishedPotions } from './potion-wish';
import { STOCK_MAX, WORLD_POTION_IDS } from './shop';
import { addToStash } from './stash';
import { kindsShort, wingsLead } from './wings-lead';
import type { WingsOffer } from './world-wings';

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null });
const LEAF: WingsOffer = { who: 'ash', wings: 'wings_leaf', potion: 'firefly', price: 20 };
function forest(stash: Record<string, number> = {}, wished = true): Save {
  const s = defaultSave();
  s.worlds = { fairy: part(), hub: part(), forest: part() } as never;
  if (wished) wishWings(s.worlds.forest);
  for (const [k, n] of Object.entries(stash)) addToStash(s, k, n);
  return s;
}
const CONE_NEAR = { kind: 'cone', pos: { x: 2, z: 0, id: 'near' } }, CONE_FAR = { kind: 'cone', pos: { x: 30, z: 0, id: 'far' } }, SHELL = { kind: 'shell', pos: { x: 1, z: 0, id: 'shell' } };
const TREE = { x: 0, z: 40, id: 'tree' }, ASH = { x: -10, z: 5, id: 'ash' };
const at = (finds = [CONE_FAR, SHELL, CONE_NEAR]) => ({ hero: { x: 0, z: 0 }, finds, tree: TREE, resident: ASH });

describe('the wish of the wings', () => {
  it('wished while none of its potion is in her stock: the cauldron calls to it, its card opens on it, the board offers its finds first', () => {
    const s = forest({ cone: 3, butterfly: 1, acorn: 2, feather: 1 });
    expect(wingsWish(s, 'forest')).toBe(true);
    expect(wishedPotions(s)).toEqual(['firefly']);
    expect(brewable(s)?.gives).toBe('firefly');
    expect(wishedRecipe(s)?.id).toBe('firefly');
    const short = forest({ acorn: 2, feather: 1 });
    expect(offerKinds(short).slice(0, 2)).toEqual(['cone', 'butterfly']);
    s.supplies = { firefly: 1 };
    expect(wingsWish(s, 'forest')).toBe(false);
    expect(wishedPotions(s)).toEqual([]);
  });
  it('the wings hers: the wish is taken back, nothing else wished', () => {
    const s = forest();
    wishWings(s.worlds.forest, false);
    expect(s.worlds.forest.flags[WINGS_WISH]).toBeUndefined();
    expect(wishedPotions(s)).toEqual([]);
  });
});

describe('where the sparkles lead for the wings', () => {
  it('no potion, finds of the recipe short: to the nearest such find, not one of another kind', () => {
    const s = forest({ butterfly: 1 });
    expect(kindsShort(s, LEAF)).toEqual(['cone']);
    expect(wingsLead(s, 'forest', LEAF, at())).toBe(CONE_NEAR.pos);
  });
  it('no potion, the finds in the stash - or none left to take: to the way to the Tree', () => {
    expect(wingsLead(forest({ cone: 3, butterfly: 1 }), 'forest', LEAF, at())).toBe(TREE);
    expect(wingsLead(forest(), 'forest', LEAF, at([]))).toBe(TREE);
    expect(wingsLead(forest(), 'forest', LEAF, { ...at([]), tree: null })).toBeNull();   // the sea: no arch to the Tree
  });
  it('the potion hers: back to the resident with the wings', () => {
    const s = forest();
    s.supplies = { firefly: 2 };
    expect(wingsLead(s, 'forest', LEAF, at())).toBe(ASH);
  });
  it('nothing without the card short of the potion, or once the wings are hers', () => {
    expect(wingsLead(forest({}, false), 'forest', LEAF, at())).toBeNull();
    const s = forest();
    s.owned.push('wings_leaf');
    expect(wingsLead(s, 'forest', LEAF, at())).toBeNull();
    expect(wingsLead(forest(), 'forest', null, at())).toBeNull();
  });
});

describe('the plain potions of the worlds brew two', () => {
  it('each plain recipe of a world makes two, still a plain recipe (not on the strong page)', () => {
    for (const p of WORLD_POTION_IDS) {
      const r = RECIPES.find((x) => x.gives === p && !x.makes)!;
      expect(makesOf(r), p).toBe(2);
    }
    expect(RECIPES.filter((r) => !r.makes && !(WORLD_POTION_IDS as readonly string[]).includes(r.gives)).every((r) => makesOf(r) === 1)).toBe(true);
  });
  it('a brew puts two in her stock; no room for two below STOCK_MAX - refused, nothing spent', () => {
    const s = forest({ cone: 3, butterfly: 1 });
    const r = RECIPES.find((x) => x.id === 'firefly')!, b = startBrew(r);
    Object.assign(b.put, r.need);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.supplies?.firefly).toBe(2);
    s.supplies = { firefly: STOCK_MAX - 1 };
    expect(roomFor(s, r)).toBe(false);
  });
});
