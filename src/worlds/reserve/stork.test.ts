import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { centres, toWorld } from '../../game/motion/course';
import { BANNER_FRAC, BANNER_GAP, labelTopFrac } from '../../game/motion/room';
import { HOMES, RADIUS } from './layout';
import { onPath, SEA } from './look/ground';
import { reserved } from './look/places';
import { forestTrees } from './scenery';
import { NEST_ROW, STORK_COURSE as c, VIEW } from './stork';
import { NEST_TOP, LABEL_TOP } from './stork';

const points = (() => {
  const out: { x: number; z: number }[] = [];
  for (let a = -c.boundA - 1; a <= c.boundA + 1; a += 1) for (let d = c.backD - 1; d <= c.fwdD + 1; d += 1) out.push(toWorld(c, { a, d }));
  return out;
})();

describe('the arena of the run after the stork', () => {
  it('lies in the reserve on open grass: off the paths, the sea and every reserved place', () => {
    const keep = reserved();
    const bad = points.flatMap((p) => [
      Math.hypot(p.x, p.z) > RADIUS - 2 && 'the edge',
      onPath(p.x, p.z, 1) && 'a path',
      Math.hypot(p.x - SEA.x, p.z - SEA.z) < SEA.r + 3 && 'the sea',
      keep.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 1.5) && 'a reserved place',
      forestTrees().some((t) => Math.hypot(p.x - t.x, p.z - t.z) < 2) && 'a tree',
    ].filter(Boolean).map((w) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${w}`));
    expect(bad).toEqual([]);
  });

  it('keeps the resident stork out of the frame: far off and to the side of the way she looks', () => {
    const l = HOMES.leleka, start = toWorld(c, { a: 0, d: c.startD });
    expect(Math.hypot(l.x - start.x, l.z - start.z)).toBeGreaterThan(20);
    const fwd = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, dl = Math.hypot(l.x - start.x, l.z - start.z);
    expect(((l.x - start.x) * fwd.x + (l.z - start.z) * fwd.z) / dl).toBeLessThan(0.3);      // more than 70 degrees off the way she looks
  });

  it('three nests across the row, as far apart as a pole needs, the row inside her bounds', () => {
    const [l, m, r] = centres(c);
    expect([m - l, r - m]).toEqual([c.gap, c.gap]);
    expect(c.fwdD).toBeGreaterThan(NEST_ROW);
    expect(c.boundA).toBeGreaterThan(r + c.open / 2);
  });
});

describe('the view of the run after the stork', () => {
  it('keeps the numbers under the cat\'s two-line banner', () => {
    const look = toWorld(c, VIEW.look), row = toWorld(c, { a: 0, d: NEST_ROW });
    const eye = { target: new THREE.Vector3(look.x, VIEW.lookH, look.z), yaw: VIEW.yaw, pitch: VIEW.pitch, dist: VIEW.dist };
    expect(labelTopFrac(eye, new THREE.Vector3(row.x, NEST_TOP + LABEL_TOP, row.z))).toBeGreaterThanOrEqual(BANNER_FRAC + BANNER_GAP);
  });
});
