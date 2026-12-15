import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { centres, targetOf, toWorld } from '../../game/motion/course';
import { BANNER_FRAC, BANNER_GAP, labelTopFrac } from '../../game/motion/room';
import { ISLANDS } from './layout';
import { ARCH_TOP, RIDE_COURSE, RIDE_ROW, RIDE_TOP, VIEW } from './ride';
import { onGround } from './terrain';

const c = RIDE_COURSE;
const points = (() => {
  const out: { x: number; z: number }[] = [];
  for (let a = -c.boundA - 2; a <= c.boundA + 2; a += 1) for (let dd = c.backD - 2; dd <= c.fwdD + 2; dd += 1) out.push(toWorld(c, { a, d: dd }));
  return out;
})();

describe('the place of the cloud ride', () => {
  it('lies in the open sky: no island, bridge or nook under it, well off every island\'s edge', () => {
    expect(points.filter((p) => onGround(p.x, p.z)).length).toBe(0);
    for (const i of Object.values(ISLANDS)) expect(Math.min(...points.map((p) => Math.hypot(p.x - i.x, p.z - i.z))) - i.r).toBeGreaterThan(12);
  });

  it('the frame of the game holds no island: every island is more than 75° off the way the camera looks', () => {
    const cam = toWorld(c, VIEW.look);
    const dir = { x: Math.sin(VIEW.yaw + Math.PI), z: Math.cos(VIEW.yaw + Math.PI) };
    for (const i of Object.values(ISLANDS)) {
      const dx = i.x - cam.x, dz = i.z - cam.z, cos = (dx * dir.x + dz * dir.z) / Math.hypot(dx, dz);
      expect(Math.acos(cos) * 180 / Math.PI - (Math.atan2(i.r + 6, Math.hypot(dx, dz)) * 180 / Math.PI)).toBeGreaterThan(75);
    }
  });

  it('three arches across the row, as far apart as an arch is wide and a little over; she starts between two of them', () => {
    const [l, m, r] = centres(c);
    expect([m - l, r - m]).toEqual([c.gap, c.gap]);
    expect(c.gap).toBeGreaterThan(c.open);
    expect(RIDE_ROW - (c.waitD ?? 0) - c.startD).toBeGreaterThanOrEqual(5);
    expect(targetOf(c, c.startA ?? 0)).toBe(-1);
    expect(c.boundA).toBeGreaterThan(r + c.open / 2 - 0.5);
  });
});

describe('the view of the cloud ride', () => {
  it('keeps the numbers under the cat\'s two-line banner', () => {
    const look = toWorld(c, VIEW.look), row = toWorld(c, { a: 0, d: RIDE_ROW });
    const eye = { target: new THREE.Vector3(look.x, VIEW.lookH, look.z), yaw: VIEW.yaw, pitch: VIEW.pitch, dist: VIEW.dist };
    expect(labelTopFrac(eye, new THREE.Vector3(row.x, RIDE_TOP + ARCH_TOP, row.z))).toBeGreaterThanOrEqual(BANNER_FRAC + BANNER_GAP);
  });
});
