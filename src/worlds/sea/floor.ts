/**
 * The open floor of the sea brought to life (the liveliness of worlds 2-5, 2026-12-06: the first world is the child's
 * favourite, «детализирован и интересен при движениях»): sea grass swaying in the current over the sand, small things
 * lying on it - shells, pebbles, little starfish - and glints of plankton drifting round her. Before, the open floor between
 * the zones was bare sand; shells lay in the garden only.
 *
 * The sea's frame has room in its triangles (650 thousand on q2, 361 at its heaviest point before) and little in its draw
 * calls (140, 104): each is one pack for the whole map (the first world's grass, src/game/meadow/meadow.ts, as `one`
 * InstancedMesh; the plankton its motes), no shadow - three draw calls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { propMaterial } from '../../core/materials';
import { mulberry32 } from '../../core/util';
import { grassTufts, motes, type MotesLook, type TuftLook } from '../../game/meadow/meadow';
import { inTask } from '../../game/worldtasks/blockers';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { DOLPHIN_KEEP, inDolphinWay } from './dolphin';
import { GROTTO, HALF, ZONES, nearTreeArch } from './layout';
import { colliders, height, pathDist } from './terrain';

/** Sea grass: how many tufts over the open floor, their look - taller blades, deep green to pale jade, swaying in the current. */
export const SEAGRASS = 4000;
export const SEA_TUFT: TuftLook = { base: '#2e6f55', tip: '#9fe0b4', height: [0.28, 0.3], width: 0.03, hue: [0.38, 0.06], sat: 0.35, light: [0.72, 0.2], sway: 4.5 };
/** The small things on the floor: how many clusters (a shell or two, pebbles, a little starfish each). */
export const FLOOR_BITS = 500;
/** The plankton: how many glints round her, and their look - pale aqua with a share of warm light. */
export const PLANKTON = 180;
// (no fireflies under the sea: the plankton stays as it is at night)
export const PLANKTON_LOOK: MotesLook = { color: '#d6f6ff', size: [0.06, 0.06], height: [0.3, 6], seed: 23, second: { color: '#fff1b8', share: 0.25 }, night: 0 };

/** Where nothing lies or grows on the open floor: the ways, the zones' middles, the grotto, what stands. */
export function bare(x: number, z: number): boolean {
  return pathDist(x, z) < 1.6 || Object.values(ZONES).some((p) => Math.hypot(p.x - x, p.z - z) < 3)
    || Math.hypot(GROTTO.x - x, GROTTO.z - z) < GROTTO.clear || nearTreeArch(x, z) || colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.2);
}

type Part = THREE.BufferGeometry;
const part = (g: THREE.BufferGeometry, colour: string): Part => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
};
/** A starfish lying flat: five arms round a middle, `r` m across its arms. */
const starfish = (r: number, x: number, z: number, colour: string) => mergeGeometries([0, 1, 2, 3, 4].map((i) =>
  part(new THREE.ConeGeometry(r * 0.22, r, 4).rotateZ(-Math.PI / 2).translate(r / 2, 0, 0).scale(1, 0.35, 1).rotateY((i / 5) * Math.PI * 2).translate(x, 0.02, z), colour)), false)!;

/** One cluster of the floor's small things, its foot at 0: a scallop, a spiral shell, three pebbles, a little starfish. */
export function floorBitsGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    // a scallop: a flat fan of five ribs, cream
    ...[0, 1, 2, 3, 4].map((i) => part(new THREE.ConeGeometry(0.03, 0.12, 3).rotateX(Math.PI / 2).scale(1, 0.25, 1).rotateY(-0.5 + i * 0.25).translate(0, 0.015, 0.03), '#f6e6d2')),
    // a spiral shell: a little cone on its side, pink
    part(new THREE.ConeGeometry(0.035, 0.1, 6).rotateZ(Math.PI / 2).translate(0.16, 0.03, -0.05), '#f4b8c8'),
    // pebbles, grey and sand
    ...[[-0.12, 0.08, 0.04, '#a9b3b8'], [-0.08, -0.1, 0.03, '#d8c9a8'], [0.05, -0.14, 0.035, '#9aa7ae']].map(([x, z, r, c]) =>
      part(new THREE.IcosahedronGeometry(r as number, 0).scale(1, 0.5, 0.9).translate(x as number, (r as number) * 0.3, z as number), c as string)),
    starfish(0.14, 0.1, 0.12, '#ff8a5c'),
  ], false)!;
}

/** Where the clusters lie, deterministic: over the open floor, off what is bare. */
export function placeFloorBits(seed = 37) {
  const rnd = mulberry32(seed), out: { x: number; z: number; s: number; rot: number }[] = [];
  for (let tries = 0; out.length < FLOOR_BITS && tries < FLOOR_BITS * 40; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 3), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (bare(x, z) || inDolphinWay(x, z, DOLPHIN_KEEP) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 1.5)) continue;   // nor on the dolphin's way (./dolphin.ts)
    out.push({ x, z, s: 1.4 + rnd() * 0.8, rot: rnd() * 6.28 });
  }
  return out;
}

/** The grass, the small things and the plankton in the scene; `update` every frame: where she is, the screen's scale of a point. */
/** The water stirred up after the storm of the autumn: more of the motes, sandy. */
/** The sea grass of the autumn, after the storm: yellow and brown. */
const AUTUMN_TUFT: TuftLook = { ...SEA_TUFT, base: '#7a5a22', tip: '#f0c860', hue: [0.11, 0.04], sat: 0.6 };
const SILT_LOOK: MotesLook = { ...PLANKTON_LOOK, color: '#d9c08a', size: [0.09, 0.09], height: [0.2, 4], second: { color: '#b8a27a', share: 0.4 } };

export function buildFloorLife(scene: THREE.Scene, silt = false, more: readonly THREE.InstancedMesh[] = []) {
  const grass = grassTufts(scene, SEAGRASS, { ground: height, radius: HALF - 3, skip: bare, seed: 9, look: silt ? AUTUMN_TUFT : SEA_TUFT, range: 'one', density: () => 0.8 });
  for (const m of grass) m.name = 'sea-grass';
  const puts = placeFloorBits();
  const bits = new THREE.InstancedMesh(floorBitsGeometry(), propMaterial(0, { roughness: 0.8 }), Math.max(1, puts.length));
  bits.name = 'floor-bits'; bits.count = puts.length; bits.receiveShadow = true;
  const put = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  puts.forEach((t, i) => bits.setMatrixAt(i, put.compose(p.set(t.x, height(t.x, t.z) - 0.01, t.z), qq.setFromAxisAngle(up, t.rot), s.setScalar(t.s))));
  bits.computeBoundingSphere();
  scene.add(bits);
  const plankton = motes(scene, silt ? PLANKTON * 2 : PLANKTON, 0, silt ? SILT_LOOK : PLANKTON_LOOK);
  // off the place of a task open in the world (tools/world-pass.mjs insideProblems: the sea grass stood on Khvylia's lock):
  // the copies there go under the floor while it is open, and come back after (a copy of no size would still stand there).
  // A copy is judged as the check judges it: the middle of its box, not its foot (a tuft leans off its foot), and at any
  // height (the floor under the place may lie a metre below its middle)
  const packs = [...grass, bits, ...more].map((m) => ({ m, rest: Float32Array.from(m.instanceMatrix.array as Float32Array) }));
  let was: WorldTaskShow | null = null;
  const m4 = new THREE.Matrix4(), q = new THREE.Vector3(), box = new THREE.Box3();
  const keepOff = (task: WorldTaskShow | null) => {
    if (task === was) return;
    was = task;
    for (const { m, rest } of packs) {
      (m.instanceMatrix.array as Float32Array).set(rest);
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (task) for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, m4);
        box.copy(m.geometry.boundingBox!).applyMatrix4(m4).getCenter(q).setY(task.center.y);
        if (inTask(task, q)) { m4.elements[13] -= 100; m.setMatrixAt(i, m4); }
      }
      m.instanceMatrix.needsUpdate = true;
    }
  };
  return {
    grass, bits, keepOff,
    update(at: THREE.Vector3, renderer: { domElement: { height: number } }, camera: THREE.PerspectiveCamera) {
      plankton.uCenter.value.copy(at);
      plankton.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
  };
}
