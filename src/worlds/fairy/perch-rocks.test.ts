/** The tops of the rocks of the waterfall glade, places to sit (./hiding.ts rockTops; the customer's «1,2,3,4 - да» of 2026-12-09). */
import { describe, expect, it } from 'vitest';
import { EDGE_FAR, PERCH_MIN, edgeOf } from '../../game/perch';
import { support } from './collect';
import { rockTops } from './hiding';
import { height } from './terrain';

describe('the rocks of the waterfall glade to sit on', () => {
  it('each top: high enough to sit, under the ceiling of her butterfly wings (6 m), stood on from above, its edge in reach', () => {
    const tops = rockTops();
    expect(tops.length).toBe(18);
    for (const k of tops) {
      const over = k.top - height(k.x, k.z);
      expect(over).toBeGreaterThanOrEqual(PERCH_MIN);
      expect(over).toBeLessThan(6);
      expect(support(k.x, k.z, k.top + 0.5)).toBe(k.top);
      expect(support(k.x, k.z, height(k.x, k.z))).toBeNull();          // from the grass she walks by it
      const topAt = (x: number, z: number) => support(x, z, k.top + 0.01) ?? height(x, z);
      const e = edgeOf(topAt, k.x, k.z, k.top);
      expect(e).not.toBeNull();
      expect(e!.d).toBeLessThan(EDGE_FAR);
    }
  });
});
