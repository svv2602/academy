// @vitest-environment happy-dom
/**
 * The place of the sky's potion (part C2b of the cauldron, ./potion.ts, layout.ts POTION_NOOK / POTION_WAY): the islet
 * off the stargazer's island and the cloud path to it - ground only while the potion lays it or she is out on it, the
 * star's stars and a cloudlet into the stock once.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../../core/save';
import { WORLD_POTIONS } from '../../game/cauldron';
import { placeFlag, potionPlaces } from '../../game/potion-place';
import { createWorldScope, type WorldScope } from '../../game/scope';
import { CASTLE, ISLANDS, MILLS, NOOKS, POTION_NOOK, POTION_WAY, ZONES } from './layout';
import { PATH_NEAR, createSkyPotion, pathFoot } from './potion';
import { CLOUD_SEA, height, keepOn, onGround, potionPath } from './terrain';

vi.mock('../../core/audio', () => ({ sfx: () => {} }));

function host() {
  const save = defaultSave();
  // the worlds of its recipe open (the cloudlets here, a lollipop of the Sweet Land, the hub's star dust): it can be brewed
  save.worlds = Object.fromEntries(['fairy', 'hub', 'forest', 'sea', 'sweet', 'sky'].map((w) => [w, { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }])) as never;
  const said: string[] = [], stars = vi.fn();
  const g = {
    save, ws: save.worlds.sky, worldId: 'sky', busy: false, started: () => true, persist: vi.fn(),
    hero: { root: new THREE.Object3D() }, scene: new THREE.Scene(), cam: { focus: null as THREE.Vector3 | null },
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); }, later: (k: string, _hold?: number, o?: { then?: (said: boolean) => void }) => { said.push(k); o?.then?.(true); } },
    sparks: { burst: vi.fn() }, addStars: stars, above: (p: THREE.Vector3) => p.clone(),
  };
  return { g, save, said, stars };
}
const run = (p: ReturnType<typeof createSkyPotion>, s: number) => { for (let t = 0; t < s; t += 0.05) p.update(0.05, t, true); };
/** A point `t` m along the path from the stargazer's island's middle. */
const along = (t: number) => {
  const w = POTION_WAY, len = Math.hypot(w.to.x - w.from.x, w.to.z - w.from.z);
  return { x: w.from.x + ((w.to.x - w.from.x) / len) * t, z: w.from.z + ((w.to.z - w.from.z) / len) * t };
};
const out = Math.hypot(POTION_NOOK.x - ISLANDS.observatory.x, POTION_NOOK.z - ISLANDS.observatory.z);

let scope: WorldScope;
beforeEach(() => { WORLD_POTIONS.on = true; scope = createWorldScope(new THREE.Scene()); });
afterEach(() => { scope.dispose(); WORLD_POTIONS.on = true; potionPlaces.clear(); potionPath.open = false; });

describe('the islet of the sky\'s potion', () => {
  it('off the stargazer\'s island over the clouds, clear of the other ground; far from the castle\'s views of the dragon and the windmills', () => {
    const n = POTION_NOOK, gap = out - ISLANDS.observatory.r - n.r;
    expect(gap).toBeGreaterThan(5);
    for (const i of Object.values(ISLANDS)) if (i !== ISLANDS.observatory) expect(Math.hypot(n.x - i.x, n.z - i.z)).toBeGreaterThan(i.r + n.r + 20);
    for (const k of Object.values(NOOKS)) expect(Math.hypot(n.x - k.x, n.z - k.z)).toBeGreaterThan(k.r + n.r + 20);
    // the castle looks west and east to the dragon and the windmills: the islet is north, beyond the stargazer's island
    expect(n.z).toBeLessThan(ISLANDS.observatory.z);
    expect(Math.abs(n.x - CASTLE.x)).toBeLessThan(Math.abs(ZONES.mills.x - CASTLE.x) / 2);
    expect(MILLS.length).toBeGreaterThan(0);
  });

  it('closed: the path and the islet are clouds, no ground; open: a path from the island\'s edge up to the islet', () => {
    const mid = along((ISLANDS.observatory.r + out - POTION_NOOK.r) / 2);
    expect([onGround(mid.x, mid.z), height(mid.x, mid.z), onGround(POTION_NOOK.x, POTION_NOOK.z)]).toEqual([false, CLOUD_SEA, false]);
    potionPath.open = true;
    expect(onGround(mid.x, mid.z)).toBe(true);
    expect(height(mid.x, mid.z)).toBeGreaterThan(ISLANDS.observatory.top - 0.5);
    expect(height(mid.x, mid.z)).toBeLessThan(POTION_NOOK.top + 0.01);
    expect(height(POTION_NOOK.x, POTION_NOOK.z)).toBe(POTION_NOOK.top);
    const p = { ...along(out - POTION_NOOK.r - 1.5) };
    p.x += 3;  // off the path's side: kept on it
    keepOn(p, 0.4);
    expect(onGround(p.x, p.z)).toBe(true);
  });

  it('without the potion: the cat at the island\'s side toward it, the camera looks at the star once, no path', () => {
    const { g, said } = host(), p = createSkyPotion(g as never, scope);
    const foot = along(ISLANDS.observatory.r - 2);
    expect(Math.hypot(foot.x - POTION_NOOK.x, foot.z - POTION_NOOK.z)).toBeLessThan(PATH_NEAR);
    const before = along(ISLANDS.observatory.r - 2 - (PATH_NEAR - Math.hypot(foot.x - POTION_NOOK.x, foot.z - POTION_NOOK.z)) - 0.3);
    g.hero.root.position.set(before.x, ISLANDS.observatory.top, before.z);
    p.update(0.05, 0, true);
    for (let k = 0; k < 20; k++) {       // walks in to its foot
      const t = k / 19, x = before.x + (foot.x - before.x) * t, z = before.z + (foot.z - before.z) * t;
      g.hero.root.position.set(x, ISLANDS.observatory.top, z);
      p.update(0.05, k * 0.05, true);
    }
    run(p, 0.5);
    expect([said, potionPath.open]).toEqual([['potion_place'], false]);
    expect(g.cam.focus).not.toBeNull();
  });

  it('with the potion: the path laid; out on it, it stays when the potion ends; back on the island it is gone', () => {
    const { g, save, stars } = host(), p = createSkyPotion(g as never, scope), hp = g.hero.root.position;
    save.effects = { cloud: 60 };
    const foot = along(ISLANDS.observatory.r - 2);
    hp.set(foot.x, 0, foot.z);
    run(p, 0.2);
    expect(potionPath.open).toBe(true);
    const mid = along(out - POTION_NOOK.r - 2);
    hp.set(mid.x, 0, mid.z);
    run(p, 0.2);
    save.effects = {};
    run(p, 0.5);
    expect(potionPath.open).toBe(true);
    hp.set(POTION_NOOK.x, POTION_NOOK.top, POTION_NOOK.z);
    run(p, 0.5);
    expect(potionPath.open).toBe(true);
    expect(p.place.taken()).toBe(false);          // the potion over: the star waits for it
    save.effects = { cloud: 30 };
    run(p, 0.5);
    expect(save.worlds.sky.flags[placeFlag('sky')]).toBe(true);
    expect(save.stash?.cloudlet).toBe(1);
    expect(stars).toHaveBeenCalledTimes(1);
    save.effects = {};
    hp.set(ISLANDS.observatory.x, 0, ISLANDS.observatory.z);
    run(p, 0.2);
    expect(potionPath.open).toBe(false);
  });

  it('its foot (the walkthrough\'s item): on the stargazer\'s island inside its rail, within reach of the islet', () => {
    const f = pathFoot();
    expect(Math.hypot(f.x - ISLANDS.observatory.x, f.z - ISLANDS.observatory.z)).toBeLessThan(ISLANDS.observatory.r - 1.2);
    expect(Math.hypot(f.x - POTION_NOOK.x, f.z - POTION_NOOK.z)).toBeLessThan(PATH_NEAR - 1);
  });

  it('with the places off: no path whatever acts, nothing drawn', () => {
    const { g, save, said } = host(), p = createSkyPotion(g as never, scope);
    WORLD_POTIONS.on = false;
    save.effects = { cloud: 60 };
    const foot = along(ISLANDS.observatory.r - 2);
    g.hero.root.position.set(foot.x, 0, foot.z);
    run(p, 1);
    expect([potionPath.open, said]).toEqual([false, []]);
    for (const n of ['potion-islet', 'potion-star', 'potion-path']) expect(g.scene.getObjectByName(n)?.visible).toBe(false);
  });
});
