// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));
import { LANE } from '../../core/tuning';
import { laneSpots } from '../../game/star-lanes';
import { FRIENDS } from './index';
import { EDGE, HALF, RIVER_HALF, SPAWN } from './layout';
import { AVOID, LANES } from './lanes';
import { pathDist, riverDist } from './terrain';

const spots = LANES.flatMap((l) => laneSpots(l.points, LANE.stepM, l.skip).map((p) => ({ ...p, lane: l.id })));

describe('the lanes of yellow stars of the Sweet Land (A5a)', () => {
  it('four to five lanes along the paths, each of a few stars about four metres apart', () => {
    expect(LANES.length).toBeGreaterThanOrEqual(4);
    expect(LANES.length).toBeLessThanOrEqual(5);
    expect(new Set(LANES.map((l) => l.id)).size).toBe(LANES.length);
    for (const l of LANES) expect(spots.filter((s) => s.lane === l.id).length, l.id).toBeGreaterThanOrEqual(3);
  });

  it('the first leads from the square, where she comes in (Pastila stands there), toward the next friend; its stars are as many as a lane has, not all the way', () => {
    const first = laneSpots(LANES[0].points, LANE.stepM, LANES[0].skip), g = FRIENDS.find((f) => f.id === 'imbir')!;
    expect(Math.hypot(first[0].x - SPAWN.x, first[0].z - SPAWN.z)).toBeLessThan(16);
    const end = first[first.length - 1];
    expect(Math.hypot(end.x - g.x, end.z - g.z)).toBeLessThan(Math.hypot(first[0].x - g.x, first[0].z - g.z) - 10);
  });

  it('no star in the reach of a talk, on a find, a secret, a mysterious star, the easel or the place of a task; none over the river or out of the map', () => {
    for (const s of spots) {
      for (const f of FRIENDS) expect(Math.hypot(s.x - f.x, s.z - f.z), `${s.lane} ${f.id}`).toBeGreaterThan(6);
      for (const a of AVOID) expect(Math.hypot(s.x - a.x, s.z - a.z), `${s.lane} at ${a.x.toFixed(1)},${a.z.toFixed(1)}`).toBeGreaterThanOrEqual(a.r);
      expect(riverDist(s.x, s.z), `${s.lane} river`).toBeGreaterThan(RIVER_HALF + 1);
      expect(Math.hypot(s.x, s.z), `${s.lane} edge`).toBeLessThan(HALF - EDGE);
    }
  });

  it('every star can be walked to: it stands on a path of the map (the first lane begins on the glade, 10 m of grass)', () => {
    for (const s of spots) if (Math.hypot(s.x - SPAWN.x, s.z - SPAWN.z) > 12) expect(pathDist(s.x, s.z), s.lane).toBeLessThan(0.3);
  });
});
