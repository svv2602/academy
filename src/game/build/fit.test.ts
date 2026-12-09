/**
 * The camera of the building fitted (./fit.ts): the whole plot - its ground and its columns three high - lies in the free
 * box of the screen, over the bar, left of the buttons, under the counters, in every quarter of the turn and every window.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fitPlot, frameOf, poseOf } from './fit';

const corners = (w: number, h: number) => {
  const out: THREE.Vector3[] = [];
  for (const y of [0, h]) for (const [x, z] of [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]]) out.push(new THREE.Vector3(x, y, z));
  return out;
};

describe('the plot whole over the bar', () => {
  it.each([[832, 384], [757, 298], [1280, 720]])('%ix%i: every quarter, the ground and three floors in the box, filling it', (w, h) => {
    const box = { left: 12, right: w - 70, top: 64, bottom: h - 72 };
    for (let q = 0; q < 4; q++) {
      const yaw = 0.4 + Math.PI + (q * Math.PI) / 2, pitch = 1.1;
      const fit = fitPlot({ fov: 30, w, h, yaw, pitch, points: corners(8, 2.4), box, center: new THREE.Vector3(0, 0.5, 0) });
      const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 500);
      poseOf(cam, fit.target, fit.dist, yaw, pitch);
      const f = frameOf(cam, corners(8, 2.4), w, h);
      expect(f.left).toBeGreaterThanOrEqual(box.left - 1); expect(f.right).toBeLessThanOrEqual(box.right + 1);
      expect(f.top).toBeGreaterThanOrEqual(box.top - 1); expect(f.bottom).toBeLessThanOrEqual(box.bottom + 1);
      // and it fills the box by one side (not a small plot far away)
      expect(Math.max((f.right - f.left) / (box.right - box.left), (f.bottom - f.top) / (box.bottom - box.top))).toBeGreaterThan(0.9);
    }
  });
});
