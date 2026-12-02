// @vitest-environment happy-dom
/**
 * The place of the Sweet Land's potion (part C2b of the cauldron, ./potion.ts): the lollipop on the cake's top tier -
 * her jump light by the cake only with the potion, the tiers she stands on out of reach without it, the lollipop's
 * stars and a lollipop into the stock once.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GRAVITY, tuning } from '../../core/tuning';
import { defaultSave } from '../../core/save';
import { WORLD_POTIONS } from '../../game/cauldron';
import { placeFlag, potionPlaces } from '../../game/potion-place';
import { createWorldScope, type WorldScope } from '../../game/scope';
import { CAKE } from './layout';
import { CAKE_NEAR, LIGHT_JUMP, cakeFoot, cakeTops, createSweetPotion } from './potion';
import { colliders, ground, jump, resolve, support, tops } from './terrain';

vi.mock('../../core/audio', () => ({ sfx: () => {} }));

function host() {
  const save = defaultSave();
  // the worlds of its recipe open (the marmalade here, a coral of the sea, the hub's star dust): it can be brewed
  save.worlds = Object.fromEntries(['fairy', 'hub', 'forest', 'sea', 'sweet'].map((w) => [w, { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }])) as never;
  const said: string[] = [], stars = vi.fn();
  const g = {
    save, ws: save.worlds.sweet, worldId: 'sweet', busy: false, started: () => true, persist: vi.fn(),
    hero: { root: new THREE.Object3D() }, scene: new THREE.Scene(), cam: { focus: null as THREE.Vector3 | null },
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); }, later: (k: string, _hold?: number, o?: { then?: (said: boolean) => void }) => { said.push(k); o?.then?.(true); } },
    sparks: { burst: vi.fn() }, addStars: stars, above: (p: THREE.Vector3) => p.clone(),
  };
  return { g, save, said, stars };
}
const run = (p: ReturnType<typeof createSweetPotion>, s: number) => { for (let t = 0; t < s; t += 0.05) p.update(0.05, t, true); };

let scope: WorldScope;
beforeEach(() => { WORLD_POTIONS.on = true; scope = createWorldScope(new THREE.Scene()); });
afterEach(() => { scope.dispose(); WORLD_POTIONS.on = true; potionPlaces.clear(); tops.length = 0; colliders.length = 0; });

describe('the lollipop on the cake', () => {
  it('lies on the top tier, off the candle; a light jump clears a tier, her own does not', () => {
    const c = cakeTops(), d = Math.hypot(c.lolly.x - CAKE.x, c.lolly.z - CAKE.z);
    expect(c.lolly.y).toBe(c.tiers[2].top);
    expect(d).toBeGreaterThan(CAKE.candleR + 0.5);
    expect(d).toBeLessThan(CAKE.tiers[2].r - 0.5);
    const high = (v: number) => (v * v) / (2 * GRAVITY), step = Math.max(...CAKE.tiers.map((t) => t.h));
    expect(high(tuning.jump)).toBeLessThan(CAKE.tiers[0].h);
    expect(high(tuning.jump * LIGHT_JUMP)).toBeGreaterThan(step + 0.3);
  });

  it('the tiers: each a top she stands on once up there, a wall to the next; out of reach from the ground', () => {
    const { g } = host();
    createSweetPotion(g as never, scope);
    const c = cakeTops();
    expect(support(CAKE.x, CAKE.z + 6, c.base)).toBeNull();
    expect(support(CAKE.x, CAKE.z + 6, c.tiers[0].top)).toBe(c.tiers[0].top);
    expect(support(CAKE.x, CAKE.z + 4, c.tiers[1].top)).toBe(c.tiers[1].top);
    expect(support(CAKE.x, CAKE.z + 2.5, c.tiers[2].top)).toBe(c.tiers[2].top);
    // on the first tier the second's side stops her; on the second she walks in
    const p = { x: CAKE.x, z: CAKE.z + 4, y: c.tiers[0].top };
    resolve(p, 0.4);
    expect(Math.hypot(p.x - CAKE.x, p.z - CAKE.z)).toBeGreaterThan(CAKE.tiers[1].r);
    const q = { x: CAKE.x, z: CAKE.z + 4, y: c.tiers[1].top };
    resolve(q, 0.4);
    expect(q.z).toBeCloseTo(CAKE.z + 4, 6);
  });

  it('the jump is light only with the potion acting and by the cake; the cat and the camera at its foot once', () => {
    const { g, save, said } = host(), p = createSweetPotion(g as never, scope);
    const l = cakeTops().lolly;           // its foot: within CAKE_NEAR of the lollipop
    g.hero.root.position.set(l.x, 0, l.z + CAKE_NEAR + 0.3);
    p.update(0.05, 0, true);
    g.hero.root.position.z -= 0.8;      // walks in to its foot
    run(p, 0.5);
    expect(ground.jumpScale?.()).toBe(1);
    expect(said).toEqual(['potion_place']);
    expect(g.cam.focus).not.toBeNull();
    save.effects = { light: 60 };
    run(p, 0.1);
    expect(jump.scale).toBe(LIGHT_JUMP);
    g.hero.root.position.set(CAKE.x, 0, CAKE.z + CAKE_NEAR + 5);
    run(p, 0.1);
    expect(jump.scale).toBe(1);
  });

  it('with the potion, up at the lollipop: taken once - its stars, a lollipop into the stock, the flag', () => {
    const { g, save, stars } = host(), p = createSweetPotion(g as never, scope), c = cakeTops();
    save.effects = { light: 60 };
    g.hero.root.position.set(c.lolly.x, c.lolly.y, c.lolly.z + 0.5);
    run(p, 0.5);
    expect(save.worlds.sweet.flags[placeFlag('sweet')]).toBe(true);
    expect(save.stash?.lollipop).toBe(1);
    expect(stars).toHaveBeenCalledTimes(1);
    run(p, 1);
    expect(stars).toHaveBeenCalledTimes(1);
  });

  it('its foot (the walkthrough\'s item): before the cake, out of its wall, within reach of the lollipop', () => {
    const f = cakeFoot(), l = cakeTops().lolly;
    expect(Math.hypot(f.x - CAKE.x, f.z - CAKE.z)).toBeGreaterThan(CAKE.tiers[0].r + 0.7);
    expect(Math.hypot(f.x - l.x, f.z - l.z)).toBeLessThan(CAKE_NEAR - 1);
  });

  it('with the places off: no light jump, nothing said, the lollipop not drawn', () => {
    const { g, save, said } = host(), p = createSweetPotion(g as never, scope);
    WORLD_POTIONS.on = false;
    save.effects = { light: 60 };
    g.hero.root.position.set(CAKE.x, 0, CAKE.z + 8);
    run(p, 1);
    expect([jump.scale, said, g.scene.getObjectByName('potion-lollipop')?.visible]).toEqual([1, [], false]);
  });
});
