import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EDGE, GLADE, PLACES, POOL, RADIUS, STEP, buildGrass, placeGrass } from './grass';
import { ZONES, inMaze } from './layout';
import { pathDist, streamDist } from './terrain';

const spots = placeGrass();

describe('the grass of the forest', () => {
  it('grows on the glades and the paths\' edges only: never on a path, in the stream or the maze', () => {
    expect(spots.length).toBe(PLACES);
    for (const s of spots) {
      const d = pathDist(s.x, s.z), glade = Object.values(ZONES).some((z) => Math.hypot(z.x - s.x, z.z - s.z) < GLADE);
      expect(d).toBeGreaterThanOrEqual(EDGE[0]);
      expect(glade || d <= EDGE[1]).toBe(true);
      expect(streamDist(s.x, s.z)).toBeGreaterThanOrEqual(1.2);
      expect(inMaze(s.x, s.z, 1)).toBe(false);
    }
    expect(placeGrass()).toEqual(spots);
  });
  it('is a pool round her: one draw call, never more than POOL copies, taken anew only after STEP m, the nearest first', () => {
    const scene = new THREE.Scene(), g = buildGrass(scene, spots);
    expect(scene.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh)).toHaveLength(1);
    expect(g.mesh.castShadow).toBe(false);
    const c = ZONES.center;
    const n = g.near(c.x, c.z);
    expect(n).toBeGreaterThan(200); expect(n).toBeLessThanOrEqual(POOL);
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { g.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeLessThan(RADIUS); }
    // a step under STEP: the same copies; past it: taken anew round the new place
    g.mesh.getMatrixAt(0, m); const first = m.clone();
    g.near(c.x + STEP * 0.5, c.z);
    g.mesh.getMatrixAt(0, m); expect(m.equals(first)).toBe(true);
    const far = ZONES.grove;
    g.near(far.x, far.z);
    for (let i = 0; i < g.mesh.count; i++) { g.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); expect(Math.hypot(p.x - far.x, p.z - far.z)).toBeLessThan(RADIUS); }
    // a task open in the world: no tuft on its place; closed - the tufts back
    const c2 = ZONES.center, task = { center: new THREE.Vector3(c2.x, 0, c2.z), facing: 0, extent: { side: 3, depth: 2 } } as never;
    g.near(c2.x, c2.z, task);
    for (let i = 0; i < g.mesh.count; i++) { g.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); expect(Math.abs(p.x - c2.x) <= 3.3 && Math.abs(p.z - c2.z) <= 2.3).toBe(false); }
    const without = g.mesh.count;
    expect(g.near(c2.x, c2.z, null)).toBeGreaterThan(without);
    // the triangles drawn: the copies times a tuft's
    const tris = g.mesh.geometry.getAttribute('position').count / 3;
    expect(tris * POOL).toBeLessThanOrEqual(12_000);
  });
});
