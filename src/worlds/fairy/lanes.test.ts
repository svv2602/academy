import { describe, expect, it } from 'vitest';
import { LANE } from '../../core/tuning';
import { laneSpots } from '../../game/star-lanes';
import { LANES } from './lanes';

describe('the lanes of the fairy kingdom', () => {
  it('four to five lanes of the world, each of a few stars about four metres apart, none on the pond or in the castle', () => {
    expect(LANES.length).toBeGreaterThanOrEqual(4);
    expect(LANES.length).toBeLessThanOrEqual(5);
    for (const lane of LANES) {
      const spots = laneSpots(lane.points, LANE.stepM);
      expect(spots.length, lane.id).toBeGreaterThanOrEqual(3);
      for (const p of spots) { expect(Math.hypot(p.x - 15, p.z + 19), `${lane.id} pond`).toBeGreaterThan(9.5); expect(p.z, `${lane.id} castle`).toBeGreaterThan(-56); }
    }
    expect(new Set(LANES.map((l) => l.id)).size).toBe(LANES.length);
  });
});
