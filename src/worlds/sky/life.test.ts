// @vitest-environment happy-dom
/**
 * The life of the Sky Islands (./life.ts, WORLD-30): the grass grows on the islands' tops only, inside the rails, off the
 * ways, the colliders, the tasks and the finds, thicker by the ways - one instanced mesh with no shadow; the fluff and the
 * star-fireflies are one Points round her, AIR.base with no magic up to AIR.full; the clouds are one instanced mesh whose
 * low clouds drift in lanes off the islands, under the bridges' decks, the magic lighting them from within.
 */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FRIENDS } from './index';
import { ISLANDS, RAIL } from './layout';
import {
  AIR, CLOUDS, CLOUDS_MESH, CLOUD_GLOW, CLOUD_TOP, GRASS, GRASS_EDGE, GRASS_LOOK, GRASS_MESH, GRASS_SIZE, GRASS_THICK, ROW_CLEAR, UNDER_DECK,
  CRYSTAL_TINTS, FLOWER_HEAD, FLOWERS, FLOWERS_MESH, FLOWER_TINTS, PEBBLE_TINTS, buildSkyFlowers, placeSkyFlowers, skyFlowerGeometry, STONES, STONES_MESH, STONE_EDGE, STONE_RAIL,
  buildSkyAir, buildSkyClouds, buildSkyGrass, buildSkyStones, groundFree, keepPlaces, placeSkyClouds, placeSkyStones,
} from './life';
import { buildScenery } from './scenery';
import { colliders, height, islandAt, pathDist, type Collider } from './terrain';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

describe('the life of the Sky Islands (WORLD-30)', () => {
  let blocked: Collider[];
  beforeAll(() => {
    colliders.length = 0;
    buildScenery(new THREE.Scene());
    for (const f of FRIENDS) colliders.push({ x: f.x, z: f.z, r: 0.8 });
    blocked = [...colliders];
  });
  afterAll(() => { colliders.length = 0; });

  it('the grass: one instanced mesh of about GRASS tufts on free ground of the islands, low, by the ways as in the field, no shadow', () => {
    const scene = new THREE.Scene();
    const mesh = buildSkyGrass(scene, blocked)!;
    expect(scene.children).toEqual([mesh]);
    expect(mesh.name).toBe(GRASS_MESH);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.count).toBeGreaterThan(GRASS * 0.9);
    expect(mesh.count).toBeLessThanOrEqual(GRASS);
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), wrong: string[] = [], on = new Set<string>();
    let edge = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m4); p.setFromMatrixPosition(m4);
      const id = islandAt(p.x, p.z);
      if (!id) { wrong.push(`a tuft off the islands at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); continue; }
      on.add(id);
      if (Math.hypot(p.x - ISLANDS[id].x, p.z - ISLANDS[id].z) > ISLANDS[id].r - RAIL) wrong.push('a tuft outside a rail');
      if (!groundFree(p.x, p.z, blocked)) wrong.push(`a tuft not on free ground at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      for (const k of keepPlaces()) if (Math.hypot(k.x - p.x, k.z - p.z) <= k.r) wrong.push('a tuft on a place kept clear');
      if (Math.abs(p.y - (height(p.x, p.z) - 0.05)) > 0.01) wrong.push('a tuft off the ground (its root 5 cm in it)');
      if (pathDist(p.x, p.z) < GRASS_EDGE) edge++;
    }
    expect([...new Set(wrong)]).toEqual([]);
    expect(edge).toBeGreaterThan(0);
    // low like the first world's: the tallest tuft's blade under a knee, its size within GRASS_SIZE
    expect((GRASS_LOOK.height![0] + GRASS_LOOK.height![1]) * (GRASS_SIZE[0] + GRASS_SIZE[1])).toBeLessThan(0.35);
    expect(GRASS_THICK.edge).toBe(GRASS_THICK.field);
    expect(on.size, 'every island but the smallest has grass').toBeGreaterThanOrEqual(Object.keys(ISLANDS).length - 1);
  });

  it('the fluff and the star-fireflies: one Points of AIR.base with no magic up to AIR.full with all of it, round her', () => {
    const scene = new THREE.Scene();
    const air = buildSkyAir(scene);
    expect(scene.children).toEqual([air.points]);
    expect(air.points.geometry.getAttribute('position').count).toBe(AIR.full);
    expect(air.points.geometry.drawRange.count).toBe(AIR.base);
    air.grow(1);
    expect(air.points.geometry.drawRange.count).toBe(AIR.full);
    air.grow(0);
    expect(air.points.geometry.drawRange.count).toBe(AIR.base);
    const u = (air.points.material as THREE.ShaderMaterial).uniforms;
    expect(u.uShare.value).toBeGreaterThan(0);
    air.follow(new THREE.Vector3(2, 5, -3), { domElement: { height: 400 } } as unknown as THREE.WebGLRenderer, new THREE.PerspectiveCamera(50));
    expect(u.uCenter.value.toArray()).toEqual([2, 5, -3]);
    expect(u.uScale.value).toBeGreaterThan(0);
  });
  it('the clouds: one instanced mesh with no shadow; the low ones in lanes off every island and under the decks, drifting with the wind', () => {
    const all = placeSkyClouds();
    expect(all).toHaveLength(CLOUDS.low.count + CLOUDS.high.count + CLOUDS.hills.count);
    const lowestDeck = Math.min(...Object.values(ISLANDS).map((i) => i.top));
    for (const c of all.filter((x) => x.kind === 'low')) {
      // the whole of its lane, every x it drifts through, keeps off each island's rock and under every deck
      for (const i of Object.values(ISLANDS)) expect(Math.abs(c.pos.z - i.z), `a low cloud's lane at z ${c.pos.z.toFixed(1)}`).toBeGreaterThan(ROW_CLEAR);
      expect(c.pos.y + CLOUD_TOP * c.scale * 0.9).toBeLessThan(lowestDeck - UNDER_DECK + 1e-6);
      expect(c.pos.y - c.scale).toBeGreaterThan(-22);
      expect(c.speed).toBeGreaterThan(0);
    }
    for (const c of all.filter((x) => x.kind === 'hills')) { expect(Math.hypot(c.pos.x, c.pos.z)).toBeGreaterThan(200); expect(c.speed).toBe(0); }
    const scene = new THREE.Scene();
    const clouds = buildSkyClouds(scene);
    expect(scene.children).toEqual([clouds.mesh]);
    expect(clouds.mesh.name).toBe(CLOUDS_MESH);
    expect(clouds.mesh.count).toBe(all.length);
    expect(clouds.mesh.castShadow).toBe(false);
    const at = (i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(clouds.mesh.instanceMatrix.array, i * 16));
    const low = all.findIndex((x) => x.kind === 'low'), hill = all.findIndex((x) => x.kind === 'hills');
    const [low0, hill0] = [at(low), at(hill)];
    clouds.update(1);
    expect(at(low).x).not.toBeCloseTo(low0.x, 3);
    expect(at(low).z).toBeCloseTo(low0.z, 5);
    expect(at(hill).distanceTo(hill0)).toBeLessThan(1e-6);
    // it wraps round and stays in its lane
    clouds.update(2 * CLOUDS.wrap);
    expect(Math.abs(at(low).x)).toBeLessThanOrEqual(CLOUDS.wrap);
    const mat = clouds.mesh.material as THREE.MeshStandardMaterial;
    clouds.glow(0); expect(mat.emissiveIntensity).toBeCloseTo(CLOUD_GLOW.base);
    clouds.glow(1); expect(mat.emissiveIntensity).toBeCloseTo(CLOUD_GLOW.full);
    clouds.glow(3); expect(mat.emissiveIntensity).toBeCloseTo(CLOUD_GLOW.full);
  });
  it('the pebbles and the star-crystals: one instanced mesh with no shadow, by the ways\' edges and the rails, off the ways, the colliders and the places kept clear', () => {
    const all = placeSkyStones(blocked);
    expect(all.length).toBeGreaterThan(STONES.count * 0.9);
    const crystals = all.filter((t) => t.crystal).length / all.length;
    expect(crystals).toBeGreaterThan(STONES.crystals - 0.08);
    expect(crystals).toBeLessThan(STONES.crystals + 0.08);
    const wrong: string[] = [], on = new Set<string>();
    for (const t of all) {
      const id = islandAt(t.x, t.z);
      if (!id) { wrong.push(`a stone off the islands at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`); continue; }
      on.add(id);
      const i = ISLANDS[id], inside = i.r - RAIL - Math.hypot(t.x - i.x, t.z - i.z), way = pathDist(t.x, t.z);
      if (inside < STONE_RAIL[0]) wrong.push('a stone on the rail');
      if (way < STONE_EDGE[0]) wrong.push('a stone on a way');
      if (way > STONE_EDGE[1] && inside > STONE_RAIL[1]) wrong.push('a stone in the middle of a field');
      for (const c of blocked) if (Math.hypot(t.x - c.x, t.z - c.z) < c.r) wrong.push('a stone in a collider');
      for (const k of keepPlaces()) if (Math.hypot(k.x - t.x, k.z - t.z) < k.r) wrong.push('a stone on a place kept clear');
      if (Math.abs(t.y - height(t.x, t.z)) > 1e-6) wrong.push('a stone off the ground');
      expect((t.crystal ? CRYSTAL_TINTS : PEBBLE_TINTS) as readonly string[]).toContain(t.tint);
    }
    expect([...new Set(wrong)]).toEqual([]);
    expect(on.size).toBeGreaterThanOrEqual(Object.keys(ISLANDS).length - 1);
    const scene = new THREE.Scene();
    const mesh = buildSkyStones(scene, blocked);
    expect(scene.children).toEqual([mesh]);
    expect(mesh.name).toBe(STONES_MESH);
    expect(mesh.count).toBe(all.length);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.instanceColor).not.toBeNull();
    expect(mesh.geometry.getAttribute('position').count).toBeLessThan(30);
  });
  it('the drifts of flowers: patches of one colour on free ground of the islands, FLOWERS.base patches with no magic up to all with it, one lit mesh with no shadow', () => {
    const patches = placeSkyFlowers(blocked), all = patches.flat();
    expect(patches.length).toBeGreaterThan(FLOWERS.full * 0.85);
    expect(patches.length).toBeLessThanOrEqual(FLOWERS.full + Object.keys(ISLANDS).length);
    const wrong: string[] = [], on = new Set<string>(), firstOn = new Set<string>();
    patches.forEach((p, k) => {
      expect(p.length).toBeGreaterThanOrEqual(1);
      expect(p.length).toBeLessThanOrEqual(FLOWERS.clump[1]);
      expect(new Set(p.map((f) => f.tint)).size).toBe(1);
      for (const f of p) {
        if (Math.hypot(f.x - p[0].x, f.z - p[0].z) > FLOWERS.spread + 1e-9) wrong.push('a flower away from its patch');
        const id = islandAt(f.x, f.z);
        if (!id) { wrong.push('a flower off the islands'); continue; }
        on.add(id); if (k < FLOWERS.base) firstOn.add(id);
        if (!groundFree(f.x, f.z, blocked)) wrong.push(`a flower not on free ground at ${f.x.toFixed(1)}, ${f.z.toFixed(1)}`);
        expect(FLOWER_TINTS as readonly string[]).toContain(f.tint);
      }
    });
    expect([...new Set(wrong)]).toEqual([]);
    // patches, not single stems
    expect(all.length / patches.length).toBeGreaterThan(FLOWERS.clump[0] - 0.5);
    expect(on.size).toBeGreaterThanOrEqual(Object.keys(ISLANDS).length - 1);
    // the ones with no magic are spread over the islands too, not all on the first
    expect(firstOn.size).toBe(on.size);
    const scene = new THREE.Scene();
    const flowers = buildSkyFlowers(scene, blocked);
    expect(scene.children).toEqual([flowers.mesh]);
    expect(flowers.mesh.name).toBe(FLOWERS_MESH);
    expect(flowers.mesh.castShadow).toBe(false);
    expect(flowers.mesh.material).toBeInstanceOf(THREE.MeshStandardMaterial);
    // lit from above: every normal points up
    const nrm = flowers.mesh.geometry.getAttribute('normal');
    for (let k = 0; k < nrm.count; k++) expect(nrm.getY(k)).toBe(1);
    // a short stem and a wide head: wider than tall at the head, and every flower leans its way
    const box = new THREE.Box3().setFromBufferAttribute(skyFlowerGeometry().getAttribute('position') as THREE.BufferAttribute);
    expect(box.max.y).toBeLessThan(0.3);
    expect(box.max.x * 2).toBeGreaterThan(box.max.y * 1.4);
    const q = new THREE.Quaternion(), mm = new THREE.Matrix4();
    flowers.mesh.getMatrixAt(0, mm); mm.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(q).angleTo(new THREE.Vector3(0, 1, 0))).toBeCloseTo(FLOWER_HEAD.tilt, 3);
    const base = patches.slice(0, FLOWERS.base).flat().length;
    expect(flowers.mesh.count).toBe(base);
    flowers.grow(1); expect(flowers.mesh.count).toBe(all.length);
    flowers.grow(0.5); expect(flowers.mesh.count).toBe(base + Math.round((all.length - base) / 2));
    flowers.grow(0); expect(flowers.mesh.count).toBe(base);
  });
});
