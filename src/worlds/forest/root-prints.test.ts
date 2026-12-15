/**
 * The prints between the roots (PLAY-60, ./root-prints.ts): they lead into the cave's opening and stay out of its mound, and
 * are not drawn from the views over the village (the budget of the forest's draw calls, tools/forest-grey.mjs --budget).
 */
import { describe, expect, it } from 'vitest';
import { ROOTS_SHOW_R, rootPrints } from './root-prints';
import { ROOTS, ZONES } from './layout';
import { ROOTS_R } from './roots';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
describe('the prints between the roots', () => {
  const prints = rootPrints();

  it('lead from the way\'s side into the cave\'s opening, out of the mound', () => {
    expect(prints.length).toBeGreaterThan(6);
    expect(dist(prints[0], ROOTS)).toBeGreaterThan(ROOTS_R + 2);
    expect(dist(prints.at(-1)!, ROOTS)).toBeLessThan(ROOTS_R);
    // into the opening: each within the half-width of its turn to `face` (./roots.ts ROOTS_OPEN), once inside the ring
    for (const p of prints.filter((q) => dist(q, ROOTS) < ROOTS_R + 0.5)) {
      const a = Math.atan2(p.x - ROOTS.x, p.z - ROOTS.z);
      expect(Math.abs(Math.atan2(Math.sin(a - ROOTS.face), Math.cos(a - ROOTS.face)))).toBeLessThan(0.62);
    }
  });

  it('never drawn from the views over the village', () => {
    for (const z of ['village', 'owl', 'center'] as const) expect(dist(ZONES[z], ROOTS), z).toBeGreaterThan(ROOTS_SHOW_R + 5);
  });
});
