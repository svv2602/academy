/**
 * The ground of the hub's glade (./ground-look.ts): patches of shades in the vertices, facing up, and no grass where she
 * passes through an arch, at the cauldron, the board, the stump or under the roots.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD } from './board-look';
import { CAULDRON } from './cauldron-look';
import { ROOTS_EDGE, inPassage } from './glade-look';
import { GROUND_R, HILLS_FROM, groundColour, groundMesh, heightAt, noTuft } from './ground-look';
import { RING_ROWS } from './ring-look';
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

  it('is one mesh, flat under the glade and the ring, rising into hills behind it, colours in its vertices, facing up', () => {
    const m = groundMesh(), n = m.geometry.getAttribute('normal'), p = m.geometry.getAttribute('position');
    expect(m.geometry.getAttribute('color')).toBeTruthy();
    let far = 0, top = 0;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      far = Math.max(far, r);
      expect(n.getY(i)).toBeGreaterThan(0.5);
      if (r < HILLS_FROM) expect(p.getY(i)).toBeCloseTo(0, 6); else top = Math.max(top, p.getY(i));
      if (r < HILLS_FROM - 3) expect(n.getY(i)).toBeGreaterThan(0.99);
    }
    expect(far).toBeCloseTo(GROUND_R, 0);
    expect(top).toBeGreaterThan(8);
    // the ring of the forest stands on the flat
    for (const [r] of RING_ROWS) expect(heightAt(r + 2.5, 0)).toBe(0);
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
