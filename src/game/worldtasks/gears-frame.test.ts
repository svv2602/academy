// @vitest-environment happy-dom
/**
 * Mertsal's gears in their frame (./clock.ts showGearsInWorld, ./core.ts taskFrame) on a computer and on a phone held
 * sideways: the top of the row on the axle stands under the cat's bubble at every level. A short row (level 1, five
 * places) was framed close and high: the bubble of the hint lay over the top of three gears, at 70 px of 390 on a phone
 * (2026-12-11, the walkthrough of the sky once Mertsal's own tale came before his gears). As ./hands-frame.test.ts.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../scope';
import { generateGears, showGearsInWorld } from './clock';
import { taskFrame } from './core';

/** The share of the screen's height the bubble of a line takes from the top, and a margin (./hands-frame.test.ts). */
const BUBBLE_UNDER = { computer: 0.16, phone: 0.31 };

function rowTop(w: number, h: number, level: number) {
  const cam = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600);
  const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as never;
  const show = showGearsInWorld(new THREE.Scene(), generateGears(level, createRng(`frame-${level}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
  const c = taskFrame(show, cam).cam;
  cam.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  cam.lookAt(c.target); cam.updateMatrixWorld();
  const seen = show.shown!();
  return { n: seen.length, top: Math.min(...seen.map((s) => 0.5 - s.pos.clone().setY(s.pos.y + s.r).project(cam).y * 0.5)) };
}

describe("Mertsal's gears in their frame", () => {
  it.each([[1280, 720, 'computer'], [1280, 800, 'computer'], [832, 384, 'phone']] as const)('%ix%i: the top of the row under the bubble', (w, h, on) => {
    for (const level of [1, 2, 3, 4, 5]) {
      const f = rowTop(w, h, level);
      expect(f.n, 'the row is shown').toBeGreaterThan(0);
      expect(f.top, `level ${level} (${f.n} gears)`).toBeGreaterThan(BUBBLE_UNDER[on]);
    }
  });
});
