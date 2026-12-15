import { describe, expect, it } from 'vitest';
import { LANE } from '../../core/tuning';
import { LANES, laneSpots, lanesOf, takenOf } from './star-lanes';
import { defaultWorld } from '../../core/save';

describe('the lanes of yellow stars (A5a)', () => {
  it('a star every LANE.stepM m along the line, from its first point', () => {
    const s = laneSpots([[0, 0], [0, 10]], 4);
    expect(s).toEqual([{ x: 0, z: 0 }, { x: 0, z: 4 }, { x: 0, z: 8 }]);
    const bent = laneSpots([[0, 0], [6, 0], [6, 6]], 4);
    for (let i = 1; i < bent.length; i++) expect(Math.hypot(bent[i].x - bent[i - 1].x, bent[i].z - bent[i - 1].z)).toBeLessThanOrEqual(4 + 1e-9);
    expect(bent[0]).toEqual({ x: 0, z: 0 });
  });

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

  it('a lane taken grows again LANE.regrowS s of game time after its last star, not before; a star taken a moment ago holds the rest back', () => {
    const state = lanesOf(defaultWorld() as never);
    state.lanes.fox = { at: 100, taken: [0, 1] };
    state.clock = 100 + LANE.regrowS - 1;
    expect(takenOf(state, 'fox')).toEqual([0, 1]);
    state.clock = 100 + LANE.regrowS;
    expect(takenOf(state, 'fox')).toEqual([]);
    expect(state.lanes.fox).toBeUndefined();
    expect(takenOf(state, 'queen')).toEqual([]);
  });

  it('a damaged state is made anew', () => {
    const ws = defaultWorld() as unknown as { lanes?: unknown };
    ws.lanes = { clock: 'x' };
    expect(lanesOf(ws as never)).toEqual({ clock: 0, lanes: {} });
  });
});
