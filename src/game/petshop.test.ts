import { beforeEach, describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { PET_ITEMS, buy, canBuy, equipPet, petItemState, petOpen, petWorn, priceOf } from './shop';
import { PET_GEAR } from './petgear';

// The things of the pets (decision of 2026-11-20): bought as the heroine's, kept in `owned`, one worn on each pet;
// the fawn's only once it is found.
// (The deal of the day and the rare things sold only by it are gone, 2026-12-15: the golden bell and the star crown have their price.)
let s: Save;
beforeEach(() => { s = defaultSave(); s.stars = 1000; });
const withFawn = (x: Save) => { x.pets = ['fawn']; return x; };
describe('the catalog of the pets', () => {
  it('has the things and prices of the plan: three of each pet and one at 30 each, and the gifts of a trade for the fawn, the owlet and Bulchik', () => {
    expect(Object.fromEntries(PET_ITEMS.map((x) => [x.id, [x.pet, x.price]]))).toEqual({
      cat_collar: ['cat', 15], cat_bow: ['cat', 15], cat_hat: ['cat', 25], cat_gold_bell: ['cat', 30],
      fawn_wreath: ['fawn', 15], fawn_ribbon: ['fawn', 15], fawn_bell: ['fawn', 20], fawn_star_crown: ['fawn', 30],
      // a character's gift for a trade (PLAY-28): never sold, no price
      fawn_leaf_bow: ['fawn', undefined],
      owlet_leaf_scarf: ['owlet', undefined],
      owlet_berry_beret: ['owlet', undefined],   // a resident's gift for a fruit of the garden (part C3)
      bulchik_coral_necklace: ['bulchik', undefined],
    });
  });
  it('every thing has its model on the bone of its own pet (src/game/petgear.ts)', () => {
    expect(PET_ITEMS.map((x) => [x.id, x.pet])).toEqual(Object.entries(PET_GEAR).map(([id, g]) => [id, g.pet]));
  });
});

describe('buying and wearing a thing of a pet', () => {
  it('bought by buy at its price, kept in owned, put on by equipPet', () => {
    expect(canBuy(s, 'cat_bow')).toBe(true);
    expect(buy(s, 'cat_bow')).toBe(true);
    expect(s.stars).toBe(985);
    expect(s.owned).toContain('cat_bow');
    expect(canBuy(s, 'cat_bow')).toBe(false);   // kept for ever: never bought twice
    expect(equipPet(s, 'cat', 'cat_bow')).toBe(true);
    expect(petWorn(s, 'cat')).toBe('cat_bow');
    expect(petItemState(s, 'cat_bow')).toEqual({ kind: 'owned', worn: true });
    expect(equipPet(s, 'cat', null)).toBe(true);
    expect(petWorn(s, 'cat')).toBe(null);
  });
  it('refuses a thing she has not got, or one of another pet, the save as it was', () => {
    expect(equipPet(s, 'cat', 'cat_hat')).toBe(false);
    s.owned.push('fawn_wreath');
    expect(equipPet(s, 'cat', 'fawn_wreath')).toBe(false);
    expect(s.petGear).toBeUndefined();
  });
  it('a damaged petGear wears nothing: an unknown id, one not bought, one of another pet', () => {
    s.owned.push('fawn_bell');
    for (const id of ['x', 'cat_hat', 'fawn_bell']) { s.petGear = { cat: id }; expect(petWorn(s, 'cat'), id).toBe(null); }
  });
  it('short of stars: the stars still needed, and buy refuses', () => {
    s.stars = 10;
    expect(petItemState(s, 'cat_hat')).toEqual({ kind: 'price', price: 25, short: 15 });
    expect(buy(s, 'cat_hat')).toBe(false);
    expect(s.stars).toBe(10);
  });
});

describe('the fawn\'s things only once the fawn is found', () => {
  it('not for sale before, for sale after', () => {
    expect(petOpen(s, 'cat')).toBe(true);
    expect(petOpen(s, 'fawn')).toBe(false);
    expect(canBuy(s, 'fawn_wreath')).toBe(false);
    withFawn(s);
    expect(petOpen(s, 'fawn')).toBe(true);
    expect(canBuy(s, 'fawn_wreath')).toBe(true);
  });
  it('found by the flag of its world in an older save', () => {
    s.worlds.fairy = { ...(s.worlds.fairy ?? {}), flags: { pet: true } } as never;
    expect(petOpen(s, 'fawn')).toBe(true);
  });
});

describe('the things once rare: an ordinary price on every day', () => {
  it.each(['cat_gold_bell', 'fawn_star_crown'])('%s: 30 stars, bought once, hers for good', (id) => {
    withFawn(s);
    expect(priceOf(s, id)).toBe(30);
    expect(petItemState(s, id)).toEqual({ kind: 'price', price: 30, short: 0 });
    expect(buy(s, id)).toBe(true);
    expect(s.stars).toBe(970);
    expect(s.owned).toContain(id);
    expect(petItemState(s, id)).toEqual({ kind: 'owned', worn: false });
  });
});
