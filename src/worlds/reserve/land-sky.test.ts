/** The sky by land of the reserve (./land-sky.ts): its own in each land, the clear day between, no jump, nothing lighter. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLEAR_DAY, LAND_LOOK, lookAt, type Look } from './land-sky';
import { LANDS, LAND_IDS } from './layout';

const lum = (c: string) => { const x = new THREE.Color(c); return 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b; };
const base: Look = CLEAR_DAY;
describe('the sky of the reserve by land', () => {
  it('each land has its own look in its middle; the yard has the clear day', () => {
    for (const id of LAND_IDS) {
      const l = LANDS[id], at = lookAt(base, l.x, l.z);
      expect(at.background, id).toBe(id === 'yard' ? base.background : LAND_LOOK[id as Exclude<typeof id, 'yard'>].background);
    }
  });
  it('no land\'s colour is lighter than the clear day\'s (the bloom)', () => {
    for (const [id, l] of Object.entries(LAND_LOOK)) for (const k of ['background', 'haze', 'sun', 'skyLight', 'groundLight'] as const) expect(lum(l[k]), `${id} ${k}`).toBeLessThanOrEqual(lum(base[k]) + 1e-6);
  });
  it('walking from the yard into each land the look changes a little at a time', () => {
    for (const id of LAND_IDS) {
      if (id === 'yard') continue;
      const l = LANDS[id];
      let prev = lookAt(base, 0, 0);
      for (let s = 0.01; s <= 1; s += 0.01) {
        const now = lookAt(base, l.x * s, l.z * s);
        expect(Math.abs(lum(now.background) - lum(prev.background)), `${id} at ${s}`).toBeLessThan(0.02);
        expect(Math.abs(now.sunPower - prev.sunPower), `${id} at ${s}`).toBeLessThan(0.1);
        prev = now;
      }
    }
  });
});
