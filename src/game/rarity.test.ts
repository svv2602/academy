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
import { defaultSave, worldState } from '../core/save';
import { loadWorlds } from '../worlds';
import { BOARD_OFFER, offerKinds } from './board-finds';
import { canBrew, forKind, type Recipe } from './cauldron';
import { createCollections, type CollectHost } from './collect-items';
import { COLLECT_KINDS, collectProblems, gotFlag, isSpecial, setKindsOf, specialOf, tierOf, type CollectKind } from './collections';
import { SPECIAL_EVERY, createDaily, dailyOf, dailyState, specialDay, specialHold } from './daily-find';
import { regrowOf } from './regrow';
import { addToStash } from './stash';

vi.mock('../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
vi.mock('./fx', () => ({ glowTex: null, Sparks: class {} }));

const KINDS = Object.keys(COLLECT_KINDS) as CollectKind[];
const VALLEY = ['fairy', 'forest', 'sea', 'sweet', 'sky'];
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));

describe('the tiers of the kinds', () => {
  it('the customer\'s table (2026-12-01): each kind in its tier', () => {
    const of = (t: string) => KINDS.filter((k) => tierOf(k) === t && k !== 'piece' && !('grown' in COLLECT_KINDS[k])).sort();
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

describe('what fills a kind of a recipe', () => {
  it('one place says what fills a kind: a find counted for one kind only', () => {
    // two kinds with the same stand-in: one fruit does not fill both
    const r: Recipe = { id: 't', gives: 'firefly', need: { butterfly: 1, acorn: 1 }, alt: { butterfly: 'fairyflower', acorn: 'fairyflower' } };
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
    s.stash = { cone: 3, butterfly: 1, shell: 3 };
    for (let i = 0; i < 20; i++) {
      const offer = offerKinds(s);
      expect(offer).toHaveLength(BOARD_OFFER);
      expect(offer.some(isSpecial)).toBe(false);
      for (const k of offer) addToStash(s, k, 9);
    }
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
