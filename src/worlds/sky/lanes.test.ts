// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));
import { LANE } from '../../core/tuning';
import { laneSpots } from '../../game/star-lanes';
import { FRIENDS } from './index';
import { BRIDGES, BRIDGE_W, CLOUD_GAP, ISLANDS, RAIL, SPAWN, ZONES, type ZoneId } from './layout';
import { AVOID, LANES, SHOW_R } from './lanes';

const spots = LANES.flatMap((l) => laneSpots(l.points, LANE.stepM, l.skip).map((p) => ({ ...p, lane: l.id })));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the lanes of yellow stars of the sky (A5a)', () => {
  it('four to five lanes, each of a few stars about four metres apart', () => {
    expect(LANES.length).toBeGreaterThanOrEqual(4);
    expect(LANES.length).toBeLessThanOrEqual(5);
    expect(new Set(LANES.map((l) => l.id)).size).toBe(LANES.length);
    for (const l of LANES) expect(spots.filter((s) => s.lane === l.id).length, l.id).toBeGreaterThanOrEqual(3);
  });

  it('the first leads from the castle island, where she comes in, out toward the observatory', () => {
    const first = laneSpots(LANES[0].points, LANE.stepM, LANES[0].skip);
    expect(dist(first[0], SPAWN)).toBeLessThan(22);
    expect(dist(first[first.length - 1], ZONES.observatory)).toBeLessThan(dist(first[0], ZONES.observatory) - 10);
  });

  it('no star over the void: each stands on an island (inside its rail) or on the deck of a bridge, and never in the gap of the unbuilt one', () => {
    const onIsland = (p: { x: number; z: number }) => (Object.keys(ISLANDS) as ZoneId[]).some((k) => dist(p, ISLANDS[k]) <= ISLANDS[k].r - RAIL);
    const onDeck = (p: { x: number; z: number }) => BRIDGES.some(([a, b]) => {
      const A = ZONES[a], B = ZONES[b], len = dist(A, B), t = ((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / (len * len);
      if (t < 0 || t > 1) return false;
      const off = Math.hypot(p.x - (A.x + (B.x - A.x) * t), p.z - (A.z + (B.z - A.z) * t));
      return off <= BRIDGE_W / 2 - 0.4;
    });
    const inGap = (p: { x: number; z: number }) => {
      const A = ZONES[CLOUD_GAP.bridge[0]], B = ZONES[CLOUD_GAP.bridge[1]], len = dist(A, B), at = ((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / len;
      return Math.hypot(p.x - (A.x + ((B.x - A.x) * at) / len), p.z - (A.z + ((B.z - A.z) * at) / len)) < CLOUD_GAP.half && at > CLOUD_GAP.from - 3 && at < CLOUD_GAP.from + CLOUD_GAP.length + 3;
    };
    for (const s of spots) {
      expect(onIsland(s) || onDeck(s), `${s.lane} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBe(true);
      expect(inGap(s), `${s.lane} in the gap`).toBe(false);
    }
  });

  it('none in the reach of a talk, on a find, a secret, a mysterious star or the place of a task; none on the bridge to the mills', () => {
    for (const s of spots) {
      for (const f of FRIENDS) expect(dist(s, f), `${s.lane} ${f.id}`).toBeGreaterThan(6);
      for (const a of AVOID) expect(dist(s, a), `${s.lane} at ${a.x.toFixed(1)},${a.z.toFixed(1)}`).toBeGreaterThanOrEqual(a.r);
      expect(spots.every((p) => dist(p, ZONES.mills) > 40), 'the mills bridge').toBe(true);
    }
  });

  it('drawn only near: no star within the showing reach of the middle of the castle island, where the call count of the world is full', () => {
    for (const s of spots) expect(dist(s, ZONES.castle), s.lane).toBeGreaterThan(SHOW_R);
  });
});
