// Zheleyka's dance (./dance.ts, PLAY-53): where the tiles lie, the taps, the bear's hops and the mark.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { DANCE_MARK, danceMark, danceOf, keptDance } from '../../game/dance-mark';
import { markOf } from '../../game/marks';
import { createWorldScope } from '../../game/scope';
import { CHANGE_AT, SIGN_AT } from './sign';
import { DOORWAY } from './house';
import { HOUSE, LANDMARKS } from './layout';
import { townHouses } from './scenery';
import { pathDist, riverDist } from './terrain';
import { DANCE_REACH, TILES, TILE_R, createDance } from './dance';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<typeof import('../../core/audio')>()), sfx: () => {}, note: () => {} }));

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the tiles of the dance', () => {
  it('on the lawn north of Imbir\'s house: off the path to him, the door, the sign and its spot, the hiding places, the river', () => {
    for (const [i, t] of TILES.entries()) {
      expect(pathDist(t.x, t.z), `tile ${i} off the path`).toBeGreaterThan(2.2);
      expect(riverDist(t.x, t.z)).toBeGreaterThan(5);
      // outside the house, a step from its walls
      const out = Math.max(Math.abs(t.x - HOUSE.x) - HOUSE.w / 2, Math.abs(t.z - HOUSE.z) - HOUSE.d / 2);
      expect(out, `tile ${i} off the house`).toBeGreaterThan(1.5);
      for (const p of [DOORWAY, SIGN_AT]) expect(far(t, p)).toBeGreaterThan(3);
      expect(far(t, CHANGE_AT)).toBeGreaterThan(CHANGE_AT.r + 1.5);
      // the hiding places of the hide-and-seek are behind the town's houses and its tower
      for (const h of [...townHouses(), LANDMARKS.town]) expect(far(t, h), `tile ${i} by a hiding place`).toBeGreaterThan(6);
      for (const u of TILES.slice(i + 1)) expect(far(t, u)).toBeGreaterThan(2 * TILE_R + 0.5);
    }
  });

  it('the mark: the tiles in their order from 1, three different; anything else is none', () => {
    expect(danceMark([1, 2, 0])).toBe('2-3-1');
    expect(danceOf('2-3-1')).toEqual([1, 2, 0]);
    for (const v of ['1-1-2', '1-2', '1-2-4', '0-1-2', '', null, undefined]) expect(danceOf(v as string), String(v)).toBeNull();
    expect(keptDance({ sweet: { marks: { [DANCE_MARK]: { v: '3-1-2', day: '2026-12-04' } } } })).toEqual([2, 0, 1]);
    expect(keptDance({ fairy: {} })).toBeNull();
  });
});

describe('Zheleyka\'s dance', () => {
  function world(bear = true) {
    const scene = new THREE.Scene(), ws = defaultWorld(), hero = new THREE.Object3D();
    hero.position.set(TILES[1].x + 3, 0, TILES[1].z);
    const persist = vi.fn(), bursts: unknown[] = [];
    const g = { scene, ws, hero: { root: hero }, groundY: () => 0, touch: true, busy: false, started: () => true, sparks: { burst: (...a: unknown[]) => bursts.push(a) }, persist } as unknown as Game;
    const scope = createWorldScope(scene);
    const pet = { root: new THREE.Object3D() };
    pet.root.position.copy(hero.position);
    let has = bear;
    const d = createDance(g, scope, () => (has ? pet : null));
    const tap = (i: number) => d.tap((p) => (Math.hypot(p.x - TILES[i].x, p.z - TILES[i].z) < 1e-6 ? 0 : 1000));
    // the bear goes where it is led, at a hop's pace
    const run = (s: number) => {
      for (let t = 0; t < s; t += 1 / 30) {
        d.update(1 / 30);
        const to = d.steer(1 / 30, pet.root.position);
        if (to) { const p = pet.root.position, dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz), st = Math.min(l, 3 / 30); if (l > 1e-6) { p.x += dx / l * st; p.z += dz / l * st; } }
      }
    };
    return { g, ws, d, tap, run, persist, scene, scope, bursts, bear: (v: boolean) => { has = v; } };
  }

  it('a tap lights a tile and the bear hops onto it; three tiles in any order are the dance, hopped again and kept', () => {
    const t = world();
    expect(t.tap(2)).toBe(true);
    t.run(3);
    expect(t.d.debug.state().hops).toEqual([2]);
    t.tap(0); t.tap(0); t.tap(1);
    expect(t.d.debug.state().mark).toBe('3-1-2');
    expect(t.persist).toHaveBeenCalledTimes(1);
    t.run(12);
    expect(t.d.debug.state()).toMatchObject({ hops: [2, 0, 1, 2, 0, 1], queue: [], taps: [] });
    // a new dance takes the place of the old
    for (const i of [1, 2, 0]) t.tap(i);
    expect(markOf(t.ws, DANCE_MARK)?.v).toBe('2-3-1');
  });

  it('without the bear the tiles only light and sound: nothing kept, nothing led', () => {
    const t = world(false);
    for (const i of [0, 1, 2]) expect(t.tap(i)).toBe(true);
    expect(t.d.debug.state()).toMatchObject({ mark: null, queue: [], follower: false });
    expect(t.d.steer(1 / 30, { x: 0, z: 0 })).toBeNull();
    expect(t.bursts.length).toBeGreaterThan(0);
  });

  it('takes no tap far from her or while the game is busy; one mesh of three tiles, gone with the world', () => {
    const t = world();
    (t.g as { busy: boolean }).busy = true;
    expect(t.tap(0)).toBe(false);
    (t.g as { busy: boolean }).busy = false;
    t.g.hero.root.position.set(TILES[1].x + DANCE_REACH + 1, 0, TILES[1].z);
    expect(t.tap(0)).toBe(false);
    const tiles = t.scene.getObjectByName('dance-tiles') as THREE.InstancedMesh;
    expect(tiles.count).toBe(3);
    expect(tiles.castShadow).toBe(false);
    t.scope.dispose();
    expect(t.scene.getObjectByName('dance-tiles')).toBeUndefined();
  });
});
