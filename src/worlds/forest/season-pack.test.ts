/**
 * The forest's spring pack (./season-pack.ts): within the lead's 7 thousand triangles (2026-12-12: no more than the berries
 * it hides give back at the heaviest point), the snowdrops on the ground, the catkins under the Oak's crown, and the
 * ring round Yasen only once his request is done - the pack grows by it (the pass's step 5c).
 */
import { describe, expect, it } from 'vitest';
import { OAK, ZONES } from './layout';
import { ENTRY_OFF, SPRING, entryClumps, springParts } from './season-pack';
import { pathDist } from './terrain';

const tris = (parts: { getAttribute(n: string): { count: number } }[]) => parts.reduce((n, p) => n + p.getAttribute('position').count / 3, 0);
const ground = () => 0;

describe('the spring of the forest in one pack', () => {
  it('within 7000 triangles with the ring, and the ring makes it grow', () => {
    const without = tris(springParts({ groundY: ground, clear: [], ring: null }));
    const withRing = tris(springParts({ groundY: ground, clear: [], ring: { x: 0, z: 0 } }));
    expect(withRing).toBeLessThanOrEqual(7000);
    expect(withRing).toBeGreaterThan(without);
  });

  it('clumps of snowdrops at the edge of the path where she comes in, not on its trodden middle (0.9 m)', () => {
    const at = entryClumps();
    expect(at.length).toBeGreaterThanOrEqual(6);
    expect(ENTRY_OFF[0]).toBeGreaterThan(0.9);
    for (const c of at) { expect(pathDist(c.x, c.z)).toBeGreaterThanOrEqual(ENTRY_OFF[0]); expect(pathDist(c.x, c.z)).toBeLessThanOrEqual(ENTRY_OFF[1]); }
  });

  it('the catkins hang under the Oak\'s crown, round its trunk', () => {
    const parts = springParts({ groundY: ground, clear: [], ring: null });
    const catkins = parts.filter((p) => { p.computeBoundingBox(); return p.boundingBox!.max.y > 2; });
    expect(catkins).toHaveLength(SPRING.catkins);
    for (const c of catkins) {
      const b = c.boundingBox!, x = (b.min.x + b.max.x) / 2 - ZONES.oak.x, z = (b.min.z + b.max.z) / 2 - ZONES.oak.z;
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(OAK.crownR);
      expect(b.max.y).toBeLessThanOrEqual(OAK.crownY);
      // their tips below the crown's bottom: seen from the ground
      expect(b.min.y).toBeLessThan(OAK.crownY - OAK.crownR * 0.8);
    }
  });
});
