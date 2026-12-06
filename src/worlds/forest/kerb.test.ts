import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { KERB_COUNT, KERB_FLOWERS, KERB_IN, KERB_KINDS, KERB_OUT, kerbGeometries, placeKerb } from './kerb';
import { COLLECT, DAILY_PLACES } from './collect';
import { ZONES, inMaze } from './layout';
import { pathDist, streamDist } from './terrain';

describe('the kerb of the forest paths', () => {
  it('lies along the paths only: in the band off a path, never in the stream, the maze, a zone or on a find', () => {
    const k0 = 9, list = placeKerb(k0);
    expect(list.length).toBe(KERB_COUNT);
    for (const p of list) {
      const d = pathDist(p.x, p.z);
      expect(d).toBeGreaterThanOrEqual(KERB_IN); expect(d).toBeLessThanOrEqual(KERB_OUT);
      expect(streamDist(p.x, p.z)).toBeGreaterThanOrEqual(1.2);
      expect(inMaze(p.x, p.z, 1.5)).toBe(false);
      for (const z of Object.values(ZONES)) expect(Math.hypot(z.x - p.x, z.z - p.z)).toBeGreaterThanOrEqual(3.5);
      for (const f of [...COLLECT.items, ...DAILY_PLACES]) expect(Math.hypot(f.x - p.x, f.z - p.z)).toBeGreaterThanOrEqual(1);
      expect(p.k).toBeGreaterThanOrEqual(k0); expect(p.k).toBeLessThan(k0 + KERB_KINDS.length);
    }
    // every kind is there, and the same seed lays the same kerb
    expect(new Set(list.map((p) => p.k)).size).toBe(KERB_KINDS.length);
    expect(placeKerb(k0)).toEqual(list);
    // a place taken out stays bare
    const c = { x: list[0].x, z: list[0].z, r: 2 };
    expect(placeKerb(k0, [c]).every((p) => Math.hypot(p.x - c.x, p.z - c.z) >= 2)).toBe(true);
  });
  it('its shapes are low, indexed, coloured - they merge with the undergrowth\'s plants into one geometry', () => {
    const geos = kerbGeometries();
    expect(geos).toHaveLength(KERB_KINDS.length);
    expect(KERB_KINDS[KERB_FLOWERS][0]).toBe('flowers');
    // a plant of the pack as staticGeo gives it: indexed, position + normal + colour
    const plant = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    plant.deleteAttribute('uv');
    plant.setAttribute('color', new THREE.BufferAttribute(new Float32Array(plant.getAttribute('position').count * 3), 3));
    for (const g of geos) {
      expect(g.index).not.toBeNull();
      expect(Object.keys(g.attributes).sort()).toEqual(['color', 'normal', 'position']);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeGreaterThan(-0.05);
      expect(g.boundingBox!.max.y).toBeLessThan(0.25);         // under the camera that walks the path behind her
      expect((g.index!.count / 3)).toBeLessThan(180);          // the forest's frame is near its triangles (650k, q2): ≈80 a thing on average
    }
    expect(mergeGeometries([plant, ...geos], false)).not.toBeNull();
  });
});
