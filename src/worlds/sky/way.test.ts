/** The sparkles' way between the islands (./way.ts): by the bridges, never off into the air. */
import { describe, expect, it } from 'vitest';
import { COLLECT } from './collect';
import { GANGWAY, ISLANDS, ISLET_GANGWAY, RAY_ISLET, SPAWN, type Place } from './layout';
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

describe('the way to the far islet, by the airship', () => {
  const islet = RAY_ISLET, c = ISLANDS.castle;
  it('from every island to the islet: over the bridges to the gangway on the pier', () => {
    for (const from of [SPAWN, ISLANDS.mills, ISLANDS.dragon, ISLANDS.observatory, ISLANDS.pier]) {
      let at: Place = from;
      for (let hops = 0; at !== GANGWAY; hops++) {
        expect(hops).toBeLessThan(8);
        const next = skyWay(at, islet, true)!, d = Math.hypot(next.x - at.x, next.z - at.z);
        for (let m = 0; m <= d; m += 1) expect(onGround(at.x + ((next.x - at.x) * m) / d, at.z + ((next.z - at.z) * m) / d), `off the ground from ${at.x},${at.z}`).toBe(true);
        at = next;
      }
    }
  });
  it('from the islet to anywhere else: to its gangway; on the islet: straight', () => {
    for (const to of [SPAWN, c, ISLANDS.pier, ISLANDS.observatory]) expect(skyWay(islet, to, true)).toBe(ISLET_GANGWAY);
    expect(skyWay(ISLET_GANGWAY, islet, true)).toBeNull();
  });
  it('before the airship flies: no gangway', () => {
    expect(skyWay(SPAWN, islet)).not.toBe(GANGWAY);
    expect(skyWay(islet, c)).toBeNull();
  });
});
