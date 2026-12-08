/** The rainbow drops of «Моя галявина» (./high.ts): three, up high, clear of what she builds and of her way in. */
import { describe, expect, it } from 'vitest';
import { collectProblems } from '../../game/collections';
import { GLADE_COLLECT } from './high';
import { RADIUS, kept } from './layout';

describe('the rainbow drops of the glade', () => {
  it('three up high, two low and one at the top; over the meadow, clear of the plot, the wicket and the way between', () => {
    expect(collectProblems(GLADE_COLLECT)).toEqual([]);
    for (const d of GLADE_COLLECT.items) {
      expect(Math.hypot(d.x, d.z)).toBeLessThan(RADIUS - 4);
      expect(kept(d.x, d.z, 3)).toBe(false);
    }
  });
});
