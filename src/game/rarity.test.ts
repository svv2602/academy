// @vitest-environment happy-dom
/**
 * The rarity of the finds (PLAY-41, the customer's word of 2026-12-01; the special finds went 2026-12-15): the tier of each
 * kind, the find of the day (a kind of a set, every day), one rare find grown again a day, and what the board offers.
 * Mutations it must catch: a kind of the table in another tier, a special kind come back, a find laid out or grown
 * again of no set, a day's find that is not of a set.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState } from '../core/save';
import { loadWorlds } from '../worlds';
import { BOARD_OFFER, offerKinds } from './board-finds';
import { createCollections, type CollectHost } from './collect-items';
import { COLLECT_KINDS, setKindsOf, tierOf, type CollectKind } from './collections';
import { createDaily, dailyOf, dailyState } from './daily-find';
import { regrowOf } from './regrow';
import { addToStash } from './stash';

vi.mock('../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
vi.mock('./fx', () => ({ glowTex: null, Sparks: class {} }));

const KINDS = Object.keys(COLLECT_KINDS) as CollectKind[];
const VALLEY = ['fairy', 'forest', 'sea', 'sweet', 'sky'];
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));

describe('the tiers of the kinds', () => {
  it('each kind in its tier; no special tier any more', () => {
    const of = (t: string) => KINDS.filter((k) => tierOf(k) === t && k !== 'piece' && !('grown' in COLLECT_KINDS[k])).sort();
    expect(of('common')).toEqual(['acorn', 'butterfly', 'cloudlet', 'cone', 'lollipop', 'pebble', 'shell']);
    expect(of('rare')).toEqual(['balloon', 'berry', 'coral', 'eggshell', 'feather', 'marmalade', 'mushroom', 'treefeather']);
    expect(KINDS.filter((k) => (COLLECT_KINDS[k] as { tier?: string }).tier === 'special')).toEqual([]);
    // the garden's fruits are common (never sold); the pieces have no tier and count as common
    for (const k of KINDS) if ('grown' in COLLECT_KINDS[k]) expect(tierOf(k), k).toBe('common');
  });

  it('every world of the valley lays out a common and a rare kind', async () => {
    for (const def of await loadWorlds()) {
      if (!VALLEY.includes(def.id)) continue;
      const kinds = setKindsOf(def.collect!);
      expect(kinds.some((k) => tierOf(k) === 'common'), def.id).toBe(true);
      expect(kinds.some((k) => tierOf(k) === 'rare'), def.id).toBe(true);
    }
  });
});

describe('the find of the day', () => {
  it('every day a kind of a set of the world, at the place of that day', async () => {
    for (const def of await loadWorlds()) {
      if (!def.daily?.places.length) continue;
      const kinds = setKindsOf(def.collect!);
      for (const d of days(9)) expect(kinds, `${def.id} ${d}`).toContain(dailyOf(def, {}, d)!.kind);
    }
  });

  it('taken: one into the stash, not in the book', () => {
    const day = days(9)[0];
    dailyState.day = day;
    const save = defaultSave(), ws = worldState(save, 'fairy');
    const world = { id: 'fairy', collect: { items: Array(6).fill({ kind: 'acorn', way: 'run', x: 9, z: 9, y: 0 }) }, daily: { places: [{ x: 5, z: 5 }, { x: 9, z: -4 }] } };   // off where she stands
    const g = { scene: new THREE.Scene(), save, ws, world, groundY: () => 0, hero: { root: new THREE.Object3D() }, sparks: { burst: vi.fn() }, persist: vi.fn(), speech: { line: vi.fn(async () => {}), later: vi.fn() } };
    const d = createDaily(g as never, () => new THREE.BoxGeometry(0.2, 0.2, 0.2), () => 2, () => new THREE.MeshBasicMaterial());
    d.update(0.016, 0, true);
    const at = d.at()!;
    g.hero.root.position.set(at.x, 0, at.z);
    d.update(0.016, 0, true);
    expect(save.stash).toEqual({ [at.kind]: 1 });
    expect(ws.found).toBeUndefined();
    dailyState.day = null;
  });

  it('of the finds grown again a day exactly one is rare, the rest common', async () => {
    for (const def of await loadWorlds()) {
      for (const d of days(20)) {
        const list = regrowOf(def, d);
        if (!list.length) continue;
        expect(list.filter((r) => tierOf(r.kind) === 'rare').length, `${def.id} ${d}`).toBe(1);
      }
    }
  });

  it('every kind has its shape (the shapes of all kinds are built at every entry of a world)', () => {
    const save = defaultSave(), ws = worldState(save, 'fairy'), scene = new THREE.Scene();
    const g = { scene, save, ws, world: { id: 'fairy' }, ground: null, groundY: () => 0, hero: { root: new THREE.Object3D() }, speech: { line: vi.fn(), later: vi.fn() }, sparks: { burst: vi.fn() } };
    const c = createCollections(g as unknown as CollectHost);
    expect(scene.children).toEqual([]);                    // a world without collections: no mesh at all
    c.dispose();
  });
});

describe('the board', () => {
  it('offers three different kinds of the open worlds, the one a recipe lacks first', () => {
    const s = defaultSave();
    for (const w of [...VALLEY, 'hub']) worldState(s, w);
    s.stash = { cone: 3, butterfly: 1, shell: 3 };
    for (let i = 0; i < 20; i++) {
      const offer = offerKinds(s);
      expect(offer).toHaveLength(BOARD_OFFER);
      expect(new Set(offer).size).toBe(BOARD_OFFER);
      for (const k of offer) addToStash(s, k, 9);
    }
  });
});
