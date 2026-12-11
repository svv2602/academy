/** The animals at the house in the finale (./gather.ts): five, one of each land, in the yard, off the house and the door's spot. */
import { describe, expect, it } from 'vitest';
import { GATHER } from './gather';
import { FAN_SPOT, HOUSE, LANDS } from './layout';
import { BABY_IDS } from '../../game/rescued';
import { SHAPES } from '../../game/pet-shape';

describe('the animals of the lands at the house', () => {
  it('one of each land, each a figure of ours, in the yard, clear of the house and of the finale\'s spot', () => {
    expect(new Set(GATHER.map((a) => a.land)).size).toBe(5);
    for (const a of GATHER) {
      expect(BABY_IDS as readonly string[]).toContain(a.id);
      expect(SHAPES[a.id]).toBeTruthy();
      expect(Math.hypot(a.at.x, a.at.z)).toBeLessThan(LANDS.yard.r - 2);
      expect(a.at.z, a.id).toBeGreaterThan(HOUSE.z + HOUSE.d / 2 + 1);
      expect(Math.hypot(a.at.x - FAN_SPOT.x, a.at.z - FAN_SPOT.z), a.id).toBeGreaterThan(2);
    }
  });
});
