import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { centres, targetOf, toWorld } from '../../game/motion/course';
import { BANNER_FRAC, BANNER_GAP, labelTopFrac } from '../../game/motion/room';
import { COLLECT, DAILY_PLACES } from './collect';
import { lanternSpots } from './decor';
import { HOP_COURSE, HOP_REACH, HOP_ROW, STUMP_LABEL_TOP, STUMP_TOP, VIEW } from './hop';
import { EASEL, HALF, LANDMARKS, MYSTERY_SPOTS, SPAWN, STREAM_HALF, ZONES } from './layout';
import { leafyTrees, placeTrees } from './scenery';
import { height, pathDist, streamDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const c = HOP_COURSE;
const points = (() => {
  const out: { x: number; z: number; a: number; dd: number }[] = [];
  for (let a = -c.boundA - 1; a <= c.boundA + 1; a += 1) for (let dd = c.backD - 1; dd <= c.fwdD + 1; dd += 1) out.push({ ...toWorld(c, { a, d: dd }), a, dd });
  return out;
})();
const BUSY = [...Object.values(ZONES), ...Object.values(LANDMARKS), EASEL, SPAWN];

describe('the arena of the stream hop', () => {
  it('lies well inside the map, clear of the residents, the places, the stars and the finds', () => {
    const bad = points.flatMap((p) => [
      Math.hypot(p.x, p.z) > HALF - 8 && 'the edge',
      BUSY.some((b) => d(b, p) < 8) && 'a resident or a place',
      [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES].some((f) => d(f, p) < 4) && 'a star or a find',
      p.dd <= HOP_ROW - HOP_REACH + 1 && pathDist(p.x, p.z) < 2.5 && 'a path',
    ].filter(Boolean).map((w) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${w}`));
    expect(bad).toEqual([]);
  });

  it('has no tree or lantern where she walks or hops (the forest is not changed for it)', () => {
    const trees = [...placeTrees().trees, ...leafyTrees()];
    expect(trees.filter((t) => points.some((p) => d(t, p) < 1.2)).length).toBe(0);
    expect(lanternSpots().filter((l) => points.some((p) => d(l, p) < 1.5)).length).toBe(0);
  });

  it('the stumps stand in the water of a straight reach, and she hops from a bank a hop\'s length off', () => {
    for (const a of centres(c)) {
      const w = toWorld(c, { a, d: HOP_ROW });
      expect(streamDist(w.x, w.z)).toBeLessThan(STREAM_HALF * 0.5);
    }
    const edge = toWorld(c, { a: 0, d: HOP_ROW - HOP_REACH });
    expect(streamDist(edge.x, edge.z)).toBeGreaterThan(STREAM_HALF + 0.5);
    // the bank does not fall away so that the hop is far above or below her feet
    expect(Math.abs(height(edge.x, edge.z) - STUMP_TOP)).toBeLessThan(0.9);
    expect(c.hop && c.hop.h).toBeGreaterThan(0.4);
  });

  it('three stumps across the row, as far apart as a stump is wide and a little over; she starts by the middle gap-less edge', () => {
    const [l, m, r] = centres(c);
    expect([m - l, r - m]).toEqual([c.gap, c.gap]);
    expect(c.gap).toBeGreaterThan(c.open);
    expect(c.startD).toBeCloseTo(HOP_ROW - HOP_REACH);
    expect(targetOf(c, c.startA ?? 0)).toBe(-1);      // she starts between two stumps: doing nothing chooses none
    expect(c.springTo).toBeCloseTo(c.startD);
    expect(c.boundA).toBeGreaterThan(r + c.open / 2 - 0.5);
  });
});

describe('the view of the stream hop', () => {
  it('keeps the numbers under the cat\'s two-line banner', () => {
    const look = toWorld(c, VIEW.look), row = toWorld(c, { a: 0, d: HOP_ROW });
    const eye = { target: new THREE.Vector3(look.x, VIEW.lookH, look.z), yaw: VIEW.yaw, pitch: VIEW.pitch, dist: VIEW.dist };
    expect(labelTopFrac(eye, new THREE.Vector3(row.x, STUMP_TOP + STUMP_LABEL_TOP, row.z))).toBeGreaterThanOrEqual(BANNER_FRAC + BANNER_GAP);
  });
});
