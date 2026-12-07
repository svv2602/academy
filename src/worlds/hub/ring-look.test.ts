/**
 * The ring of the forest round the hub's glade (./ring-look.ts): the same ring at every run, outside the glade and off the
 * camera's tour, a twelfth a mesh of one material casting no shadow, and its triangles in RING_BUDGET. No file is loaded:
 * the models are fakes of their real triangle counts (the .glb headers): CommonTree_3_far 752, CommonTree_4_far 645,
 * PineTree_1 1911; RockMedium1-3 342 / 244 / 522.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HUB_FLYOVER } from './flyover-path';
import { RADIUS } from './layout';
import { RING_BUDGET, RING_ROCKS, RING_ROWS, RING_SECTORS, RING_TREES, buildRingLook, placeRing, sectorOf, type RingLoads } from './ring-look';

/** A model of `tris` triangles, colours in its vertices, as `staticGeo` gives it. */
function fake(tris: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, Math.ceil(tris / 2), 1);
  g.setIndex(Array.from(g.index!.array).slice(0, tris * 3));
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(0.5), 3));
  return g;
}
const loads = (): RingLoads => ({ trees: [752, 645, 1911].map(fake), rocks: [342, 244, 522].map(fake) });
const tris = (m: THREE.Mesh) => m.geometry.index!.count / 3;

describe('the ring of the forest round the hub', () => {
  const ring = placeRing();

  it('is the same at every run, as many places as the grey ring had, a rock every fifth', () => {
    expect(placeRing()).toEqual(ring);
    expect(ring.length).toBe(RING_ROWS.reduce((a, [, n]) => a + n, 0));
    expect(ring.filter((i) => i.rock).length).toBe(RING_ROWS.reduce((a, [, n]) => a + Math.floor((n + 2) / 5), 0));
    for (const i of ring) expect(i.kind).toBeLessThan(i.rock ? RING_ROCKS.length : RING_TREES.length);
  });

  it('mixes its trees, the spruce the fewest', () => {
    const trees = ring.filter((i) => !i.rock), n = (k: number) => trees.filter((i) => i.kind === k).length;
    for (let k = 0; k < RING_TREES.length; k++) expect(n(k)).toBeGreaterThan(0);
    expect(n(2)).toBeLessThan(Math.min(n(0), n(1)));
    expect(new Set(trees.map((i) => i.s.toFixed(2))).size).toBeGreaterThan(trees.length / 2);
  });

  it('stands outside the glade and off the camera\'s tour', () => {
    for (const i of ring) {
      expect(Math.hypot(i.x, i.z)).toBeGreaterThan(RADIUS + 2);
      for (const p of HUB_FLYOVER.points) expect(Math.hypot(i.x - p.pos[0], i.z - p.pos[2])).toBeGreaterThan(2.5);
    }
  });

  it('is drawn a twelfth a mesh, of one material, casting no shadow, in its budget of triangles', () => {
    const scene = new THREE.Scene(), meshes = buildRingLook(scene, loads(), ring);
    expect(meshes.length).toBe(RING_SECTORS);
    expect(new Set(meshes.map((m) => m.material)).size).toBe(1);
    for (const m of meshes) { expect(m.castShadow).toBe(false); expect(m.geometry.getAttribute('color')).toBeTruthy(); }
    // every thing in the piece it stands in
    for (const [k, m] of meshes.entries()) {
      const want = ring.filter((i) => sectorOf(i.x, i.z) === k).reduce((a, i) => a + (i.rock ? [342, 244, 522] : [752, 645, 1911])[i.kind], 0);
      expect(tris(m)).toBe(want);
    }
    const all = meshes.reduce((a, m) => a + tris(m), 0);
    expect(all).toBeLessThanOrEqual(RING_BUDGET.triangles);
    expect(all).toBeGreaterThan(RING_BUDGET.triangles * 0.8);   // the fakes are the real sizes: the budget is not hollow
  });
});
