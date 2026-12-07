/** Gromykhalo's first flight (./flight.ts): the places on and off his island, the way he walks, the arc, the pick. */
import { describe, expect, it } from 'vitest';
import { ARC, CLOUDS, DRAGON_HOME, EDGE, EDGE_DRAGON, FLOWN_HOME, GIVE_UP, HELP_AT, HELP_R, LANDING, TALK_R, arcAt, givenUp, pickCloud, type Phase } from './flight';
import { BUSH_WALL } from './hiding';
import { ISLANDS, MYSTERY_ROCKS, NOOK_ENDS } from './layout';
import { placeTrees } from './scenery';
import { islandAt } from './terrain';

const D = ISLANDS.dragon, rOf = (p: { x: number; z: number }) => Math.hypot(p.x - D.x, p.z - D.z);
/** His chain's place (./index.ts FRIENDS: the island's middle + (3, 2.5)). */
const HOME = { x: D.x + 3, z: D.z + 2.5 };
/** The least distance from `p` to the segment a-b. */
function segDist(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k);
}

describe('the first flight of Gromykhalo', () => {
  it('stands her and him at the edge inside the rail, his new home on the island, the clouds and the landing off it', () => {
    for (const p of [EDGE, EDGE_DRAGON, FLOWN_HOME]) { expect(islandAt(p.x, p.z)).toBe('dragon'); expect(rOf(p)).toBeLessThan(D.r - 1); }
    expect(rOf(FLOWN_HOME)).toBeGreaterThan(rOf(HOME) + 4);   // nearer the edge than his chain's place
    for (const p of [...CLOUDS, LANDING]) { expect(islandAt(p.x, p.z)).toBeNull(); expect(rOf(p)).toBeGreaterThan(D.r + 2); }
    // three clouds, apart from each other, near to far
    const r = CLOUDS.map(rOf);
    expect(r[0]).toBeLessThan(r[1]); expect(r[1]).toBeLessThan(r[2]);
  });

  it('keeps the scene off the nook\'s way, the hiding bushes and the trees', () => {
    for (const e of NOOK_ENDS) for (const p of [EDGE, EDGE_DRAGON, FLOWN_HOME]) expect(Math.hypot(p.x - e.x, p.z - e.z)).toBeGreaterThan(5);
    const trees = placeTrees().trees;
    for (const [a, b] of [[HOME, EDGE_DRAGON], [EDGE_DRAGON, FLOWN_HOME]] as const) {
      for (const m of MYSTERY_ROCKS) expect(segDist(m, a, b)).toBeGreaterThan(BUSH_WALL + 0.6);
      for (const t of trees) expect(segDist(t, a, b)).toBeGreaterThan(1.2);
    }
    for (const m of MYSTERY_ROCKS) expect(Math.hypot(FLOWN_HOME.x - m.x, FLOWN_HOME.z - m.z)).toBeGreaterThan(BUSH_WALL + 1.6);
  });

  it('puts the button of the flight on his way to the edge, out of his talk\'s reach (his replays stay his)', () => {
    expect(DRAGON_HOME).toEqual(HOME);
    expect(islandAt(HELP_AT.x, HELP_AT.z)).toBe('dragon');
    expect(Math.hypot(HELP_AT.x - HOME.x, HELP_AT.z - HOME.z)).toBeGreaterThan(TALK_R + HELP_R - 0.01);
    expect(segDist(HELP_AT, HOME, EDGE_DRAGON)).toBeLessThan(0.01);
    for (const m of MYSTERY_ROCKS) expect(Math.hypot(HELP_AT.x - m.x, HELP_AT.z - m.z)).toBeGreaterThan(BUSH_WALL + HELP_R);
    for (const t of placeTrees().trees) expect(Math.hypot(HELP_AT.x - t.x, HELP_AT.z - t.z)).toBeGreaterThan(1.2);
  });

  it('flies an arc from the edge to the cloud, highest in the middle', () => {
    const a = arcAt(EDGE_DRAGON, LANDING, 0), m = arcAt(EDGE_DRAGON, LANDING, 0.5), b = arcAt(EDGE_DRAGON, LANDING, 1);
    expect(a).toEqual({ x: EDGE_DRAGON.x, y: 0, z: EDGE_DRAGON.z });
    expect(b.x).toBeCloseTo(LANDING.x); expect(b.z).toBeCloseTo(LANDING.z); expect(b.y).toBeCloseTo(0);
    expect(m.y).toBeCloseTo(ARC);
  });

  it('picks the cloud nearest a tap within reach, any of them, and none out of it', () => {
    expect(pickCloud([200, 30, 60], 70)).toBe(1);
    expect(pickCloud([10, 300, 300], 70)).toBe(0);
    expect(pickCloud([300, 300, 20], 70)).toBe(2);
    expect(pickCloud([80, 90, 100], 70)).toBe(-1);
  });

  it('gives the scene up only while it waits on her and she is off the island', () => {
    const far = { x: D.x, z: D.z + GIVE_UP + 1 }, near = { x: D.x, z: D.z };
    for (const p of ['ask', 'pick', 'edge'] as Phase[]) { expect(givenUp(p, far)).toBe(true); expect(givenUp(p, near)).toBe(false); }
    for (const p of ['idle', 'cheer', 'flight', 'landed', 'back', 'done'] as Phase[]) expect(givenUp(p, far)).toBe(false);
  });
});
