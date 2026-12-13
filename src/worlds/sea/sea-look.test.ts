import { describe, expect, it } from 'vitest';
import { CASTLE, HALF, MYSTERY_ROCKS, SHIP, ZONES } from './layout';
import { GROVES, GROVE_GAP, WAYSIDE_KEEP, kelpGroves, sightLines, SIGHT } from './scenery';
import { lineDist, pathDist } from './terrain';
import { THIN, laminariaGeometry, richRockGeometry } from './sea-look';
import { waysidePlaces } from './wayside';

describe('the groves of laminaria', () => {
  const groves = kelpGroves();
  it('are there, as many as asked, far apart, where she swims', () => {
    expect(groves.length).toBe(GROVES);
    for (const [i, a] of groves.entries()) {
      expect(Math.hypot(a.x, a.z)).toBeLessThan(HALF * 0.72);
      for (const b of groves.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(GROVE_GAP);
    }
  });
  it('stand off the ways, the lines of sight, the zones, the castle, the ship, the mystery rocks and the wayside', () => {
    for (const g of groves) {
      expect(pathDist(g.x, g.z)).toBeGreaterThan(g.r);
      for (const l of sightLines()) expect(lineDist(l, g.x, g.z)).toBeGreaterThan(SIGHT + g.r);
      for (const z of Object.values(ZONES)) expect(Math.hypot(z.x - g.x, z.z - g.z)).toBeGreaterThan(g.r + 8);
      expect(Math.hypot(CASTLE.x - g.x, CASTLE.z - g.z)).toBeGreaterThan(CASTLE.ring + g.r);
      expect(Math.hypot(SHIP.x - g.x, SHIP.z - g.z)).toBeGreaterThan(SHIP.len / 2 + g.r);
      for (const p of [...MYSTERY_ROCKS, ...WAYSIDE_KEEP]) expect(Math.hypot(p.x - g.x, p.z - g.z)).toBeGreaterThan(g.r + 3);
    }
  });
});

describe('the wayside the groves keep clear of', () => {
  it('is where the wayside of the sea puts its creatures now (WAYSIDE_KEEP follows waysidePlaces)', () => {
    const now = waysidePlaces().map((p) => [Math.round(p.x), Math.round(p.z)]).sort();
    expect(WAYSIDE_KEEP.map((p) => [Math.round(p.x), Math.round(p.z)]).sort()).toEqual(now);
  });
});

describe('the shapes of the look', () => {
  it('stay light: a rock and a laminaria', () => {
    expect(richRockGeometry().getAttribute('position').count / 3).toBeLessThan(400);
    expect(laminariaGeometry(7).getAttribute('position').count / 3).toBeLessThan(400);
  });
});

describe('the far cliffs', () => {
  it('ring the sea past its rim, on the ground, as many as said', async () => {
    const { FAR_RIDGES, farRidges } = await import('./sea-look');
    const all = farRidges(HALF);
    expect(all.length).toBe(FAR_RIDGES);
    for (const t of all) {
      const r = Math.hypot(t.x, t.z);
      expect(r).toBeGreaterThan(HALF + 12);       // past the rim's kelp, where nobody swims
      expect(r + t.w * 0.8).toBeLessThan(HALF + 40);   // its depth (0.6 of its width, facets 1.25) on the ground (./terrain.ts buildGround: HALF + 40)
    }
  });
});

describe('the light through a laminaria', () => {
  it('marks its stem, its leaves and its floats; a float knows the way out of its middle', () => {
    const t = laminariaGeometry(7).getAttribute('thin'), kinds = new Set<number>();
    for (let i = 0; i < t.count; i++) {
      kinds.add(t.getW(i));
      expect(Math.hypot(t.getX(i), t.getY(i), t.getZ(i))).toBeCloseTo(t.getW(i) === THIN.bead ? 1 : 0, 5);
    }
    expect([...kinds].sort()).toEqual([THIN.stem, THIN.leaf, THIN.bead]);
  });
});
