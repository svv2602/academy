/**
 * The ground of the hub's glade (./ground-look.ts): patches of shades in the vertices, facing up, and no grass where she
 * passes through an arch, at the cauldron, the board, the stump or under the roots.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD } from './board-look';
import { CAULDRON } from './cauldron-look';
import { ROOTS_EDGE, inPassage } from './glade-look';
import { GROUND_R, groundColour, groundMesh, noTuft } from './ground-look';
import { PORTALS, RADIUS, arrivalAt } from './layout';
import { stumpAt } from './tree-look';

describe('the ground of the hub', () => {
  it('lies in patches of shades, not one green', () => {
    const seen = new Set<string>(), c = new THREE.Color();
    for (let x = -RADIUS; x <= RADIUS; x += 1) for (let z = -RADIUS; z <= RADIUS; z += 1) {
      groundColour(x, z, c);
      seen.add([c.r, c.g, c.b].map((v) => Math.round(v * 24)).join(','));
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it('is one mesh to the ring of the forest, its colours in its vertices, facing up', () => {
    const m = groundMesh(), n = m.geometry.getAttribute('normal');
    expect(m.geometry.getAttribute('color')).toBeTruthy();
    m.geometry.computeBoundingSphere();
    expect(m.geometry.boundingSphere!.radius).toBeCloseTo(GROUND_R, 0);
    for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0.99);
  });

  it('grows no grass in a passage, at an arrival, the cauldron, the board, the stump or under the roots', () => {
    for (const a of PORTALS) {
      expect(noTuft(a.x, a.z)).toBe(true);
      const r = arrivalAt(a.shelf);
      if (inPassage(a, r.x, r.z)) expect(noTuft(r.x, r.z)).toBe(true);
    }
    for (const s of [CAULDRON, BOARD, stumpAt()]) expect(noTuft(s.x, s.z)).toBe(true);
    expect(noTuft(0, ROOTS_EDGE - 1.5)).toBe(true);
    expect(noTuft(RADIUS - 3, 0.5)).toBe(false);
  });
});
