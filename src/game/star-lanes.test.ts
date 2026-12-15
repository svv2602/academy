import { describe, expect, it } from 'vitest';
import { LANE } from '../core/tuning';
import { laneSpots, lanesOf, takenOf } from './star-lanes';
import { defaultWorld } from '../core/save';

describe('the lanes of yellow stars (A5a)', () => {
  it('a star every LANE.stepM m along the line, from its first point', () => {
    const s = laneSpots([[0, 0], [0, 10]], 4);
    expect(s).toEqual([{ x: 0, z: 0 }, { x: 0, z: 4 }, { x: 0, z: 8 }]);
    const bent = laneSpots([[0, 0], [6, 0], [6, 6]], 4);
    for (let i = 1; i < bent.length; i++) expect(Math.hypot(bent[i].x - bent[i - 1].x, bent[i].z - bent[i - 1].z)).toBeLessThanOrEqual(4 + 1e-9);
    expect(bent[0]).toEqual({ x: 0, z: 0 });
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
