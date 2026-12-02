/**
 * The place of a world's potion (part C2b of the cauldron, ./potion-place.ts): nothing while the potions wait; near it
 * without the potion - the cat once a visit, only when the potion can be brewed; with it acting - taken once, the
 * world's own `open`, the flag and a point of the whole (./explore.ts).
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { WORLD_POTIONS } from './cauldron';
import { createPotionPlace, placeFlag, potionPlaces } from './potion-place';
import { exploreOf } from './explore';
import type { ArtifactWorld } from './artifacts';

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null });

function host(worlds: string[], worldId = 'forest') {
  const save: Save = defaultSave();
  save.worlds = Object.fromEntries(worlds.map((w) => [w, part()])) as never;
  const said: string[] = [];
  const g = {
    save, ws: save.worlds[worldId], worldId, busy: false, started: () => true, persist: vi.fn(),
    hero: { root: new THREE.Object3D() }, speech: { line: (k: string) => { said.push(k); return Promise.resolve(); }, later: (k: string, _hold?: number, o?: { then?: (said: boolean) => void }) => { said.push(k); o?.then?.(true); } },
  };
  return { g, save, said };
}

beforeEach(() => { WORLD_POTIONS.on = true; });
afterEach(() => { WORLD_POTIONS.on = true; potionPlaces.clear(); });

describe('a place of a world\'s potion', () => {
  it('the potion must be its world\'s', () => {
    const { g } = host(['fairy', 'hub', 'forest']);
    expect(() => createPotionPlace(g as never, { potion: 'bubbles', at: new THREE.Vector3(), r: 2, open: () => {} })).toThrow(/sea/);
  });

  it('near without the potion: the cat once a visit; with it acting: taken once, the world\'s open, a point', () => {
    const { g, save, said } = host(['fairy', 'hub', 'forest']), open = vi.fn();
    const place = createPotionPlace(g as never, { potion: 'firefly', at: new THREE.Vector3(10, 0, 0), r: 2, open });
    place.update(0.1, true);
    expect(said).toEqual([]);                          // far from it
    g.hero.root.position.set(9, 0, 0);
    place.update(0.1, true); place.update(0.1, true);
    expect(said).toEqual(['potion_place']);            // once
    expect(open).not.toHaveBeenCalled();
    save.effects = { firefly: 30 };
    expect(place.acting()).toBe(true);
    place.update(0.1, false);                          // not while she cannot move (a card, a scene)
    expect(open).not.toHaveBeenCalled();
    place.update(0.1, true); place.update(0.1, true);
    expect(open).toHaveBeenCalledTimes(1);
    expect(save.worlds.forest.flags[placeFlag('forest')]).toBe(true);
    expect(place.taken()).toBe(true);
    expect(g.persist).toHaveBeenCalled();
    const e = exploreOf(save, { id: 'forest', shelf: 1, secrets: ['a', 'b'] } as ArtifactWorld);
    expect(e.potion).toEqual({ got: 1, of: 1 });
    expect(e.need).toBe(Math.ceil((2 + 4) * 0.5));      // without the place and the ask
  });

  it('the cat\'s word waits for a quiet moment as long as she is at the place: asked once while it waits, told only when said, asked again when it left unsaid', () => {
    const { g, save } = host(['fairy', 'hub', 'forest']);
    const asked: ((said: boolean) => void)[] = [], opts: { life?: number; still?: () => boolean }[] = [];
    (g.speech as { later: unknown }).later = (_k: string, _hold?: number, o?: { life?: number; still?: () => boolean; then?: (said: boolean) => void }) => { asked.push(o!.then!); opts.push(o!); };
    save.stash = { feather: 9, acorn: 9, mushroom: 9, butterfly: 9, cone: 9, berry: 9 };
    const place = createPotionPlace(g as never, { potion: 'firefly', at: new THREE.Vector3(10, 0, 0), r: 2, open: () => {} });
    g.hero.root.position.set(10, 0, 0.5);
    place.update(0.1, true); place.update(0.1, true); place.update(0.1, true);
    expect(asked).toHaveLength(1);                       // it waits: not asked for every frame
    // a word of the place, not of a moment: no life of seconds (a task solved by the place is longer than any), it
    // waits while she is at its foot without the potion and leaves the queue when she is not
    expect(opts[0].life).toBe(Infinity);
    expect(opts[0].still!()).toBe(true);
    g.hero.root.position.set(30, 0, 0);
    expect(opts[0].still!()).toBe(false);
    g.hero.root.position.set(10, 0, 0.5);
    save.effects = { firefly: 30 };                      // the potion drunk while the word waits: no longer its subject
    expect(opts[0].still!()).toBe(false);
    save.effects = {};
    expect(opts[0].still!()).toBe(true);
    asked[0](false);                                     // the queue let it go unsaid (she walked away, a newer line took its place)
    place.update(0.1, true);
    expect(asked).toHaveLength(2);                       // still around: asked again
    asked[1](true);                                      // said
    place.update(0.1, true); place.update(0.1, true);
    expect(asked).toHaveLength(2);                       // once a visit
  });

  it('a place up high: in reach in height too', () => {
    const { g, save } = host(['fairy', 'hub', 'forest']), open = vi.fn();
    const place = createPotionPlace(g as never, { potion: 'firefly', at: new THREE.Vector3(0, 3, 0), r: 1, high: 0.8, open });
    save.effects = { firefly: 30 };
    place.update(0.1, true);
    expect(open).not.toHaveBeenCalled();
    g.hero.root.position.y = 2.5;
    place.update(0.1, true);
    expect(open).toHaveBeenCalled();
  });

  it('a place at the end of a way: the cat at its foot (hint), taken only up there', () => {
    const { g, save, said } = host(['fairy', 'hub', 'forest']), open = vi.fn();
    const place = createPotionPlace(g as never, { potion: 'firefly', at: new THREE.Vector3(0, 3, 0), r: 1, high: 0.8, hint: 5, open });
    g.hero.root.position.set(4, 0, 0);
    expect(place.around()).toBe(true);
    expect(place.near()).toBe(false);
    place.update(0.1, true);
    expect(said).toEqual(['potion_place']);
    save.effects = { firefly: 30 };
    place.update(0.1, true);
    expect(open).not.toHaveBeenCalled();               // at the foot: not yet
    g.hero.root.position.set(0.5, 2.6, 0);
    place.update(0.1, true);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('while the potions wait (WORLD_POTIONS off): never opens, the cat says nothing, no point', () => {
    WORLD_POTIONS.on = false;
    const { g, save, said } = host(['fairy', 'hub', 'forest']), open = vi.fn();
    const place = createPotionPlace(g as never, { potion: 'firefly', at: new THREE.Vector3(), r: 2, open });
    save.effects = { firefly: 30 };
    place.update(0.1, true);
    expect(open).not.toHaveBeenCalled();
    expect(said).toEqual([]);
    expect(place.acting()).toBe(false);
    expect(exploreOf(save, { id: 'forest', shelf: 1 } as ArtifactWorld).potion).toEqual({ got: 0, of: 0 });
  });
});
