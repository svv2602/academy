// @vitest-environment happy-dom
/**
 * The life on the ground of the Sweet Land (./life.ts, WORLD-30): the candy flowers and the sprinkles are placed off the
 * ways, the river, the bridge, the colliders, the tasks, the dance, the finds and the places of the episodes; there are as
 * many as asked, the same every time; the magic grows the flowers from their first `base`; two instanced meshes, no
 * shadow, and the magic pales both with the land.
 */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { COLLECT, DAILY_PLACES } from './collect';
import { TILE_R, TILES } from './dance';
import { FRIENDS } from './index';
import {
  DANCE_AREA, FIND_CLEAR, FLOWERS, LIFE_MESHES, PATH_CLEAR, RIVER_CLEAR, SPRINKLES, SPRINKLE_BAND, buildSweetLife, flowerGeometry,
  groundFree, keepPlaces, placeFlowers, placeSprinkles, sprinklesGeometry,
} from './life';
import { RIVER_HALF } from './layout';
import { buildScenery } from './scenery';
import { colliders, onBridge, pathDist, riverDist, type Collider } from './terrain';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

describe('the life on the ground of the Sweet Land (WORLD-30)', () => {
  let blocked: Collider[];
  beforeAll(() => {
    colliders.length = 0;
    buildScenery(new THREE.Scene());
    for (const f of FRIENDS) colliders.push({ x: f.x, z: f.z, r: 0.8 });
    blocked = [...colliders];
  });
  afterAll(() => { colliders.length = 0; });

  it('as many flowers and sprinkles as asked, the same every time', () => {
    const a = placeFlowers(blocked), b = placeFlowers(blocked);
    expect(a).toHaveLength(FLOWERS.full);
    expect(b).toEqual(a);
    const s = placeSprinkles(blocked);
    expect(s).toHaveLength(SPRINKLES);
    expect(placeSprinkles(blocked)).toEqual(s);
  });

  it('none on a way, in the river, on the bridge, by a collider or a place kept clear', () => {
    const wrong: string[] = [];
    for (const t of [...placeFlowers(blocked), ...placeSprinkles(blocked)]) {
      const at = `${t.x.toFixed(1)}, ${t.z.toFixed(1)}`;
      if (pathDist(t.x, t.z) <= PATH_CLEAR) wrong.push(`${at} on a way`);
      if (riverDist(t.x, t.z) <= RIVER_HALF + RIVER_CLEAR) wrong.push(`${at} in the river`);
      if (onBridge(t.x, t.z)) wrong.push(`${at} on the bridge`);
      if (blocked.some((c) => Math.hypot(c.x - t.x, c.z - t.z) <= c.r)) wrong.push(`${at} in a collider`);
      if (keepPlaces().some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= p.r)) wrong.push(`${at} by a place kept clear`);
    }
    expect(wrong).toEqual([]);
  });

  it('nothing hides a find or the place of the find of the day, nothing lies on a tile of the dance', () => {
    const all = [...placeFlowers(blocked), ...placeSprinkles(blocked)];
    for (const f of [...COLLECT.items, ...DAILY_PLACES]) expect(Math.min(...all.map((t) => Math.hypot(t.x - f.x, t.z - f.z)))).toBeGreaterThan(FIND_CLEAR);
    // the circle kept round the dance holds every tile with FIND_CLEAR to spare (./life.ts does not import the dance)
    for (const t of TILES) expect(Math.hypot(t.x - DANCE_AREA.x, t.z - DANCE_AREA.z) + TILE_R).toBeLessThan(DANCE_AREA.r - FIND_CLEAR + TILE_R + 0.01);
    for (const t of TILES) expect(groundFree(t.x, t.z, blocked)).toBe(false);
  });

  it('the sprinkles lie along the ways\' edges; the flowers grow in drifts over the land, thicker by the ways', () => {
    for (const t of placeSprinkles(blocked)) {
      const d = pathDist(t.x, t.z);
      expect(d).toBeGreaterThanOrEqual(SPRINKLE_BAND[0]);
      expect(d).toBeLessThanOrEqual(SPRINKLE_BAND[1]);
    }
    const flowers = placeFlowers(blocked);
    const near = flowers.filter((t) => pathDist(t.x, t.z) < 6).length;
    expect(near).toBeGreaterThan(flowers.length * 0.25);
    expect(near).toBeLessThan(flowers.length * 0.9);
    // over the whole land: every quarter has its flowers
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(flowers.filter((t) => Math.sign(t.x) === sx && Math.sign(t.z) === sz).length).toBeGreaterThan(80);
  });

  it('the magic grows the flowers from their first FLOWERS.base to all of them; the sprinkles are all there always', () => {
    const scene = new THREE.Scene(), life = buildSweetLife(scene, blocked);
    expect(life.flowers.count).toBe(FLOWERS.base);
    life.grow(0.5);
    expect(life.flowers.count).toBe(FLOWERS.base + Math.round((FLOWERS.full - FLOWERS.base) / 2));
    life.grow(1);
    expect(life.flowers.count).toBe(FLOWERS.full);
    life.grow(0);
    expect(life.flowers.count).toBe(FLOWERS.base);
    expect(life.sprinkles.count).toBe(SPRINKLES);
  });

  it('two instanced meshes casting no shadow, named for the magic\'s paleness, light shapes', () => {
    const scene = new THREE.Scene(), life = buildSweetLife(scene, blocked);
    const meshes = scene.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);
    expect(meshes.map((m) => m.name)).toEqual([...LIFE_MESHES]);
    for (const m of [life.flowers, life.sprinkles]) {
      expect(m.castShadow).toBe(false);
      expect(m.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect((m.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    }
    expect(life.flowers.instanceColor).not.toBeNull();
    // triangles of the whole: a flower and a cluster are light, all of them together far under the frame's budget
    const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
    expect(tris(flowerGeometry())).toBeLessThan(120);
    expect(tris(sprinklesGeometry())).toBeLessThan(120);
    expect(tris(flowerGeometry()) * FLOWERS.full + tris(sprinklesGeometry()) * SPRINKLES).toBeLessThan(200000);
  });
});
