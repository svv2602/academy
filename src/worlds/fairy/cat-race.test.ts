// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { LANE } from '../../core/tuning';
import { laneSpots } from '../../game/star-lanes';
import { BALL, BALL_REACH, RACE_WAY, raceLights } from './cat-race-play';
import { LANES } from './lanes';
import { EASEL, MYSTERY_SPOTS, POND, SHOP_SIGN, SPAWN } from './layout';
import { FLOWER } from './star-flower';

describe('the catch-up with the cat in the first world', () => {
  it('six lights, a run of some forty metres, none in the pond', () => {
    const l = raceLights();
    expect(l).toHaveLength(6);
    for (const p of l) expect(Math.hypot(p.x - POND.x, p.z - POND.z)).toBeGreaterThan(POND.r);
    expect(RACE_WAY[0]).toEqual([0, 12]);
  });

  it('the ball is near the spawn and ahead of her, its button clear of the other places', () => {
    expect(Math.hypot(BALL.x - SPAWN.x, BALL.z - SPAWN.z)).toBeLessThan(7);
    expect(BALL.z).toBeLessThan(SPAWN.z);
    for (const lane of LANES) for (const p of laneSpots(lane.points, LANE.stepM)) expect(Math.hypot(p.x - BALL.x, p.z - BALL.z), lane.id).toBeGreaterThan(BALL_REACH + 0.6);
    for (const [name, p, r] of [['sign', SHOP_SIGN, 2.4], ['flower', FLOWER, 3], ['easel', EASEL, 3]] as const) expect(Math.hypot(p.x - BALL.x, p.z - BALL.z), name).toBeGreaterThan(BALL_REACH + r);
    for (const p of MYSTERY_SPOTS) expect(Math.hypot(p.x - BALL.x, p.z - BALL.z)).toBeGreaterThan(BALL_REACH + 2);
  });
});
