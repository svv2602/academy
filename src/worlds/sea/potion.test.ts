// @vitest-environment happy-dom
/**
 * The place of the sea's potion (part C2b of the cauldron, ./potion.ts): the deep chest on the trench's arch - out of
 * her reach without the potion, the bubble carrying her up onto the arch's top with it, the chest's stars once.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../../core/save';
import { WORLD_POTIONS } from '../../game/cauldron';
import { placeFlag, potionPlaces } from '../../game/potion-place';
import { createWorldScope, type WorldScope } from '../../game/scope';
import { LANDMARKS } from './layout';
import { DEEP_LIFT_S, DEEP_UNDER, createSeaPotion, deepFoot, deepLiftAt, deepOf } from './potion';
import { SWIM } from './secrets';
import { height, support, tops } from './terrain';

vi.mock('../../core/audio', () => ({ sfx: () => {} }));

function host() {
  const save = defaultSave();
  // the worlds of its recipe open (the shells of the sea, a cone of the forest, the hub's star dust): it can be brewed
  save.worlds = Object.fromEntries(['fairy', 'hub', 'forest', 'sea'].map((w) => [w, { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }])) as never;
  const said: string[] = [];
  const stars = vi.fn();
  const g = {
    save, ws: save.worlds.sea, worldId: 'sea', busy: false, started: () => true, persist: vi.fn(),
    hero: { root: new THREE.Object3D() }, scene: new THREE.Scene(), cam: { focus: null as THREE.Vector3 | null },
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); }, later: (k: string, _hold?: number, o?: { then?: (said: boolean) => void }) => { said.push(k); o?.then?.(true); } },
    sparks: { burst: vi.fn() }, addStars: stars, above: (p: THREE.Vector3) => p.clone(),
  };
  return { g, save, said, stars };
}
/** The chest's shut shape as it was made (the first geometry it had). */
const shutOf = (g: { scene: THREE.Scene }) => (g.scene.userData.shut as THREE.BufferGeometry);
const run = (p: ReturnType<typeof createSeaPotion>, s: number) => { for (let t = 0; t < s; t += 0.05) p.update(0.05, t, true); };

let scope: WorldScope;
beforeEach(() => { WORLD_POTIONS.on = true; scope = createWorldScope(new THREE.Scene()); });
afterEach(() => { scope.dispose(); WORLD_POTIONS.on = true; potionPlaces.clear(); tops.length = 0; });

describe('the deep chest on the trench\'s arch', () => {
  it('stands on the arch\'s middle stone, high over the trench; the bubble ends on its top, set down off the middle', () => {
    const d = deepOf(), L = LANDMARKS.trench;
    expect([d.x, d.z]).toEqual([L.x, L.z]);
    expect(d.top - height(d.x, d.z)).toBeGreaterThan(8);
    const from = new THREE.Vector3(d.x + 3, height(d.x + 3, d.z) + SWIM, d.z);
    expect(deepLiftAt(0, from).distanceTo(from)).toBeCloseTo(0, 6);
    const end = deepLiftAt(DEEP_LIFT_S, from);
    expect(end.y).toBeCloseTo(d.top + SWIM, 6);
    expect(Math.hypot(end.x - d.x, end.z - d.z)).toBeLessThan(d.r);
  });

  it('without the potion: out of her reach, the cat tells of it at the foot, the camera looks up at it once', () => {
    const { g, said } = host(), p = createSeaPotion(g as never, scope), d = deepOf();
    // she swims in to its foot (from just outside it)
    const hp = g.hero.root.position.set(d.x + DEEP_UNDER + 0.3, height(d.x, d.z) + SWIM, d.z);
    p.update(0.05, 0, true);
    hp.x = d.x + DEEP_UNDER - 0.5;
    run(p, 1);
    expect(p.lifting()).toBe(false);
    expect(hp.y).toBeLessThan(d.top);
    expect(said).toEqual(['potion_place']);
    expect(g.cam.focus).not.toBeNull();
    run(p, 4);
    expect(g.cam.focus).toBeNull();
    // her support up there is the arch's top only for feet near it
    expect(support(d.x, d.z, hp.y)).toBeNull();
    expect(support(d.x, d.z, d.top)).toBe(d.top);
  });

  it('with the potion: at the foot the bubble lifts her onto the top, the chest opens once - its stars, the flag', () => {
    const { g, save, stars } = host(), p = createSeaPotion(g as never, scope), d = deepOf();
    g.scene.userData.shut = (g.scene.getObjectByName('potion-chest') as THREE.Mesh).geometry;
    save.effects = { bubbles: 60 };
    const hp = g.hero.root.position.set(d.x + 3, height(d.x + 3, d.z) + SWIM, d.z);
    p.update(0.05, 0, true);
    expect(p.lifting()).toBe(true);
    run(p, DEEP_LIFT_S + 0.5);
    expect(hp.y).toBeCloseTo(d.top + SWIM, 3);
    expect(save.worlds.sea.flags[placeFlag('sea')]).toBe(true);
    const chest = g.scene.getObjectByName('potion-chest') as THREE.Mesh;
    expect(chest.geometry.getAttribute('position').count).toBeGreaterThan(0);
    expect(chest.geometry).not.toBe(shutOf(g));
    expect(stars).toHaveBeenCalledTimes(1);
    expect(stars.mock.calls[0][0]).toBeGreaterThan(0);
    run(p, 1);
    expect(stars).toHaveBeenCalledTimes(1);
  });

  it('put at its foot (a teleport of the measures): no glance - the camera keeps to her until she walks in herself', () => {
    const { g } = host(), p = createSeaPotion(g as never, scope), d = deepOf();
    g.hero.root.position.set(d.x + 2, 0, d.z);
    run(p, 1);
    expect(g.cam.focus).toBeNull();
    g.hero.root.position.set(d.x + DEEP_UNDER + 0.3, 0, d.z);
    p.update(0.05, 0, true);
    g.hero.root.position.x -= 0.8;
    p.update(0.05, 0, true);
    expect(g.cam.focus).not.toBeNull();
  });

  it('its foot (the walkthrough\'s item): under the arch, within its reach, clear of the arch\'s legs', () => {
    const d = deepOf(), f = deepFoot(), r = Math.hypot(f.x - d.x, f.z - d.z);
    expect(r).toBeLessThan(DEEP_UNDER - 1);
    expect(r).toBeGreaterThan(1.5);
  });

  it('far from the arch the potion lifts nothing; with the places off nothing happens at all', () => {
    const { g, save, said } = host(), p = createSeaPotion(g as never, scope), d = deepOf();
    save.effects = { bubbles: 60 };
    g.hero.root.position.set(d.x + DEEP_UNDER + 3, 0, d.z);
    run(p, 1);
    expect(p.lifting()).toBe(false);
    WORLD_POTIONS.on = false;
    g.hero.root.position.set(d.x + 2, 0, d.z);
    run(p, 1);
    expect([p.lifting(), p.place.taken(), said]).toEqual([false, false, []]);
  });
});
