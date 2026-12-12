import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PLANTS } from './undergrowth';
import { KERB_KINDS } from './kerb';
import { ZONES, inMaze } from './layout';
import { pathDist, streamDist } from './terrain';
import { DRIFT, WINTER_KEY, buildWinterPack, placeDrifts, winterUnder } from './winter-pack';

describe('the things of the forest\'s winter (WORLD-31 step 4)', () => {
  it('the drifts lie round the glades, off the paths, the stream and the maze, the same every time', () => {
    const d = placeDrifts();
    expect(d.length).toBeGreaterThanOrEqual(Object.keys(ZONES).length);
    expect(placeDrifts()).toEqual(d);
    for (const [x, z, r] of d) {
      expect(pathDist(x, z)).toBeGreaterThanOrEqual(DRIFT.path + r - 1e-9);
      expect(streamDist(x, z)).toBeGreaterThanOrEqual(DRIFT.stream + r - 1e-9);
      expect(inMaze(x, z, 2)).toBe(false);
    }
    // none on a place kept clear
    const [x0, z0] = d[0];
    expect(placeDrifts([{ x: x0, z: z0, r: 1 }]).some(([x, z]) => x === x0 && z === z0)).toBe(false);
  });

  it('one mesh, one material of its own colours, no snow of the shader on it, no shadow; the nuts once the request is done', () => {
    const scene = new THREE.Scene(), at = { groundY: () => 0, center: ZONES.center, clear: [] };
    const plain = buildWinterPack(scene, { ...at, nuts: null });
    expect(scene.children).toEqual([plain]);
    expect(plain.name).toBe('winter-pack');
    expect(plain.castShadow).toBe(false);
    expect(plain.userData.noSnow && (plain.material as THREE.Material).userData.noSnow).toBe(true);
    expect((plain.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    const done = buildWinterPack(new THREE.Scene(), { ...at, nuts: { x: 1, z: 1 } });
    expect(done.geometry.getAttribute('position').count).toBeGreaterThan(plain.geometry.getAttribute('position').count);
    // a few thousand triangles at most: the forest's frame is near its 650 thousand
    expect(done.geometry.getAttribute('position').count / 3).toBeLessThan(8000);
  });

  it('under the snow: the flowers, the berries and the kerb\'s leaves, clover and flowers - not the bushes, stones or mushrooms', () => {
    const n = PLANTS.length, under = winterUnder(n), name = (k: number) => (k < n ? PLANTS[k][0] : KERB_KINDS[k - n][0]);
    expect([...under].map(name).sort()).toEqual(['clover', 'flowers', 'leaves', 'plants/BushBerries_1', 'plants/Flowers']);
    expect(WINTER_KEY).toBe('forest:winter');
  });
});
