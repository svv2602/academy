// @vitest-environment happy-dom
/**
 * Mertsal's clock face in its frame (./clock.ts showHandsInWorld, ./core.ts taskFrame) on a computer and on a phone held
 * sideways: the top of the face stands under the cat's bubble (its share of the screen from the top). On 2026-12-04 the
 * bubble lay over it: 94 px down on a computer, the top at 15 px of 720; 110 px down on a phone, the top at 73 px of 390
 * (tools/world-pass.mjs bubbleProblems). The tiles to tap in every size: ./frames.test.ts.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../scope';
import { generateHands, showHandsInWorld } from './clock';
import { taskFrame } from './core';

// happy-dom draws no canvas: the labels get a texture all the same, so the example is laid
vi.mock('../../core/canvas-text', async (orig) => ({ ...(await orig<object>()), numberTexture: () => new THREE.Texture(), exampleTexture: () => new THREE.Texture() }));

/** The share of the screen's height the bubble of a line takes from the top, and a margin: on a computer 94 of 720 px,
 *  on a phone held sideways two lines, 110 of 390 px (./clouds-frame.test.ts). */
const BUBBLE_UNDER = { computer: 0.16, phone: 0.31 };

function faceTop(w: number, h: number, level: number) {
  const cam = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600);
  const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as never;
  const show = showHandsInWorld(new THREE.Scene(), generateHands(level, createRng(`frame-${level}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
  const c = taskFrame(show, cam).cam;
  cam.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  cam.lookAt(c.target); cam.updateMatrixWorld();
  const seen = show.shown!();
  return { n: seen.length, top: Math.min(...seen.map((s) => 0.5 - s.pos.clone().setY(s.pos.y + s.r).project(cam).y * 0.5)) };
}

describe("Mertsal's clock face in its frame", () => {
  it.each([[1280, 720, 'computer'], [1280, 800, 'computer'], [832, 384, 'phone']] as const)('%ix%i: the top of the face under the bubble', (w, h, on) => {
    for (const level of [1, 3, 5]) {
      const f = faceTop(w, h, level);
      expect(f.n, 'the face and the example are shown').toBe(2);
      expect(f.top, `level ${level}`).toBeGreaterThan(BUBBLE_UNDER[on]);
    }
  });
});
