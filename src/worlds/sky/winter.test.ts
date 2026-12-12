// @vitest-environment happy-dom
/**
 * The winter of the Sky Islands (WORLD-31, ./winter-look.ts, ./winter-pack.ts): what the snow covers and what it leaves,
 * what it hides, its things in one mesh in place of what it hides, where they stand.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRIENDS } from './index';
import { ISLANDS, RAIL, SPAWN } from './layout';
import { paintMaterial } from './landmarks';
import { FLOWERS_MESH, GRASS_MESH } from './life';
import { buildScenery, placeTrees } from './scenery';
import { colliders, pathDist } from './terrain';
import { BARE, LIVING, UNDER_SNOW, dressSkyWinter } from './winter-look';
import { SLED_AWAY, buildSkyWinterPack, skyDrifts, skySled } from './winter-pack';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const snowed = (m: THREE.Material) => m.customProgramCacheKey().includes('snow');

describe('the snow of the islands (./winter-look.ts)', () => {
  it('lies on the castle, not on the clouds that wear its painted material; the living and the clouds stay bare', () => {
    const scene = new THREE.Scene(), paint = paintMaterial();
    const castle = new THREE.Mesh(new THREE.BoxGeometry(), paint), bridges = new THREE.Mesh(new THREE.BoxGeometry(), paint);
    bridges.name = 'cloud-bridges';
    const rails = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); rails.name = 'cloud-rails';
    const birds = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 2); birds.name = 'sky-bird';
    scene.add(castle, bridges, rails, birds);
    expect(dressSkyWinter(scene, () => false)).toBeGreaterThan(0);
    expect(castle.material).toBe(paint);
    expect(snowed(paint)).toBe(true);
    expect(bridges.material).not.toBe(paint);
    expect(snowed(bridges.material as THREE.Material)).toBe(false);
    expect(snowed(rails.material as THREE.Material)).toBe(false);
    expect(snowed(birds.material as THREE.Material)).toBe(false);
  });

  it('hides the flowers and the grass under it, and names every cloud and creature of the islands', () => {
    expect(UNDER_SNOW).toEqual([FLOWERS_MESH, GRASS_MESH]);
    const scene = new THREE.Scene();
    for (const n of UNDER_SNOW) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.name = n; scene.add(m); }
    dressSkyWinter(scene, () => false);
    for (const n of UNDER_SNOW) expect(scene.getObjectByName(n)!.visible, n).toBe(false);
    for (const n of ['cloud-bridges', 'cloud-gap-deck', 'cloud-rails', 'cloud-puffs', 'cloud-sea', 'sky-clouds']) expect(BARE.has(n), n).toBe(true);
    expect([...LIVING]).toEqual(['sky-bird', 'sky-lamb']);
  });
});

describe('the things of the winter of the islands (./winter-pack.ts)', () => {
  afterEach(() => { colliders.length = 0; });

  it('a drift at the foot of each tree, inside the rails, off the ways and the people', () => {
    buildScenery(new THREE.Scene());
    const trees = placeTrees().trees, drifts = skyDrifts(trees);
    expect(drifts).toHaveLength(trees.length);
    for (const [x, z, r] of drifts) {
      const i = Object.values(ISLANDS).find((s) => near(s, { x, z }) < s.r)!;
      expect(i, `a drift at (${x}, ${z}) off every island`).toBeTruthy();
      expect(near(i, { x, z }) + r * 0.6, `a drift at (${x}, ${z}) over the rail`).toBeLessThan(i.r - RAIL * 0.5);
      expect(pathDist(x, z), `a drift at (${x}, ${z}) on a way`).toBeGreaterThan(1);
      for (const f of FRIENDS) expect(near(f, { x, z }), `a drift at (${x}, ${z}) by ${f.id}`).toBeGreaterThan(1.5);
    }
  });

  it('the sled stands on the castle island, away from where she comes in, off the ways and every collider', () => {
    buildScenery(new THREE.Scene());
    const sled = skySled();
    expect(near(sled, ISLANDS.castle)).toBeLessThan(ISLANDS.castle.r - RAIL);
    expect(near(sled, SPAWN)).toBeGreaterThan(SLED_AWAY - 2);
    expect(pathDist(sled.x, sled.z)).toBeGreaterThan(1.5);
    for (const c of colliders) expect(near(sled, c), `the sled in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r * 0.8);
    for (const f of FRIENDS) expect(near(f, sled), f.id).toBeGreaterThan(2);
  });

  it('one mesh of its own colours, no snow of the shader on it, within its budget', () => {
    const pack = buildSkyWinterPack(new THREE.Scene(), () => 0);
    expect(pack.name).toBe('winter-pack');
    expect(pack.userData.noSnow).toBe(true);
    expect((pack.material as THREE.Material).userData.noSnow).toBe(true);
    expect(pack.castShadow).toBe(false);
    expect(pack.geometry.getAttribute('position').count / 3).toBeLessThan(5000);
  });
});
