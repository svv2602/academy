// @vitest-environment happy-dom
/**
 * Lazur's cloud bridge in its frame (./clouds.ts, ./core.ts taskFrame, looked at from the Sky Islands' CLOUDS_PITCH) on a
 * phone: the example over the clouds stands under the bubble of the line (BUBBLE_UNDER of the screen from its top), the
 * clouds are in the picture and big enough for a finger. On 2026-12-04 the bubble lay over the whole example on a phone
 * held sideways (tools/world-pass.mjs bubbleProblems).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../scope';
import { generateClouds, showCloudsInWorld } from './clouds';
import { taskFrame } from './core';

// happy-dom draws no canvas: the labels get a texture all the same, so the example is laid
vi.mock('../../core/canvas-text', async (orig) => ({ ...(await orig<object>()), numberTexture: () => new THREE.Texture(), exampleTexture: () => new THREE.Texture() }));

/** rad: how the Sky Islands look at the bridge - read from their source, which draws on a canvas as it loads (src/worlds/sky/index.ts). */
const CLOUDS_PITCH = Number(/export const CLOUDS_PITCH = ([\d.]+);/.exec(readFileSync(join(__dirname, '../../worlds/sky/index.ts'), 'utf8'))?.[1]);

/** The share of the screen's height the bubble of a line may take from the top: two lines on a phone held sideways (110 of 390 px), and a margin. */
const BUBBLE_UNDER = 0.31;

function framed(w: number, h: number, level: number) {
  const cam = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600);
  const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as never;
  const show = showCloudsInWorld(new THREE.Scene(), generateClouds('add', level, createRng(`frame-${level}`)), { x: 0, z: 0, y: 1.5, facing: 0, length: 12 }, hooks,
    { reach: 60, scope: createWorldScope(new THREE.Scene()), hero: { root: new THREE.Object3D(), heading: 0 } });
  const c = { ...taskFrame(show, cam).cam, pitch: CLOUDS_PITCH };   // as the Sky Islands look at it (src/worlds/sky/index.ts)
  cam.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  cam.lookAt(c.target); cam.updateMatrixWorld();
  const down = (p: THREE.Vector3) => 0.5 - p.clone().project(cam).y * 0.5;
  const px = (p: THREE.Vector3) => { const q = p.clone().project(cam); return new THREE.Vector2(q.x * w / 2, q.y * h / 2); };
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const seen = show.shown!();
  return {
    exampleTop: Math.min(...seen.map((s) => down(s.pos.clone().setY(s.pos.y + s.r)))),
    seen: seen.length,
    clouds: show.targets().map((t) => down(t.pos)),
    tap: show.targets().map((t) => 2 * px(t.pos).distanceTo(px(t.pos.clone().addScaledVector(right, t.r!)))),
  };
}

describe('the cloud bridge in its frame on a phone', () => {
  it('reads the pitch of the Sky Islands', () => expect(CLOUDS_PITCH).toBeGreaterThan(0.1));

  it.each([[832, 384], [390, 844]])('%ix%i: the example under the bubble, the clouds in the picture and big enough to tap', (w, h) => {
    for (const level of [1, 3, 5]) {
      const f = framed(w, h, level);
      expect(f.seen, 'the example is laid').toBe(1);
      expect(f.exampleTop, `level ${level}`).toBeGreaterThan(BUBBLE_UNDER);
      for (const y of f.clouds) expect(y).toBeLessThan(0.9);
      for (const t of f.tap) expect(t).toBeGreaterThanOrEqual(48);
    }
  });
});
