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
  DANCE_AREA, FIND_CLEAR, FLOWERS, GRASS, GRASS_EDGE, LIFE_MESHES, MOTES, PATH_CLEAR, RIVER_CLEAR, SPRINKLES, SPRINKLE_BAND, buildSweetAir,
  buildSweetGrass, buildSweetLife, flowerGeometry, groundFree, keepPlaces, placeFlowers, placeSprinkles, sprinklesGeometry,
  CLOUDS, CLOUDS_MESH, CLOUD_GLOW, buildSweetClouds,
} from './life';
import { RIVER_HALF } from './layout';
import { buildScenery } from './scenery';
import { colliders, height, onBridge, pathDist, riverDist, type Collider } from './terrain';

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
    expect(meshes.map((m) => m.name)).toEqual(LIFE_MESHES.slice(0, 2));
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

  it('the sugar grass: one instanced mesh of GRASS tufts on free ground only, thicker by the ways, no shadow, named for the paleness', () => {
    const scene = new THREE.Scene();
    const mesh = buildSweetGrass(scene, blocked)!;
    expect(scene.children.filter((o) => o instanceof THREE.InstancedMesh)).toEqual([mesh]);
    expect(mesh.name).toBe(LIFE_MESHES[2]);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.count).toBeGreaterThan(GRASS * 0.9);
    expect(mesh.count).toBeLessThanOrEqual(GRASS);
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), wrong: string[] = [];
    let edge = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m4); p.setFromMatrixPosition(m4);
      if (!groundFree(p.x, p.z, blocked)) wrong.push(`a tuft not on free ground at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      if (Math.abs(p.y - (height(p.x, p.z) - 0.05)) > 0.01) wrong.push('a tuft off the ground (its root 5 cm in it, src/core/instancing.ts)');
      if (pathDist(p.x, p.z) < GRASS_EDGE) edge++;
    }
    expect([...new Set(wrong)]).toEqual([]);
    expect(edge).toBeGreaterThan(0);
  });

  it('the sugar motes: one Points of MOTES.base with no magic up to MOTES.full with all of it, round her, not in the room', () => {
    const scene = new THREE.Scene();
    const air = buildSweetAir(scene);
    expect(scene.children).toEqual([air.points]);
    expect(air.points.name).toBe('sweet-motes');
    expect(air.points.geometry.getAttribute('position').count).toBe(MOTES.full);
    expect(air.points.geometry.drawRange.count).toBe(MOTES.base);
    air.grow(0.5);
    expect(air.points.geometry.drawRange.count).toBe((MOTES.base + MOTES.full) / 2);
    air.grow(1);
    expect(air.points.geometry.drawRange.count).toBe(MOTES.full);
    const renderer = { domElement: { height: 400 } } as unknown as THREE.WebGLRenderer, camera = new THREE.PerspectiveCamera(50);
    air.follow(new THREE.Vector3(3, 1, 4), renderer, camera);
    const u = (air.points.material as THREE.ShaderMaterial).uniforms;
    expect(u.uCenter.value.toArray()).toEqual([3, 1, 4]);
    expect(u.uScale.value).toBeGreaterThan(0);
    expect(air.points.visible).toBe(true);
  });
  it('the cotton-candy clouds: one instanced mesh with no shadow, high over the hills, drifting; pale with no magic, pink and lit with it', () => {
    const scene = new THREE.Scene();
    const clouds = buildSweetClouds(scene);
    expect(scene.children).toEqual([clouds.mesh]);
    expect(clouds.mesh.name).toBe(CLOUDS_MESH);
    expect(clouds.mesh.count).toBe(CLOUDS.count);
    expect(clouds.mesh.castShadow).toBe(false);
    const at = (i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(clouds.mesh.instanceMatrix.array, i * 16));
    for (let i = 0; i < CLOUDS.count; i++) expect(at(i).y).toBeGreaterThanOrEqual(CLOUDS.height[0]);
    const x0 = at(0).x;
    clouds.update(1);
    expect(at(0).x).not.toBeCloseTo(x0, 3);
    const mat = clouds.mesh.material as THREE.MeshStandardMaterial;
    clouds.tint(0);
    const pale = mat.color.clone();
    expect(mat.emissiveIntensity).toBeCloseTo(CLOUD_GLOW.base);
    clouds.tint(1);
    expect(mat.emissiveIntensity).toBeCloseTo(CLOUD_GLOW.full);
    const sat = (c: THREE.Color) => c.getHSL({ h: 0, s: 0, l: 0 }).s;
    expect(sat(mat.color)).toBeGreaterThan(sat(pale));
  });
});
