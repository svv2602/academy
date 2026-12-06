// @vitest-environment happy-dom
/**
 * The life of the Sky Islands (./life.ts, WORLD-30): the grass grows on the islands' tops only, inside the rails, off the
 * ways, the colliders, the tasks and the finds, thicker by the ways - one instanced mesh with no shadow; the fluff and the
 * star-fireflies are one Points round her, AIR.base with no magic up to AIR.full.
 */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FRIENDS } from './index';
import { ISLANDS, RAIL } from './layout';
import { AIR, GRASS, GRASS_EDGE, GRASS_MESH, buildSkyAir, buildSkyGrass, groundFree, keepPlaces } from './life';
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

  it('the grass: one instanced mesh of about GRASS tufts on free ground of the islands, thicker by the ways, no shadow', () => {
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
});
