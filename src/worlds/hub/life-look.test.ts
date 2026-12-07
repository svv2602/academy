/** The life of the hub (./life-look.ts): the birds' crowns spread round the ring's near row, the butterflies on the glade. */
import { describe, expect, it } from 'vitest';
import { RADIUS, TREE } from './layout';
import { BUTTERFLIES, PERCHES, butterflySpots, perchesOf } from './life-look';
import { RING_ROWS, placeRing } from './ring-look';

describe('the life of the hub', () => {
  it('seats the birds on crowns of the ring\'s near row, spread round it, high up', () => {
    const p = perchesOf(placeRing());
    expect(p.length).toBe(PERCHES);
    expect(new Set(p.map((v) => `${v.x.toFixed(1)},${v.z.toFixed(1)}`)).size).toBe(PERCHES);
    for (const v of p) { expect(Math.hypot(v.x, v.z)).toBeLessThan(RING_ROWS[0][0] + 3); expect(v.y).toBeGreaterThan(5); }
    // round the ring: the angles cover more than three quarters of it
    const a = p.map((v) => Math.atan2(v.x, v.z)).sort((x, y) => x - y);
    expect(a[a.length - 1] - a[0]).toBeGreaterThan(Math.PI * 1.5);
  });

  it('lets the butterflies start over the glade, off the trunk', () => {
    const s = butterflySpots();
    expect(s.length).toBe(BUTTERFLIES.n);
    for (const b of s) { const r = Math.hypot(b.x, b.z); expect(r).toBeGreaterThan(TREE.r + 4); expect(r).toBeLessThan(RADIUS); }
  });
});
