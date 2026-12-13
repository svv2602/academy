import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOTH_STEP, MAX_STEPS, createCloth } from './cloth';
import { CLOTH_GRID, FLAG_H, FLAG_W } from './ledge-play';

const flag = () => createCloth(FLAG_W, FLAG_H, CLOTH_GRID[0], CLOTH_GRID[1], new THREE.MeshBasicMaterial());
/** Plays the cloth `s` s of frames of 1/60 s. */
const play = (c: ReturnType<typeof flag>, s: number) => { let t = 0; for (let k = 0; k < s * 60; k++) { t += 1 / 60; c.step(1 / 60, t); } };

describe('the cloth of the flag', () => {
  it('is one small mesh: a grid under a hundred points', () => {
    const c = flag();
    expect(c.points.length / 3).toBe(CLOTH_GRID[0] * CLOTH_GRID[1]);
    expect(c.points.length / 3).toBeLessThan(100);
    expect(c.mesh.geometry.index?.count).toBe((CLOTH_GRID[0] - 1) * (CLOTH_GRID[1] - 1) * 6);
  });

  it('keeps its edge on the pole and its links near their length, and stays finite, in the wind for a while', () => {
    const c = flag();
    const pole = c.pinned.map((k) => [...c.points.slice(k * 3, k * 3 + 3)]);
    play(c, 8);
    expect(c.points.every(Number.isFinite)).toBe(true);
    expect(c.pinned.map((k) => [...c.points.slice(k * 3, k * 3 + 3)])).toEqual(pole);
    const p = c.points;
    for (const { a, b, len } of c.links) {
      const d = Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
      expect(Math.abs(d - len) / len).toBeLessThan(0.15);
    }
  });

  it('flies out from the pole in the wind and flutters across, not hanging straight down', () => {
    const c = flag();
    play(c, 4);
    const far = CLOTH_GRID[0] - 1, ny = CLOTH_GRID[1];
    // the free edge's points: far along the wind from the pole, not under it
    const tips = Array.from({ length: ny }, (_, j) => (j * CLOTH_GRID[0] + far) * 3);
    const along = tips.reduce((n, k) => n + c.points[k + 2], 0) / ny;
    expect(along).toBeGreaterThan(FLAG_W * 0.6);
    // it moves: two moments a little apart differ across the flag
    const x0 = tips.map((k) => c.points[k]);
    play(c, 0.3);
    expect(tips.some((k, i) => Math.abs(c.points[k] - x0[i]) > 0.01)).toBe(true);
  });

  it('takes fixed steps, at most MAX_STEPS a frame however long it was, and none for a frame shorter than one', () => {
    const c = flag();
    expect(c.step(CLOTH_STEP * 0.4, 0)).toBe(0);
    expect(c.step(CLOTH_STEP * 0.7, 0)).toBe(1);
    expect(c.step(5, 1)).toBe(MAX_STEPS);
    expect(c.step(0, 1)).toBe(0);
  });

  it('back at rest it hangs flat as laid out', () => {
    const c = flag();
    const laid = Float32Array.from(c.points);
    play(c, 2);
    c.rest();
    expect(Array.from(c.points)).toEqual(Array.from(laid));
  });
});
