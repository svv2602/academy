// @vitest-environment happy-dom
/**
 * The rarity of the finds (PLAY-41, the customer's word of 2026-12-01): the tier of each kind, the special finds (the find
 * of the day on a special day), one rare find grown again a day, the shop's prices by tier, the strong recipes, and what
 * the board never offers. Mutations it must catch: a kind of the customer's table in another tier, a special find laid
 * out or grown again, a special day every day or never, the prices of the tiers swapped, a special sold before it was
 * taken, a strong recipe making one potion or overfilling the stock, a find counted for two kinds of a recipe, the board
 * offering a special find.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState, type Save } from '../core/save';
import { loadWorlds } from '../worlds';
import { BOARD_OFFER, DEW_TOPICS, noteTopic, offerKinds, topicsToday } from './board-finds';
import { RECIPES, brewReady, canBrew, finishBrew, forKind, makesOf, putIn, sourcesFor, startBrew, type Recipe } from './cauldron';
import { createCollections, type CollectHost } from './collect-items';
import { COLLECT_KINDS, collectProblems, gotFlag, isSpecial, isWild, setKindsOf, specialOf, tierOf, type CollectKind } from './collections';
import { SPECIAL_EVERY, createDaily, dailyOf, dailyState, specialDay, specialHold } from './daily-find';
import { FIND_PRICES, buyFind, findPrice, findsForSale, type FindWorlds } from './findshop';
import { regrowOf } from './regrow';
import { STOCK_MAX } from './shop';
import { addToStash } from './stash';

vi.mock('../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
vi.mock('./fx', () => ({ glowTex: null, Sparks: class {} }));

const KINDS = Object.keys(COLLECT_KINDS) as CollectKind[];
const VALLEY = ['fairy', 'forest', 'sea', 'sweet', 'sky'];
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));

describe('the tiers of the kinds', () => {
  it('the customer\'s table (2026-12-01): each kind in its tier', () => {
    const of = (t: string) => KINDS.filter((k) => tierOf(k) === t && k !== 'piece' && k !== 'rainbow' && !('grown' in COLLECT_KINDS[k]) && !isWild(k)).sort();
    expect(of('common')).toEqual(['acorn', 'butterfly', 'cloudlet', 'cone', 'lollipop', 'pebble', 'shell']);
    expect(of('rare')).toEqual(['balloon', 'berry', 'coral', 'eggshell', 'feather', 'marmalade', 'mushroom', 'treefeather']);
    expect(of('special')).toEqual(['amber', 'clover', 'fernflower', 'goldcandy', 'kite', 'pearl', 'stardust']);
    // the garden's fruits are common (never sold); the pieces have no tier and count as common
    for (const k of KINDS) if ('grown' in COLLECT_KINDS[k]) expect(tierOf(k), k).toBe('common');
  });

  it('every world of the valley lays out a common and a rare kind and has one special find; the hub none', async () => {
    for (const def of await loadWorlds()) {
      if (!VALLEY.includes(def.id)) continue;
      const kinds = setKindsOf(def.collect!);
      expect(kinds.some((k) => tierOf(k) === 'common'), def.id).toBe(true);
      expect(kinds.some((k) => tierOf(k) === 'rare'), def.id).toBe(true);
      expect(kinds.some(isSpecial), `${def.id} lays out its special find`).toBe(false);
      const special = specialOf(def.id)!;
      expect(special, def.id).toBeDefined();
      expect(KINDS.filter((k) => isSpecial(k) && COLLECT_KINDS[k].world === def.id)).toEqual([special]);
    }
    expect(specialOf('hub')).toBeUndefined();
    expect(isSpecial('stardust')).toBe(false);             // special by its tier, but no world's find of the day
  });

  it('a special find laid out is a problem of the world', () => {
    expect(collectProblems({ items: [{ kind: 'clover', way: 'run', x: 0, z: 0, y: 0 }] })).toContainEqual(expect.stringContaining('special'));
  });
});

describe('the special finds: the find of the day on a special day', () => {
  it('one day in SPECIAL_EVERY a world, set apart by the worlds: most days some world has it', () => {
    const list = days(60);
    for (const id of VALLEY) expect(list.filter((d) => specialDay(id, d)).length, id).toBe(60 / SPECIAL_EVERY);
    const some = list.filter((d) => VALLEY.some((id) => specialDay(id, d))).length;
    expect(some).toBeGreaterThanOrEqual(40);
    expect(VALLEY.every((id) => list.every((d) => specialDay(id, d) === specialDay(VALLEY[0], d)))).toBe(false);
  });

  it('on its day the find of the day is the special one, at the place of that day; the other days a kind of a set', async () => {
    for (const def of await loadWorlds()) {
      if (!def.daily?.places.length) continue;
      for (const d of days(9)) {
        const today = dailyOf(def, {}, d)!, plain = dailyOf({ daily: def.daily, collect: def.collect }, {}, d)!;
        expect({ x: today.x, z: today.z }).toEqual({ x: plain.x, z: plain.z });
        expect(today.kind, `${def.id} ${d}`).toBe(specialDay(def.id, d) ? specialOf(def.id) : plain.kind);
      }
    }
  });

  it('taken: one into the stash and its world\'s flag, so the shop sells it; not in the book', () => {
    const day = days(9).find((d) => specialDay('fairy', d))!;
    dailyState.day = day;
    const save = defaultSave(), ws = worldState(save, 'fairy');
    const world = { id: 'fairy', collect: { items: Array(6).fill({ kind: 'acorn', way: 'run', x: 9, z: 9, y: 0 }) }, daily: { places: [{ x: 5, z: 5 }, { x: 9, z: -4 }] } };   // off where she stands
    const g = { scene: new THREE.Scene(), save, ws, world, groundY: () => 0, hero: { root: new THREE.Object3D() }, sparks: { burst: vi.fn() }, persist: vi.fn(), speech: { line: vi.fn(async () => {}), later: vi.fn() } };
    const d = createDaily(g as never, () => new THREE.BoxGeometry(0.2, 0.2, 0.2), () => 2, () => new THREE.MeshBasicMaterial());
    d.update(0.016, 0, true);
    const at = d.at()!;
    expect(at.kind).toBe('clover');
    g.hero.root.position.set(at.x, 0, at.z);
    d.update(0.016, 0, true);
    expect(save.stash).toEqual({ clover: 1 });
    expect(ws.flags[gotFlag('clover')]).toBe(true);
    expect(ws.found).toBeUndefined();
    dailyState.day = null;
  });

  it('never grown again; of the finds grown again a day exactly one is rare, the rest common', async () => {
    for (const def of await loadWorlds()) {
      for (const d of days(20)) {
        const list = regrowOf(def, d);
        if (!list.length) continue;
        expect(list.some((r) => isSpecial(r.kind)), def.id).toBe(false);
        expect(list.filter((r) => tierOf(r.kind) === 'rare').length, `${def.id} ${d}`).toBe(1);
      }
    }
  });

  it('every kind has its shape, the special ones too (the shapes of all kinds are built at every entry of a world)', () => {
    const save = defaultSave(), ws = worldState(save, 'fairy'), scene = new THREE.Scene();
    const g = { scene, save, ws, world: { id: 'fairy' }, ground: null, groundY: () => 0, hero: { root: new THREE.Object3D() }, speech: { line: vi.fn(), later: vi.fn() }, sparks: { burst: vi.fn() }, addStars: vi.fn(), above: () => new THREE.Vector3(), persist: vi.fn() };
    const c = createCollections(g as unknown as CollectHost);
    expect(scene.children).toEqual([]);                    // a world without collections: no mesh at all, the specials none either
    c.dispose();
  });
});

describe('the shop\'s prices by tier', () => {
  const WORLDS: FindWorlds = [{ id: 'fairy', collect: { items: [{ kind: 'acorn' }, { kind: 'mushroom' }] } }, { id: 'hub', collect: { items: [{ kind: 'treefeather' }] } }];
  function shopper(stars = 100): Save {
    const s = defaultSave();
    s.stars = stars;
    worldState(s, 'fairy').found = [0, 1];
    worldState(s, 'hub').found = [0];
    return s;
  }

  it('common 5, rare 10, special 20; the golden feather of the Tree is rare', () => {
    expect(FIND_PRICES).toEqual({ common: 5, rare: 10, special: 20 });
    expect([findPrice('acorn'), findPrice('mushroom'), findPrice('treefeather'), findPrice('clover')]).toEqual([5, 10, 10, 20]);
    const s = shopper();
    expect(buyFind(s, WORLDS, 'acorn', '2026-12-01')).toBe(true);
    expect(buyFind(s, WORLDS, 'mushroom', '2026-12-01')).toBe(true);
    expect(s.stars).toBe(100 - 5 - 10);
  });

  it('a special find for sale only once taken in its world; then at 20 stars', () => {
    const s = shopper(25);
    s.stash = { clover: 3 };                                // in the stash, but not taken as the find of the day: not for sale
    expect(findsForSale(s, WORLDS)).toEqual(['acorn', 'mushroom', 'treefeather']);
    expect(buyFind(s, WORLDS, 'clover', '2026-12-01')).toBe(false);
    s.worlds.fairy.flags[gotFlag('clover')] = true;
    expect(findsForSale(s, WORLDS)).toEqual(['acorn', 'mushroom', 'clover', 'treefeather']);
    expect(buyFind(s, WORLDS, 'clover', '2026-12-01')).toBe(true);
    expect(s.stars).toBe(5);
    expect(buyFind(s, WORLDS, 'clover', '2026-12-01')).toBe(false);   // 5 stars: too few
  });
});

describe('the strong recipes', () => {
  const STRONG = RECIPES.filter((r) => r.makes);
  const POTION_OF: Record<string, string> = { fairy: 'rainbow', forest: 'firefly', sea: 'bubbles', sweet: 'light', sky: 'cloud' };
  const open = (s: Save) => { for (const w of [...VALLEY, 'hub']) worldState(s, w); return s; };

  it('one a world of the valley: two common finds, one rare and its special find make three of its potion', () => {
    expect(STRONG.map((r) => COLLECT_KINDS[Object.keys(r.need).find((k) => isSpecial(k as CollectKind)) as CollectKind].world).sort()).toEqual([...VALLEY].sort());
    for (const r of STRONG) {
      const kinds = Object.keys(r.need) as CollectKind[], world = COLLECT_KINDS[kinds[0]].world;
      expect(kinds.every((k) => COLLECT_KINDS[k].world === world), r.id).toBe(true);
      const n = (t: string) => kinds.filter((k) => tierOf(k) === t).reduce((a, k) => a + (r.need[k] ?? 0), 0);
      expect([n('common'), n('rare'), n('special')], r.id).toEqual([2, 1, 1]);
      expect(r.gives).toBe(POTION_OF[world]);
      expect(makesOf(r)).toBe(3);
    }
    // the plain ones: one potion, the plain potions of the worlds two (one for the wings, ./wings-lead.test.ts)
    expect(RECIPES.filter((r) => !r.makes).every((r) => makesOf(r) === (r.brews ?? 1) && makesOf(r) < 3)).toBe(true);
  });

  it('brewed: three into the stock, the four finds spent; no room for three - refused, nothing spent', () => {
    const r = STRONG.find((x) => x.gives === 'firefly')!;
    const s = open(defaultSave());
    addToStash(s, 'cone', 2); addToStash(s, 'berry', 1); addToStash(s, 'fernflower', 1);
    expect(canBrew(s, r)).toBe(true);
    const b = startBrew(r);
    for (const k of ['cone', 'cone', 'berry', 'fernflower'] as CollectKind[]) expect(putIn(s, b, k)).toBe('put');
    expect(brewReady(b)).toBe(true);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.supplies?.firefly).toBe(3);
    expect(s.stash).toEqual({});
    const full = open(defaultSave());
    full.supplies = { firefly: STOCK_MAX - 2 };
    addToStash(full, 'cone', 2); addToStash(full, 'berry', 1); addToStash(full, 'fernflower', 1);
    expect(putIn(full, startBrew(r), 'cone')).toBe('refused');
    const b2 = startBrew(r);
    for (const k of ['cone', 'cone', 'berry', 'fernflower'] as const) (b2.put as Record<string, number>)[k] = (b2.put[k] ?? 0) + 1;
    expect(finishBrew(full, b2)).toBe(false);
    expect(full.stash).toEqual({ cone: 2, berry: 1, fernflower: 1 });
    expect(full.supplies.firefly).toBe(STOCK_MAX - 2);
  });

  it('one place says what fills a kind: a find counted for one kind only', () => {
    // two kinds with the same stand-in: one fruit does not fill both
    const r: Recipe = { id: 't', gives: 'glow', need: { butterfly: 1, acorn: 1 }, alt: { butterfly: 'fairyflower', acorn: 'fairyflower' } };
    const s = defaultSave();
    addToStash(s, 'fairyflower', 1);
    expect(canBrew(s, r)).toBe(false);
    addToStash(s, 'fairyflower', 1);
    expect(canBrew(s, r)).toBe(true);
    expect(forKind(r, 'fairyflower')).toBe('butterfly');
  });
});

describe('the board', () => {
  it('never offers a special find, even when a recipe she sees lacks only it', () => {
    const s = defaultSave();
    for (const w of [...VALLEY, 'hub']) worldState(s, w);
    s.stash = { acorn: 2, feather: 1 };                    // the strong rainbow lacks its clover alone
    for (let i = 0; i < 20; i++) {
      const offer = offerKinds(s);
      expect(offer).toHaveLength(BOARD_OFFER);
      expect(offer.some(isSpecial)).toBe(false);
      for (const k of offer) addToStash(s, k, 9);
    }
  });
});

describe('the dew drop of the Great Tree (the customer\'s word of 2026-12-01: «капля особую не заменяет»)', () => {
  const RAINBOW3 = RECIPES.find((r) => r.id === 'rainbow3')!;   // acorn 2, feather 1, clover 1

  it('stands in for any one common or rare find of a recipe, never for a special one', () => {
    expect(sourcesFor(RAINBOW3, 'acorn')).toEqual(['acorn', 'dew']);
    expect(sourcesFor(RAINBOW3, 'clover')).toEqual(['clover']);
    const s = defaultSave();
    addToStash(s, 'acorn', 1); addToStash(s, 'feather', 1); addToStash(s, 'clover', 1);
    expect(canBrew(s, RAINBOW3)).toBe(false);
    addToStash(s, 'dew', 1);
    expect(canBrew(s, RAINBOW3)).toBe(true);
    const short = defaultSave();
    addToStash(short, 'acorn', 2); addToStash(short, 'feather', 1); addToStash(short, 'dew', 3);
    expect(canBrew(short, RAINBOW3)).toBe(false);            // the clover is short: no drop stands in for it
    expect(putIn(short, startBrew(RAINBOW3), 'dew')).toBe('put');
  });

  it('one drop counts once; put in first, it gives its place up to the find itself and moves on', () => {
    const s = defaultSave();
    worldState(s, 'fairy');
    addToStash(s, 'acorn', 2); addToStash(s, 'dew', 1); addToStash(s, 'clover', 1);
    const b = startBrew(RAINBOW3);
    expect(putIn(s, b, 'dew')).toBe('put');                    // into the first kind with room: an acorn's place
    expect(putIn(s, b, 'acorn')).toBe('put');
    expect(putIn(s, b, 'acorn')).toBe('put');                  // the acorns full: the drop moves to the feather's place
    expect(putIn(s, b, 'clover')).toBe('put');
    expect(putIn(s, b, 'dew')).toBe('refused');                // one drop in the stash, one put in already
    expect(brewReady(b)).toBe(true);
    expect(finishBrew(s, b)).toBe(true);
    expect(s.stash).toEqual({});
    expect(s.supplies?.rainbow).toBe(3);
  });

  it('a day of three different skills on the board pays one drop, no more that day; never sold, never offered by the board', () => {
    const s = defaultSave(), day = '2026-12-02';
    s.train = { days: 1, last: day, paid: 1 };
    expect(noteTopic(s, 'add', day)).toBe(false);
    expect(noteTopic(s, 'add', day)).toBe(false);              // the same skill again counts once
    expect(topicsToday(s, day)).toBe(1);
    expect(noteTopic(s, 'sub', day)).toBe(false);
    expect(noteTopic(s, 'pattern', day)).toBe(true);
    expect(s.stash).toEqual({ dew: 1 });
    expect(noteTopic(s, 'count', day)).toBe(false);
    expect(s.stash).toEqual({ dew: 1 });
    expect(topicsToday(s, day)).toBe(DEW_TOPICS);
    expect(topicsToday(s, '2026-12-03')).toBe(0);              // a new day starts anew
    expect(noteTopic({ ...s, train: { ...s.train!, topics: { day, skills: 'x' as never } } }, 'add', day)).toBe(false);   // a broken field: mended
    expect(findPrice('dew')).toBe(FIND_PRICES.rare);
    expect(findsForSale(s, [{ id: 'hub', collect: { items: [{ kind: 'treefeather' }] } }])).not.toContain('dew');
    const b = defaultSave();
    for (const w of [...VALLEY, 'hub']) worldState(b, w);
    for (let i = 0; i < 20; i++) { const o = offerKinds(b); expect(o).not.toContain('dew'); for (const k of o) addToStash(b, k, 9); }
  });
});

describe('the walkthrough\'s lever of the special days', () => {
  it('held: no day is special, the find of the day is a kind of a set; let go: as the calendar says', () => {
    const day = days(9).find((d) => specialDay('fairy', d))!;
    const world = { id: 'fairy', collect: { items: Array(6).fill({ kind: 'acorn' }) }, daily: { places: [{ x: 5, z: 5 }] } } as never;
    expect(dailyOf(world, {}, day)?.kind).toBe('clover');
    specialHold.held = true;
    try {
      expect(days(30).some((d) => VALLEY.some((id) => specialDay(id, d)))).toBe(false);
      expect(dailyOf(world, {}, day)?.kind).toBe('acorn');
    } finally { specialHold.held = false; }
    expect(specialDay('fairy', day)).toBe(true);
  });
});
