/** The sparkles' way between the islands (./way.ts): by the bridges, never off into the air. */
import { describe, expect, it } from 'vitest';
import { COLLECT } from './collect';
import { ISLANDS, SPAWN, type Place } from './layout';
import { onGround } from './terrain';
import { skyWay } from './way';

/** Walks by the way's points from `from` to `to`; every step of the straight runs must be ground. */
function walk(from: Place, to: Place): number {
  let at = from, hops = 0;
  for (; hops < 10; hops++) {
    const next = skyWay(at, to) ?? to, d = Math.hypot(next.x - at.x, next.z - at.z);
    for (let m = 0; m <= d; m += 1) expect(onGround(at.x + ((next.x - at.x) * m) / d, at.z + ((next.z - at.z) * m) / d), `off the ground from ${at.x},${at.z}`).toBe(true);
    if (next === to) return hops;
    at = next;
  }
  throw new Error('no way there');
}

describe('the way over the islands', () => {
  it('from the way in and from every piece to every other piece', () => {
    const pieces = COLLECT.items.filter((i) => i.kind === 'piece');
    for (const from of [SPAWN, ...pieces]) for (const to of pieces) if (from !== to) walk(from, to);
  });
  it('on one island: straight', () => {
    const c = ISLANDS.castle;
    expect(skyWay(c, { x: c.x + 5, z: c.z })).toBeNull();
  });
});
