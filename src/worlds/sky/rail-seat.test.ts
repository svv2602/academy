/** The seat on the rail of clouds by a ledge of an island (./scenery.ts railTop; the customer's «1,2,3,4 - да» of 2026-12-09). */
import { describe, expect, it } from 'vitest';
import { PUFF, placeRails, railTop } from './scenery';
import { ground, height } from './terrain';

describe('the rail of clouds she sits on', () => {
  it('over a puff: its top, about its scale over the ground; off the rail: none; the sky is a world of ledges', () => {
    const rails = placeRails();
    const p = rails[0];
    const top = railTop(rails, p.x, p.z)!;
    expect(top).toBeCloseTo(height(p.x, p.z) + (PUFF.lift + PUFF.half) * p.s, 1);
    expect(top - height(p.x, p.z)).toBeGreaterThan(0.8);
    expect(top - height(p.x, p.z)).toBeLessThan(1.6);
    expect(railTop(rails, 0, 0)).toBeNull();
    expect(ground.ledges).toBe(true);
  });
});
