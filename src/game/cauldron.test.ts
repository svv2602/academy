/** The cauldron (./cauldron.ts, PLAY-26): recipes of open worlds only, nothing spent till the potion is done. */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { RECIPES, WORLD_POTIONS, brewable, canBrew, brewReady, finishBrew, putIn, shownRecipes, startBrew, stillToPut, wasBrewed, makesOf, type Recipe } from './cauldron';
import { STOCK_MAX, SUPPLIES, SUPPLY_IDS, WORLD_OF_POTION, WORLD_POTION_IDS } from './shop';
import { COLLECT_KINDS, tierOf, type CollectKind } from './collections';
import { setLang, t, type Key } from '../ui/strings';
import { drink, left } from './supplies';
import { addToStash } from './stash';

const world = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
const save = (worlds: string[]): Save => { const s = defaultSave(); s.worlds = Object.fromEntries(worlds.map((w) => [w, { ...world }])); return s; };
const FIREFLY = RECIPES.find((r) => r.id === 'firefly')!;
const ALL = ['fairy', 'hub', 'forest', 'sea', 'sweet', 'sky'];
/** The world before each world, in the order the game opens them. */
const BEFORE: Record<string, string> = { forest: 'fairy', sea: 'forest', sweet: 'sea', sky: 'sweet' };

describe('which recipes she sees', () => {
  it('four recipes, one of each potion of the worlds: three common finds of its own world and one of the world before it (2026-12-15)', () => {
    expect(RECIPES.map((r) => r.gives)).toEqual(['firefly', 'bubbles', 'light', 'cloud']);
    for (const id of WORLD_POTION_IDS) {
      const r = RECIPES.find((x) => x.gives === id)!;
      const own = Object.entries(r.need).filter(([k]) => COLLECT_KINDS[k as CollectKind].world === WORLD_OF_POTION[id]);
      const before = Object.entries(r.need).filter(([k]) => COLLECT_KINDS[k as CollectKind].world === BEFORE[WORLD_OF_POTION[id]]);
      expect(own.reduce((a, [, n]) => a + (n ?? 0), 0), id).toBe(3);
      expect(before.reduce((a, [, n]) => a + (n ?? 0), 0), id).toBe(1);
      expect(Object.keys(r.need), id).toHaveLength(own.length + before.length);
      for (const k of Object.keys(r.need)) expect(tierOf(k as CollectKind), `${id} ${k}`).toBe('common');   // no star dust, nothing rare or special
      expect(r.alt, id).toBeUndefined();
      expect(makesOf(r), id).toBe(2);                    // a brew makes two: one for the place or the resident, one for the wings
      expect(SUPPLIES.map((x) => x.id)).not.toContain(id);
    }
  });

  it('a recipe with a kind of a world not open is never shown, not even greyed (nothing she cannot make)', () => {
    expect(shownRecipes(save([]))).toEqual([]);
    expect(shownRecipes(save(['fairy']))).toEqual([]);
    expect(shownRecipes(save(['fairy', 'forest'])).map((r) => r.id)).toEqual(['firefly']);
    expect(shownRecipes(save(['fairy', 'forest'])).map((r) => r.id)).not.toContain('bubbles');   // the sea not open
    expect(shownRecipes(save(ALL))).toEqual([...RECIPES]);
  });

  it('the potions of the worlds stay hidden while their places are off', () => {
    expect(WORLD_POTIONS.on).toBe(true);
    WORLD_POTIONS.on = false;
    try { expect(shownRecipes(save(ALL))).toEqual([]); } finally { WORLD_POTIONS.on = true; }
  });
});

describe('brewing', () => {
  it('a find the recipe asks goes in; one it does not ask, or one more than the stash has, is refused; nothing spent before the end', () => {
    const s = save(['fairy', 'forest']);
    addToStash(s, 'cone', 1); addToStash(s, 'butterfly', 3); addToStash(s, 'shell', 5);
    const b = startBrew(FIREFLY);
    expect(putIn(s, b, 'shell')).toBe('refused');        // not in the recipe
    expect(putIn(s, b, 'cone')).toBe('put');
    expect(putIn(s, b, 'cone')).toBe('refused');        // the stash has one cone only
    expect(stillToPut(b, 'cone')).toBe(2);
    expect(putIn(s, b, 'butterfly')).toBe('put');
    expect(putIn(s, b, 'butterfly')).toBe('refused');    // the recipe asks one
    expect(brewReady(b)).toBe(false);
    expect(finishBrew(s, b)).toBe(false);
    expect(s.stash).toEqual({ cone: 1, butterfly: 3, shell: 5 });   // stopping half way cost nothing
  });

  it('done: exactly the recipe taken from the stash, two potions in the stock; the book is not touched', () => {
    const s = save(['fairy', 'forest']);
    s.worlds.fairy.found = [6, 7, 12];
    addToStash(s, 'cone', 4); addToStash(s, 'butterfly', 1);
    const b = startBrew(FIREFLY);
    for (let i = 0; i < 3; i++) putIn(s, b, 'cone');
    putIn(s, b, 'butterfly');
    expect(brewReady(b)).toBe(true);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.stash).toEqual({ cone: 1 });
    expect(s.supplies).toEqual({ firefly: 2 });
    expect(s.worlds.fairy.found).toEqual([6, 7, 12]);
    expect(s.brewed).toEqual(['firefly']);                   // the book's «Рецепти»: in colour from now on
    expect(wasBrewed(s, FIREFLY)).toBe(true);
    s.supplies = {};
    addToStash(s, 'cone', 2); addToStash(s, 'butterfly', 1);
    const again = startBrew(FIREFLY);
    for (let i = 0; i < 3; i++) putIn(s, again, 'cone');
    putIn(s, again, 'butterfly');
    expect(finishBrew(s, again)).toBe(true);
    expect(s.brewed).toEqual(['firefly']);                   // once, however often brewed
  });

  it('a brew not finished marks nothing brewed', () => {
    const s = save(['fairy', 'forest']);
    addToStash(s, 'cone', 1);
    const b = startBrew(FIREFLY); putIn(s, b, 'cone');
    expect(finishBrew(s, b)).toBe(false);
    expect(s.brewed).toBeUndefined();
    expect(wasBrewed(s, FIREFLY)).toBe(false);
  });

  it('a full stock of the potion brews nothing and spends nothing', () => {
    const s = save(['fairy', 'forest']);
    s.supplies = { firefly: STOCK_MAX - 1 };
    addToStash(s, 'cone', 3); addToStash(s, 'butterfly', 1);
    const b = startBrew(FIREFLY);
    expect(putIn(s, b, 'cone')).toBe('refused');
    expect(finishBrew(s, { recipe: FIREFLY, put: { cone: 3, butterfly: 1 } })).toBe(false);
    expect(s.stash).toEqual({ cone: 3, butterfly: 1 });
  });

  it('brewed and drunk: the stock goes down, the effect runs a minute', () => {
    const s = save(['fairy', 'forest']);
    addToStash(s, 'cone', 3); addToStash(s, 'butterfly', 1);
    const b = startBrew(FIREFLY);
    for (let i = 0; i < 3; i++) putIn(s, b, 'cone');
    putIn(s, b, 'butterfly');
    expect(finishBrew(s, b)).toBe(true);
    expect(drink(s, 'firefly')).toEqual({ effect: 'firefly' });
    expect([s.supplies, left(s, 'firefly')]).toEqual([{ firefly: 1 }, 60]);
  });
});

describe('the names of the potions', () => {
  it('every potion and helper has its name (the button of the row says it)', () => {
    setLang('uk');
    for (const id of SUPPLY_IDS) expect(t(`supn_${id}` as Key).length, `supn_${id}`).toBeGreaterThan(2);
  });
});

describe('the cauldron calls (brewable)', () => {
  it('the first recipe shown whose finds the stash holds and whose potion is not full; none - null', () => {
    const s = save(['fairy', 'forest']);
    expect(brewable(s)).toBeNull();
    addToStash(s, 'cone', 3);
    expect(brewable(s)).toBeNull();                        // a butterfly short
    addToStash(s, 'butterfly', 1);
    expect(brewable(s)?.id).toBe('firefly');
    s.supplies = { firefly: STOCK_MAX - 1 };
    expect(brewable(s)).toBeNull();                        // its potion has no room for two: nothing to call for
    const sea = save(ALL); sea.stash = { shell: 3, cone: 4, butterfly: 1 };
    expect(brewable(sea)?.id).toBe('firefly');
    sea.supplies = { firefly: STOCK_MAX };
    expect(brewable(sea)?.id).toBe('bubbles');
  });
});

describe('the fruits of the garden as a stand-in (a recipe with `alt`; none of the four has one)', () => {
  it('a fruit of a world stands in for that world\'s find; what is put in is what is spent', () => {
    const r: Recipe = { id: 't', gives: 'firefly', need: { butterfly: 1, acorn: 1 }, alt: { butterfly: 'fairyflower' } };
    const s = save(['fairy', 'forest']);
    addToStash(s, 'butterfly'); addToStash(s, 'fairyflower'); addToStash(s, 'acorn');
    expect(canBrew(s, r)).toBe(true);
    const b = startBrew(r);
    for (const k of ['butterfly', 'acorn'] as const) putIn(s, b, k);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.stash).toEqual({ fairyflower: 1 });
  });
});
