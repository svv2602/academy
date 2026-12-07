import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ISLANDS } from './layout';
import { BLOSSOM, STRATA, UNDER_CRYSTALS, islandStrata, underCrystals } from './scenery';
import { buildGround, groundColor, islandAt } from './terrain';

describe('the islands in detail (2026-12-07)', () => {
  const islands = Object.values(ISLANDS);

  it('lays the rock under every island in bands of its own shades, down to as deep as the cone was', () => {
    for (const [k, i] of islands.entries()) {
      const bands = islandStrata(i, k + 1);
      expect(bands.map(([, c]) => c)).toEqual([...STRATA]);
      const box = new THREE.Box3();
      for (const [g] of bands) { g.computeBoundingBox(); box.union(g.boundingBox!); }
      expect(box.max.y).toBeLessThanOrEqual(i.top);
      expect(box.min.y).toBeCloseTo(i.top - 0.15 - i.r * 1.1, 1);
    }
  });

  it('hangs crystals under every island, all below its top and within its rim', () => {
    for (const [k, i] of islands.entries()) {
      const parts = underCrystals(i, k + 1);
      expect(parts.length).toBeGreaterThanOrEqual(8);
      for (const [g, c] of parts) {
        expect(UNDER_CRYSTALS).toContain(c);
        g.computeBoundingBox();
        const b = g.boundingBox!;
        expect(b.max.y).toBeLessThan(i.top);
        expect(Math.hypot((b.min.x + b.max.x) / 2 - i.x, (b.min.z + b.max.z) / 2 - i.z)).toBeLessThan(i.r + 1);
      }
    }
  });

  it('colours the ground of an island in patches, not one colour', () => {
    for (const i of islands) {
      const seen = new Set<string>(), c = new THREE.Color();
      for (let x = -i.r; x <= i.r; x += 1) for (let z = -i.r; z <= i.r; z += 1) {
        if (islandAt(i.x + x, i.z + z) == null) continue;
        groundColor(i.x + x, i.z + z, c);
        // coarse: a patch is a colour some steps apart, not a rounding of one
        seen.add([c.r, c.g, c.b].map((v) => Math.round(v * 12)).join(','));
      }
      expect(seen.size).toBeGreaterThanOrEqual(5);
    }
  });

  it('turns the ground of the islands up to the sky (it faced down: from above only the rock under it was seen)', () => {
    const n = buildGround(4, 12).geometry.getAttribute('normal');
    for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0);
  });

  it('blossoms in four colours of the islands', () => {
    expect(new Set(BLOSSOM).size).toBe(4);
  });
});
