/** The residents of «Заповідник» as models (./residents.ts): a model for every one, and the cub's place by the berg. */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOMES, LANDS, RINK, RINK_FAR, RINK_HALF, landOf } from './layout';
import { CUB, MODEL_HEIGHT, WHITE_DIM } from './residents';
import { FLOE, HOLES } from './secrets';
import { STONES } from './creatures';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the residents of the reserve as models', () => {
  it('gives every resident of a chain its model, each file among the sources', () => {
    for (const id of Object.keys(HOMES)) expect(MODEL_HEIGHT[id], id).toBeGreaterThan(0);
    for (const id of Object.keys(MODEL_HEIGHT)) expect(existsSync(`models-src/reserve/${id}.glb`), id).toBe(true);
  });

  it('stands the cub in the polar land by the berg, off the rink, the floe, Kovzanchyk and the way into the land', () => {
    expect(landOf(CUB.x, CUB.z)).toBe('polar');
    expect(d(CUB, { x: LANDS.polar.x - 7, z: LANDS.polar.z - 5 })).toBeGreaterThan(2.6 + CUB.r + 0.8);   // the berg's block
    expect(Math.abs(CUB.x - RINK.x) > RINK_HALF + 1 || Math.abs(CUB.z - RINK.z) > RINK_HALF + 1).toBe(true);
    expect(d(CUB, RINK_FAR)).toBeGreaterThan(5);
    expect(d(CUB, FLOE)).toBeGreaterThan(8);
    for (const h of HOLES) expect(d(CUB, h)).toBeGreaterThan(8);
    expect(d(CUB, HOMES.kovzanchyk)).toBeGreaterThan(6);
    for (const s of STONES) expect(d(CUB, s)).toBeGreaterThan(10);
    // the ways she walks in from the desert (east) and out to the yard (north-east) pass the land's middle, not its west
    expect(CUB.x).toBeLessThan(LANDS.polar.x - 2);
  });

  it('dims the white ones under the bloom: the stork and the cub, at a share that kept the halo off in the pictures', () => {
    expect(Object.keys(WHITE_DIM).sort()).toEqual(['leleka', 'vedmezha']);
    for (const [id, k] of Object.entries(WHITE_DIM)) {
      expect(MODEL_HEIGHT[id]).toBeGreaterThan(0);
      expect(k).toBeGreaterThan(0.6);
      expect(k).toBeLessThanOrEqual(0.75);
    }
  });
});
