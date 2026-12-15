import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BANNER_FRAC, BANNER_GAP, labelTopFrac } from '../../game/motion/room';
import { centres, targetOf, toWorld } from '../../game/motion/course';
import { COLLECT, DAILY_PLACES } from './collect';
import { BRIDGE, CAKE, CAROUSEL, CAVE, EASEL, FOUNTAIN, GUM_MACHINE, HALF, HOUSE, LANDMARKS, MILL, MYSTERY_SPOTS, SCALES_AT, SHRINE, SPAWN, TREE_ARCH, ZONES } from './layout';
import { groundFree, keepPlaces } from './life';
import { ARCH_TOP, SLIDE_COURSE, SLIDE_ROW, SLIDE_TOP, VIEW, inSlide, slideHeight } from './slide';
import { placeSweets } from './scenery';
import { height, pathDist, riverDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const c = SLIDE_COURSE;
const points = (() => {
  const out: { x: number; z: number; a: number; dd: number }[] = [];
  for (let a = -c.boundA - 1; a <= c.boundA + 1; a += 1) for (let dd = c.backD - 1; dd <= c.fwdD + 2; dd += 1) out.push({ ...toWorld(c, { a, d: dd }), a, dd });
  return out;
})();
const BUSY = [...Object.values(ZONES), ...Object.values(LANDMARKS), CAROUSEL, CAKE, CAVE as { x: number; z: number }, EASEL, FOUNTAIN, GUM_MACHINE, HOUSE, MILL, SCALES_AT, SPAWN, SHRINE, TREE_ARCH, BRIDGE];

describe('the arena of the glaze slide', () => {
  it('lies in the meadow, well inside the edge, clear of the residents, places, stars, finds, ways and the river', () => {
    const bad = points.flatMap((p) => [
      Math.hypot(p.x, p.z) > HALF - 8 && 'the edge',
      BUSY.some((b) => d(b, p) < 8) && 'a resident or a place',
      [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES].some((f) => d(f, p) < 4.5) && 'a star or a find',
      pathDist(p.x, p.z) < 6 && 'a way',
      riverDist(p.x, p.z) < 6 && 'the river',
    ].filter(Boolean).map((w) => `${p.x}, ${p.z}: ${w}`));
    expect(bad).toEqual([]);
  });

  it('keeps the sweets and the flowers off it, and the floor is level enough for a slope over it', () => {
    const put = Object.values(placeSweets()).flat();
    expect(put.filter((p) => inSlide(p.x, p.z)).map((p) => `${p.x}, ${p.z}`)).toEqual([]);
    expect(points.filter((p) => groundFree(p.x, p.z) && inSlide(p.x, p.z, -1)).length).toBe(0);
    expect(keepPlaces().filter((k) => points.some((p) => d(k, p) < k.r)).map((k) => `${k.x}, ${k.z}`)).toEqual([]);
    const hs = points.map((p) => height(p.x, p.z));
    expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(1.0);
  });

  it('three arches across the row, as far apart as an arch is wide and a little over; the way is long enough to be carried along', () => {
    const [l, m, r] = centres(c);
    expect([m - l, r - m]).toEqual([c.gap, c.gap]);
    expect(c.gap).toBeGreaterThan(c.open);
    expect(SLIDE_ROW - (c.waitD ?? 0) - c.startD).toBeGreaterThanOrEqual(5);
    // she starts between two arches: doing nothing chooses none (the flow brings her to the waiting line where she is)
    expect(targetOf(c, c.startA ?? 0)).toBe(-1);
    expect(c.startD).toBeLessThan(SLIDE_ROW - (c.waitD ?? 0) - 4);
    expect(c.boundA).toBeGreaterThan(r + c.open / 2 - 0.5);
  });

  it('the slope falls evenly from its top to the floor', () => {
    expect(slideHeight(c.backD)).toBeCloseTo(SLIDE_TOP);
    expect(slideHeight(c.fwdD)).toBeCloseTo(0);
    expect(slideHeight(0)).toBeGreaterThan(slideHeight(SLIDE_ROW));
    expect(slideHeight(SLIDE_ROW)).toBeGreaterThan(0);
  });
});

describe('the view of the glaze slide', () => {
  it('keeps the numbers under the cat\'s two-line banner', () => {
    const look = toWorld(c, VIEW.look), row = toWorld(c, { a: 0, d: SLIDE_ROW });
    const eye = { target: new THREE.Vector3(look.x, VIEW.lookH, look.z), yaw: VIEW.yaw, pitch: VIEW.pitch, dist: VIEW.dist };
    const top = new THREE.Vector3(row.x, slideHeight(SLIDE_ROW) + ARCH_TOP, row.z);
    // the floor is taken as flat: the camera's target and the arch rise together with it
    expect(labelTopFrac(eye, top)).toBeGreaterThanOrEqual(BANNER_FRAC + BANNER_GAP);
  });
});
