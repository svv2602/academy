/** The cauldron (./cauldron.ts, PLAY-26): recipes of open worlds only, nothing spent till the potion is done. */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { RECIPES, WORLD_POTIONS, brewable, canBrew, brewReady, finishBrew, putIn, shownRecipes, startBrew, stillToPut, wasBrewed, type Recipe } from './cauldron';
import { STOCK_MAX, SUPPLIES, SUPPLY_IDS, WORLD_OF_POTION, WORLD_POTION_IDS } from './shop';
import { COLLECT_KINDS, type CollectKind } from './collections';
import { setLang, t, type Key } from '../ui/strings';
import { acting, drink } from './supplies';
import { addToStash } from './stash';

const world = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
const save = (worlds: string[]): Save => { const s = defaultSave(); s.worlds = Object.fromEntries(worlds.map((w) => [w, { ...world }])); return s; };
const JUMP = RECIPES.find((r) => r.id === 'jump')!;

describe('which recipes she sees', () => {
  it('every potion of the shop from the finds of the fairy world, and the rainbow from two worlds; 3 or 4 finds each', () => {
    const plain = RECIPES.filter((r) => !r.makes);
    expect(plain.map((r) => r.gives).sort()).toEqual(['bubbles', 'cloud', 'compass', 'firefly', 'funny', 'glow', 'jump', 'light', 'rainbow', 'speed']);
    const RAINBOW = RECIPES.find((r) => r.gives === 'rainbow')!;
    expect(Object.keys(RAINBOW.need)).toContain('treefeather');      // the feather of the Great Tree: the hub
    for (const r of RECIPES) { const n = Object.values(r.need).reduce((a, b) => a + (b ?? 0), 0); expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(4); }
  });

  it('a recipe with a kind of a world not open is never shown, not even greyed (nothing she cannot make)', () => {
    const mixed: Recipe = { id: 'rainbow', gives: 'glow', need: { acorn: 1, treefeather: 1 } };
    expect(shownRecipes(save([]), [mixed, JUMP])).toEqual([]);
    expect(shownRecipes(save(['fairy']), [mixed, JUMP])).toEqual([JUMP]);
    expect(shownRecipes(save(['fairy', 'hub']), [mixed, JUMP])).toEqual([mixed, JUMP]);
    // the fairy world alone: the five of the shop; the hub open too - the rainbow as well
    // (and the fairies' strong rainbow, PLAY-41: its finds are all of the fairy world)
    expect(shownRecipes(save(['fairy'])).map((r) => r.id)).toEqual(['speed', 'jump', 'glow', 'funny', 'compass', 'rainbow3']);
    expect(shownRecipes(save(['fairy', 'hub']))).toEqual([...RECIPES.slice(0, 6), RECIPES.find((r) => r.id === 'rainbow3')]);
  });

  it('the potions of the worlds (part C2): hidden until their places are in; then each once its worlds are open', () => {
    const all = ['fairy', 'hub', 'forest', 'sea', 'sweet', 'sky'];
    // on since every place is in (2026-11-30); off - the game as before them
    expect(WORLD_POTIONS.on).toBe(true);
    WORLD_POTIONS.on = false;
    try { expect(shownRecipes(save(all)).map((r) => r.id)).toEqual(['speed', 'jump', 'glow', 'funny', 'compass', 'rainbow', 'rainbow3']); } finally { WORLD_POTIONS.on = true; }
    try {
      expect(shownRecipes(save(['fairy', 'hub', 'forest'])).map((r) => r.id)).toContain('firefly');
      expect(shownRecipes(save(['fairy', 'hub', 'forest'])).map((r) => r.id)).not.toContain('bubbles');   // the sea not open
      expect(shownRecipes(save(all))).toEqual([...RECIPES]);
      // two finds of its own world, one of the world before it, a star dust; none sold in the shop
      for (const id of WORLD_POTION_IDS) {
        const r = RECIPES.find((x) => x.gives === id)!;
        const own = Object.entries(r.need).filter(([k]) => COLLECT_KINDS[k as CollectKind].world === WORLD_OF_POTION[id]);
        expect(own.reduce((a, [, n]) => a + (n ?? 0), 0)).toBe(2);
        expect(r.need.stardust).toBe(1);
        expect(SUPPLIES.map((x) => x.id)).not.toContain(id);
      }
    } finally { WORLD_POTIONS.on = true; }
  });
});

describe('brewing', () => {
  it('a find the recipe asks goes in; one it does not ask, or one more than the stash has, is refused; nothing spent before the end', () => {
    const s = save(['fairy']);
    addToStash(s, 'acorn', 1); addToStash(s, 'feather', 3); addToStash(s, 'mushroom', 5);
    const b = startBrew(JUMP);
    expect(putIn(s, b, 'mushroom')).toBe('refused');     // not in the recipe
    expect(putIn(s, b, 'acorn')).toBe('put');
    expect(putIn(s, b, 'acorn')).toBe('refused');        // the stash has one acorn only
    expect(stillToPut(b, 'acorn')).toBe(1);
    expect(putIn(s, b, 'feather')).toBe('put');
    expect(putIn(s, b, 'feather')).toBe('refused');      // the recipe asks one
    expect(brewReady(b)).toBe(false);
    expect(finishBrew(s, b)).toBe(false);
    expect(s.stash).toEqual({ acorn: 1, feather: 3, mushroom: 5 });   // stopping half way cost nothing
  });

  it('done: exactly the recipe taken from the stash, one potion in the stock; the book is not touched', () => {
    const s = save(['fairy']);
    s.worlds.fairy.found = [6, 7, 12];
    addToStash(s, 'acorn', 3); addToStash(s, 'feather', 1);
    const b = startBrew(JUMP);
    putIn(s, b, 'acorn'); putIn(s, b, 'acorn'); putIn(s, b, 'feather');
    expect(brewReady(b)).toBe(true);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.stash).toEqual({ acorn: 1 });
    expect(s.supplies).toEqual({ jump: 1 });
    expect(s.worlds.fairy.found).toEqual([6, 7, 12]);
    expect(s.brewed).toEqual(['jump']);                      // the book's «Рецепти»: in colour from now on
    expect(wasBrewed(s, JUMP)).toBe(true);
    addToStash(s, 'acorn', 1); addToStash(s, 'feather', 1);
    const again = startBrew(JUMP);
    putIn(s, again, 'acorn'); putIn(s, again, 'acorn'); putIn(s, again, 'feather');
    expect(finishBrew(s, again)).toBe(true);
    expect(s.brewed).toEqual(['jump']);                      // once, however often brewed
  });

  it('a brew not finished marks nothing brewed', () => {
    const s = save(['fairy']);
    addToStash(s, 'acorn', 1);
    const b = startBrew(JUMP); putIn(s, b, 'acorn');
    expect(finishBrew(s, b)).toBe(false);
    expect(s.brewed).toBeUndefined();
    expect(wasBrewed(s, JUMP)).toBe(false);
  });

  it('a full stock of the potion brews nothing and spends nothing', () => {
    const s = save(['fairy']);
    s.supplies = { jump: STOCK_MAX };
    addToStash(s, 'acorn', 2); addToStash(s, 'feather', 1);
    const b = startBrew(JUMP);
    expect(putIn(s, b, 'acorn')).toBe('refused');
    expect(finishBrew(s, { recipe: JUMP, put: { acorn: 2, feather: 1 } })).toBe(false);
    expect(s.stash).toEqual({ acorn: 2, feather: 1 });
  });
});

describe('the rainbow: brewed, not sold', () => {
  it('not in the shop; brewed from a butterfly, an acorn and a feather of the Tree; drunk - the rainbow acts a minute', () => {
    expect(SUPPLIES.map((x) => x.id)).not.toContain('rainbow');
    const s = save(['fairy', 'hub']);
    addToStash(s, 'butterfly'); addToStash(s, 'acorn'); addToStash(s, 'treefeather');
    const b = startBrew(RECIPES.find((r) => r.id === 'rainbow')!);
    for (const k of ['butterfly', 'acorn', 'treefeather'] as const) expect(putIn(s, b, k)).toBe('put');
    expect(finishBrew(s, b)).toBe(true);
    expect(s.supplies).toEqual({ rainbow: 1 });
    expect(drink(s, 'rainbow', { water: false, mysteries: null, random: () => 0 })).toEqual({ effect: 'rainbow' });
    expect(acting(s)).toEqual(['rainbow']);
  });
});

describe('the names of the potions', () => {
  it('every potion and helper has its name in both languages (the button of the row says it; the rainbow too)', () => {
    for (const lang of ['uk', 'ru'] as const) {
      setLang(lang);
      for (const id of SUPPLY_IDS) expect(() => t(`supn_${id}` as Key), `${lang} supn_${id}`).not.toThrow();
      for (const id of SUPPLY_IDS) expect(t(`supn_${id}` as Key).length, `${lang} supn_${id}`).toBeGreaterThan(2);
    }
    setLang('uk');
  });
});

describe('the cauldron calls (brewable)', () => {
  it('the first recipe shown whose finds the stash holds and whose potion is not full; none - null', () => {
    const s = save(['fairy']);
    expect(brewable(s)).toBeNull();
    addToStash(s, 'acorn', 2);
    expect(brewable(s)).toBeNull();                        // a feather short
    addToStash(s, 'feather', 1);
    expect(brewable(s)?.id).toBe('jump');
    s.supplies = { jump: STOCK_MAX };
    expect(brewable(s)).toBeNull();                        // its potion full: nothing to call for
    addToStash(s, 'butterfly', 1); addToStash(s, 'treefeather', 1);
    expect(brewable(s)).toBeNull();                        // the rainbow's hub not open
    expect(brewable(save(['fairy', 'hub']), RECIPES)).toBeNull();
    const both = save(['fairy', 'hub']); both.stash = { ...s.stash }; both.supplies = { ...s.supplies };
    expect(brewable(both)?.id).toBe('rainbow');
  });
});

describe('the fruits of the garden in the mixed recipes (src/game/garden.ts, README §6)', () => {
  it('a fruit of a world stands in for that world\'s find of another world than the potion\'s; only there', () => {
    const RAINBOW = RECIPES.find((r) => r.id === 'rainbow')!;
    for (const r of RECIPES) for (const [k, f] of Object.entries(r.alt ?? {})) {
      expect(COLLECT_KINDS[f as CollectKind].world).toBe(COLLECT_KINDS[k as CollectKind].world);
      expect('grown' in COLLECT_KINDS[f as CollectKind]).toBe(true);
      expect(r.need[k as CollectKind]).toBe(1);
    }
    const s = save(['fairy', 'hub']);
    addToStash(s, 'fairyflower'); addToStash(s, 'acorn'); addToStash(s, 'treefeather');
    expect(canBrew(s, RAINBOW)).toBe(true);
    expect(brewable(s)?.id).toBe('rainbow');
    const b = startBrew(RAINBOW);
    expect(putIn(s, b, 'wildberry')).toBe('refused');          // not a fruit of this recipe
    for (const k of ['fairyflower', 'acorn', 'treefeather'] as const) expect(putIn(s, b, k)).toBe('put');
    expect(putIn(s, b, 'fairyflower')).toBe('refused');        // the butterfly's place is taken
    expect(finishBrew(s, b)).toBe(true);
    expect(s.stash).toEqual({});                               // the flower spent, not a butterfly
    expect(s.supplies).toEqual({ rainbow: 1 });
  });

  it('a butterfly and a flower both in the stash: what is put in is what is spent', () => {
    const RAINBOW = RECIPES.find((r) => r.id === 'rainbow')!;
    const s = save(['fairy', 'hub']);
    addToStash(s, 'butterfly'); addToStash(s, 'fairyflower'); addToStash(s, 'acorn'); addToStash(s, 'treefeather');
    const b = startBrew(RAINBOW);
    for (const k of ['butterfly', 'acorn', 'treefeather'] as const) putIn(s, b, k);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.stash).toEqual({ fairyflower: 1 });
  });
});
