// @vitest-environment happy-dom
/**
 * The shell lock in its frame (./lock.ts, ./core.ts taskFrame) on a phone: the number over the gate stands under the
 * bubble of the line (BUBBLE_UNDER of the screen from its top), the shells on the floor are in the picture and big enough for a
 * finger (tools/world-pass.mjs MIN_TAP_PX) with the room the walkthrough's measure needs (./frames.test.ts TAP_ROOM).
 * The 2026-11-21 picture had the number cut off by the top of the screen; on 2026-12-04 the bubble of the second rung
 * (two lines, down to 110 px of 390 on a phone held sideways) lay over its top. On 2026-12-05 the shells were 48.02 px on
 * the S22's 832x384 here, which passed, and the walkthrough of the gate read them under 48: it measures two seconds into
 * the camera's glide, not the frame itself. The lock stands on the sea's own floor at Pantsyr's gate, as the sea builds it.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { LANDMARKS } from '../../worlds/sea/layout';
import { height } from '../../worlds/sea/terrain';
import { createWorldScope } from '../scope';
import { taskFrame } from './core';
import { generateLock, showLockInWorld } from './lock';

/** The share of the screen's height from its top (0 - the top edge, 1 - the bottom one). */
function framed(w: number, h: number, level: number) {
  const cam = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600);       // the game's camera (src/core/renderer.ts)
  const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as never;
  // where the sea opens it (src/worlds/sea/lock.ts createLock)
  const at = { x: LANDMARKS.gate.x, z: LANDMARKS.gate.z - 0.6, facing: 0 };
  const show = showLockInWorld(new THREE.Scene(), generateLock(level, createRng(`frame-${level}`)), at, hooks, { groundY: height, reach: 60, scope: createWorldScope(new THREE.Scene()) });
  const { cam: c } = taskFrame(show, cam);
  cam.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  cam.lookAt(c.target); cam.updateMatrixWorld();
  const down = (p: THREE.Vector3) => 0.5 - p.clone().project(cam).y * 0.5;
  const px = (p: THREE.Vector3) => { const q = p.clone().project(cam); return new THREE.Vector2(q.x * w / 2, q.y * h / 2); };
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const plate = show.sign.children[0] as THREE.Mesh<THREE.CircleGeometry>;
  const top = show.sign.position.clone().setY(show.sign.position.y + plate.geometry.parameters.radius);
  return {
    signTop: down(top),
    shells: show.shells.map((m) => down(m.position)),
    tap: show.targets().map((t) => 2 * px(t.pos).distanceTo(px(t.pos.clone().addScaledVector(right, t.r!)))),
  };
}

/** The share of the screen's height the bubble of a line may take from the top: two lines on a phone held sideways (110 of 390 px), and a margin. */
const BUBBLE_UNDER = 0.31;
/** px: the norm of a thing to tap and the room over it the walkthrough's measure needs (./frames.test.ts TAP_ROOM). */
const MIN_TAP_PX = 48, TAP_ROOM = 1.01;

describe('the shell lock in its frame on a phone', () => {
  it.each([[832, 384], [390, 844]])('%ix%i: the number over the gate under the bubble, the shells in the picture and big enough to tap', (w, h) => {
    for (const level of [3, 4, 5]) {
      const f = framed(w, h, level);
      expect(f.signTop).toBeGreaterThan(BUBBLE_UNDER);
      for (const y of f.shells) expect(y).toBeLessThan(0.9);
      for (const t of f.tap) expect(t, `level ${level}: ${f.tap.map((x) => x.toFixed(1)).join(', ')} px`).toBeGreaterThanOrEqual(MIN_TAP_PX * TAP_ROOM);
    }
  });
});
