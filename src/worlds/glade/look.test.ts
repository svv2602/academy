/**
 * The look of «Моя галявина» (./look.ts): the meadow stays flat where she walks and builds, nothing tall grows on the plot,
 * the wicket or the way between, and the trees ring the meadow so its edge is never seen.
 */
import { describe, expect, it } from 'vitest';
import { PLOT, RADIUS, WICKET, kept } from './layout';
import { HILLS_FROM, heightAt, placeTrees } from './look';

describe('the look of the glade', () => {
  it('flat where she walks: the meadow inside its radius; the hills rise beyond it', () => {
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 8, RADIUS]) expect(heightAt(Math.cos(a) * r, Math.sin(a) * r)).toBe(0);
    expect(RADIUS).toBeLessThan(HILLS_FROM);
    expect(heightAt(0, 80)).toBeGreaterThan(4);
  });
  const { trees } = placeTrees(kept);
  it('no tree on the plot, at the wicket or on the way between (3 m clear)', () => {
    for (const t of trees) expect(kept(t.x, t.z, 2.5), `${t.x.toFixed(1)},${t.z.toFixed(1)}`).toBe(false);
    expect(kept(PLOT.x, PLOT.z) && kept(WICKET.x, WICKET.z) && kept(0, 6.5)).toBe(true);
  });
  it('a ring of near trees all round the meadow (no gap wider than 60°) and a far ring behind', () => {
    const near = trees.filter((t) => t.near && Math.hypot(t.x, t.z) >= HILLS_FROM - 1);
    expect(near.length).toBeGreaterThanOrEqual(30);
    const angles = near.map((t) => Math.atan2(t.z, t.x)).sort((a, b) => a - b);
    const gaps = angles.map((a, i) => (i ? a - angles[i - 1] : a + Math.PI * 2 - angles[angles.length - 1]));
    expect(Math.max(...gaps)).toBeLessThan(Math.PI / 3);
    expect(trees.filter((t) => !t.near).length).toBeGreaterThanOrEqual(40);
  });
});

describe('the wicket to the reserve in the yard', () => {
  it('stands only when the reserve is listed and the Sky Islands are done: before that the yard has no gate that leads nowhere', async () => {
    const { reserveWicketStands } = await import('./layout');
    expect(reserveWicketStands(true, true)).toBe(true);
    expect(reserveWicketStands(true, false)).toBe(false);
    expect(reserveWicketStands(false, true)).toBe(false);
  });
});
