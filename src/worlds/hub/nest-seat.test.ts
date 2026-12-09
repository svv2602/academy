/** The place to sit on the Great Tree: the crystal's nest (./index.ts NEST_SEAT; the customer's «1,2,3,4 - да» of 2026-12-09). */
import { describe, expect, it } from 'vitest';
import { PERCH_MIN, edgeOf } from '../../game/perch';
import { NEST_SEAT } from './nest-seat';
import { NESTS } from './layout';

describe('the nest to sit in', () => {
  it('4.2 m up, under the 6 m of any wings in the hub; from the bowl its nearest edge is outward, away from the trunk', () => {
    expect(NEST_SEAT.top).toBeGreaterThanOrEqual(PERCH_MIN);
    expect(NEST_SEAT.top).toBeLessThan(6);
    const inSeat = (x: number, z: number) => Math.hypot(x - NEST_SEAT.x, z - NEST_SEAT.z) <= NEST_SEAT.r;
    expect(inSeat(NEST_SEAT.bowl.x, NEST_SEAT.bowl.z)).toBe(true);
    const e = edgeOf((x, z) => (inSeat(x, z) ? NEST_SEAT.top : 0), NEST_SEAT.bowl.x, NEST_SEAT.bowl.z, NEST_SEAT.top)!;
    const out = NESTS[0].a, turn = Math.atan2(Math.sin(e.dir - out), Math.cos(e.dir - out));
    expect(Math.abs(turn)).toBeLessThan(0.45);
  });
});
