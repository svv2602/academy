import { describe, expect, it } from 'vitest';
import { LANE } from '../../core/tuning';
import { laneSpots } from '../../game/star-lanes';
import { LANES } from './lanes';
import { FLOWER } from './star-flower';
import { CAPS } from './mushrooms';
import { COURSE } from './gates';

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

  it('no star of a lane lies near the star flower, a mushroom cap or in the arena of the gates (the motion games)', () => {
    const arena = { x0: COURSE.x - COURSE.boundA - 2, x1: COURSE.x + COURSE.boundA + 2, z0: COURSE.z + COURSE.backD - 2, z1: COURSE.z + COURSE.fwdD + 2 };
    for (const lane of LANES) {
      for (const p of laneSpots(lane.points, LANE.stepM)) {
        expect(Math.hypot(p.x - FLOWER.x, p.z - FLOWER.z), `${lane.id} flower`).toBeGreaterThan(4);
        for (const c of CAPS) expect(Math.hypot(p.x - c.x, p.z - c.z), `${lane.id} cap`).toBeGreaterThan(3);
        expect(p.x > arena.x0 && p.x < arena.x1 && p.z > arena.z0 && p.z < arena.z1, `${lane.id} arena of the gates`).toBe(false);
      }
    }
  });
});
