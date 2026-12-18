import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BANNER_FRAC, BANNER_GAP, labelTopFrac } from '../../game/motion/room';
import { centres, targetOf, toWorld } from '../../game/motion/course';
import { COLLECT, DAILY_PLACES } from './collect';
import { CASTLE, CORAL_NEST, EASEL, GROTTO, HALF, LANDMARKS, LIFT_ROCK, LOOKOUT, MYSTERY_SPOTS, SHIP, SPAWN, SQUARE_ARCH, TREE_ARCH, ZONES } from './layout';
import { RINGS_COURSE, RINGS_HEIGHT, RINGS_ROW, RING_TOP, VIEW, inRings } from './rings';
import { kelpGroves, placeLife } from './scenery';
import { height } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const c = RINGS_COURSE;
/** The points of the arena: across the whole width, from behind the start to past the row. */
const points = (() => {
  const out: { x: number; z: number; a: number; dd: number }[] = [];
  for (let a = -c.boundA - 1; a <= c.boundA + 1; a += 1) for (let dd = c.backD - 1; dd <= c.fwdD + 2; dd += 1) out.push({ ...toWorld(c, { a, d: dd }), a, dd });
  return out;
})();
/** The residents in their zones and the things of the sea with a place of their own. */
const BUSY = [...Object.values(ZONES), ...Object.values(LANDMARKS), CORAL_NEST, LIFT_ROCK, LOOKOUT, GROTTO, SQUARE_ARCH, TREE_ARCH, EASEL, SPAWN];

describe('the arena of the bubble rings', () => {
  it('lies in the open sea, well inside its edge', () => {
    expect(points.filter((p) => Math.hypot(p.x, p.z) > HALF - 8).map((p) => `${p.x}, ${p.z}`)).toEqual([]);
  });

  it('is clear of the residents, the things of the sea, the stars, the finds, the ship and the castle', () => {
    const bad = points.flatMap((p) => [
      BUSY.some((b) => d(b, p) < 6) && 'a resident or a thing of the sea',
      [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES].some((f) => d(f, p) < 4) && 'a star or a find',
      d(SHIP, p) < SHIP.len / 2 + 6 && 'the ship',
      d(CASTLE, p) < CASTLE.ring + 4 && 'the castle',
      kelpGroves().some((k) => d(k, p) < k.r + 1) && 'a kelp grove',
    ].filter(Boolean).map((w) => `${p.x}, ${p.z}: ${w}`));
    expect(bad).toEqual([]);
  });

  it('keeps the corals, kelp and rocks off the floor it swims over, and the floor is level enough', () => {
    const life = placeLife();
    const put = Object.values(life).flat();
    expect(put.filter((p) => inRings(p.x, p.z)).map((p) => `${p.x}, ${p.z}`)).toEqual([]);
    const hs = points.map((p) => height(p.x, p.z));
    expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(1.2);
  });

  it('three rings across the row, as far apart as a ring is wide and a little over; the way is long enough to be carried along', () => {
    const [l, m, r] = centres(c);
    expect([m - l, r - m]).toEqual([c.gap, c.gap]);
    expect(c.gap).toBeGreaterThan(c.open);
    expect(RINGS_ROW - (c.waitD ?? 0) - c.startD).toBeGreaterThanOrEqual(5);   // a few metres of current before the row
    expect(targetOf(c, c.startA ?? 0)).toBe(-1);                              // she starts between two rings: doing nothing chooses none
    expect(c.boundA).toBeGreaterThan(r + c.open / 2 - 0.5);
  });
});

describe('the view of the bubble rings', () => {
  it('keeps the numbers under the cat\'s two-line banner', () => {
    const look = toWorld(RINGS_COURSE, VIEW.look), row = toWorld(RINGS_COURSE, { a: 0, d: RINGS_ROW });
    const eye = { target: new THREE.Vector3(look.x, VIEW.lookH, look.z), yaw: VIEW.yaw, pitch: VIEW.pitch, dist: VIEW.dist };
    // the floor is taken as flat: the camera's target and the rings rise together with it
    expect(labelTopFrac(eye, new THREE.Vector3(row.x, RINGS_HEIGHT + RING_TOP, row.z))).toBeGreaterThanOrEqual(BANNER_FRAC + BANNER_GAP);
  });
});
