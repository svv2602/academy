/**
 * The little lives of the forest that belong to no task (the liveliness of worlds 2-5, 2026-12-06: the first world is the
 * child's favourite, «детализирован и интересен при движениях»): robins on the crowns round the glades, flying from crown to
 * crown, and squirrels running between the feet of the trees, sitting up, whisking their tails. A tap on one starts its own
 * reaction (a robin flutters up, a squirrel freezes and flicks its tail) with sparkles and a sound; nothing is recorded,
 * nothing given - the save is never seen, as the first world's creatures (src/game/meadow/creatures.ts).
 *
 * The robins live by the first world's rules: a small herd of the shared module (`createHerd`, two birds and its crowns) a
 * glade, so a bird never crosses the whole forest. The squirrels are stepped here, plain data too (the unit test runs it
 * without a screen). Each kind is one InstancedMesh of a shape of our own (vertex colours), no shadow: a robin's wings flap
 * and a squirrel's tail whisks in the vertex shader by a value of each copy - two draw calls in all.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { propMaterial, uTime } from '../../core/materials';
import { mulberry32 } from '../../core/util';
import type { Game } from '../../game/context';
import { createHerd, type Creature, type Herd } from '../../game/meadow/creatures';
import { inTask } from '../../game/worldtasks/blockers';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { HALF, ZONES, type ZoneId } from './layout';
import { colliders, height, pathDist } from './terrain';

/** The glades with robins, two to each; the squirrels' glades and how many each. */
export const ROBIN_GLADES: readonly ZoneId[] = ['center', 'stream', 'ash', 'owl'];
export const ROBINS_EACH = 2;
export const SQUIRREL_GLADES: readonly [ZoneId, number][] = [['grove', 3], ['center', 1], ['maze', 1]];
/** m from a glade's middle the trees' feet are taken in; the crowns, a ring wider (a glade's edge is often thin). */
export const GLADE_R = [7, 16] as const, CROWN_R = [6, 26] as const;
/** How much larger than life the robin (≈0.5 m, as the first world's bird) and the squirrel (≈0.45 m with its tail) are
 * drawn: up a crown 6 m high, a life-size robin is a speck. */
export const ROBIN_SIZE = 3.5, SQUIRREL_SIZE = 2.2;

type Tree = { x: number; z: number; s: number };

/** The perches round a glade: the tops of its leafy trees (`trees`: the forest's, ./scenery.ts placeTrees), up to `n`. */
export function crownsOf(zone: ZoneId, trees: readonly Tree[], n = 4): THREE.Vector3[] {
  const g = ZONES[zone];
  return trees
    .map((t) => ({ t, d: Math.hypot(t.x - g.x, t.z - g.z) }))
    .filter(({ d }) => d > CROWN_R[0] && d < CROWN_R[1])
    .sort((a, b) => a.d - b.d).slice(0, n)
    // the crown of the leafy tree (7 m at s = 1) is round; the bird sits on it a little under its top
    .map(({ t }) => new THREE.Vector3(t.x, height(t.x, t.z) + 7 * t.s - 0.5, t.z));
}

// ---- the squirrels: plain data, stepped in time ----
export type SquirrelState = 'sit' | 'run' | 'freeze';
export interface Squirrel {
  state: SquirrelState; t: number; dur: number; taps: number;
  readonly pos: THREE.Vector3; heading: number;
  /** The tree feet it runs between (round its glade) and which it is at. */
  readonly spots: readonly THREE.Vector3[]; spot: number;
  readonly from: THREE.Vector3; readonly to: THREE.Vector3;
}
/** m/s a squirrel runs; m it bounds up at each leap, leaps a second. */
export const RUN = 2.6, LEAP = 0.12, LEAPS = 3.2;

/** The feet of the trees round a glade a squirrel runs between: a step off the trunk, on open ground, off the paths. */
export function treeFeet(zone: ZoneId, trees: readonly Tree[], n = 5): THREE.Vector3[] {
  const g = ZONES[zone];
  return trees
    .map((t) => ({ t, d: Math.hypot(t.x - g.x, t.z - g.z) }))
    .filter(({ d }) => d > 4 && d < GLADE_R[1])
    .sort((a, b) => a.d - b.d)
    .map(({ t }) => {
      // the side of the trunk towards the glade, out of the trunk's collider
      const a = Math.atan2(g.x - t.x, g.z - t.z), r = 0.45 * t.s + 0.5, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r;
      return new THREE.Vector3(x, height(x, z), z);
    })
    .filter((p) => pathDist(p.x, p.z) > 1.4 && Math.hypot(p.x, p.z) < HALF - 3 && colliders.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.r * 0.9))
    .slice(0, n);
}

export function createSquirrels(spotsOf: readonly THREE.Vector3[][], seed = 31) {
  const rnd = mulberry32(seed);
  const all: Squirrel[] = spotsOf.filter((s) => s.length > 1).map((spots, i) => {
    const spot = i % spots.length;
    return { state: 'sit', t: 0, dur: 1 + rnd() * 3, taps: 0, pos: spots[spot].clone(), heading: rnd() * 6.28, spots, spot, from: new THREE.Vector3(), to: new THREE.Vector3() };
  });
  const runTo = (s: Squirrel) => {
    let k = Math.floor(rnd() * s.spots.length);
    if (k === s.spot) k = (k + 1) % s.spots.length;
    s.spot = k; s.state = 'run'; s.t = 0;
    s.from.copy(s.pos); s.to.copy(s.spots[k]);
    s.dur = Math.max(0.6, s.from.distanceTo(s.to) / RUN);
    s.heading = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z);
  };
  return {
    all,
    update(dt: number) {
      for (const s of all) {
        s.t += dt;
        if (s.state === 'run') {
          const k = Math.min(1, s.t / s.dur);
          s.pos.lerpVectors(s.from, s.to, k);
          s.pos.y = height(s.pos.x, s.pos.z) + Math.abs(Math.sin(s.t * Math.PI * LEAPS)) * LEAP;
        }
        if (s.t < s.dur) continue;
        if (s.state === 'run') { s.state = 'sit'; s.t = 0; s.dur = 2 + rnd() * 4; s.pos.copy(s.to); }
        else if (s.state === 'freeze') { s.state = 'sit'; s.t = 0; s.dur = 1 + rnd() * 2; }
        else runTo(s);
      }
    },
    /** The squirrel a tap at `dist` hits (within `reach`): it freezes and whisks its tail; null - none. */
    tap(dist: (s: Squirrel) => number, reach: number): Squirrel | null {
      let best: Squirrel | null = null, bd = reach;
      for (const s of all) { const d = dist(s); if (d < bd) { bd = d; best = s; } }
      if (!best) return null;
      if (best.state === 'run') best.pos.copy(best.pos).setY(height(best.pos.x, best.pos.z));
      best.state = 'freeze'; best.t = 0; best.dur = 1.4; best.taps++;
      return best;
    },
  };
}

// ---- the shapes ----
type Part = THREE.BufferGeometry;
/** A part of one colour; `w` - its weight in the shader's move (the wings' flap, the tail's whisk). */
const part = (g: THREE.BufferGeometry, colour: string, w = 0): Part => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  p.setAttribute('move', new THREE.BufferAttribute(new Float32Array(n).fill(w), 1));
  return p;
};
const ball = (r: number, [x, y, z]: readonly number[], c: string, [sx, sy, sz]: readonly number[] = [1, 1, 1], w = 0) =>
  part(new THREE.SphereGeometry(r, 7, 4).scale(sx, sy, sz).translate(x, y, z), c, w);

/** A robin, life size (≈0.14 m), +z forward, its feet at 0: brown back, an orange breast; the wings (`move` 1) at its sides. */
export function robinGeometry(): THREE.BufferGeometry {
  const back = '#8a6a4a', breast = '#ef8a3c', ink = '#2b2233';
  return mergeGeometries([
    ball(0.045, [0, 0.06, 0], back, [0.9, 0.9, 1.25]), ball(0.035, [0, 0.055, 0.02], breast, [0.95, 0.95, 0.9]),
    ball(0.03, [0, 0.105, 0.035], back), ball(0.022, [0, 0.098, 0.05], breast, [1, 0.8, 0.6]),
    part(new THREE.ConeGeometry(0.008, 0.02, 5).rotateX(Math.PI / 2).translate(0, 0.102, 0.068), '#3b2a1e'),
    ...[-1, 1].map((s) => ball(0.006, [s * 0.017, 0.112, 0.055], ink)),
    part(new THREE.BoxGeometry(0.03, 0.006, 0.05).translate(0, 0.065, -0.065).rotateX(0.35), back),
    ...[-1, 1].map((s) => part(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4).translate(s * 0.012, 0.015, 0), '#6b4a2e')),
    // the wings: flat ovals at its sides, hinged at x = ±0.035 (folded on the perch, flapping in flight)
    ...[-1, 1].map((s) => part(new THREE.SphereGeometry(1, 6, 3).scale(0.045, 0.006, 0.03).translate(s * 0.075, 0.07, -0.005), back, 1)),
  ], false)!;
}

/** A red squirrel, life size (≈0.3 m with its tail), +z forward, its feet at 0: the tail (`move` 1) curls up over its back. */
export function squirrelGeometry(): THREE.BufferGeometry {
  const fur = '#c9642c', light = '#f2d2a8', ink = '#2b2233';
  return mergeGeometries([
    ball(0.055, [0, 0.07, 0], fur, [0.85, 1.05, 1.2]), ball(0.035, [0, 0.065, 0.035], light, [0.9, 1, 0.6]),
    ball(0.038, [0, 0.135, 0.045], fur, [1, 0.95, 1.05]), ball(0.016, [0, 0.128, 0.08], light),
    ball(0.006, [0, 0.135, 0.095], ink),
    ...[-1, 1].flatMap((s) => [ball(0.006, [s * 0.02, 0.15, 0.072], ink), part(new THREE.ConeGeometry(0.011, 0.03, 5).translate(s * 0.022, 0.18, 0.035), fur)]),
    ...[-1, 1].flatMap((s) => [ball(0.02, [s * 0.035, 0.03, -0.02], fur, [0.8, 0.8, 1.4]), ball(0.012, [s * 0.022, 0.035, 0.06], fur)]),
    // the tail: three rounds rising from the back and curling forward over it
    ball(0.035, [0, 0.07, -0.08], fur, [0.8, 1, 1], 0.4), ball(0.042, [0, 0.14, -0.1], fur, [0.8, 1.2, 0.9], 0.8), ball(0.035, [0, 0.21, -0.07], fur, [0.8, 1, 1], 1),
  ], false)!;
}

/**
 * The lit vertex-coloured material of the robins and the squirrels: the vertices with `move` swing by the copy's `aMove`
 * (0 - still): a robin's wings flap about x = ±0.035 (its `aMove` 1 in flight, 0 on the perch); a squirrel's tail whisks
 * side to side (its `aMove` 1 when it sits, 2 frozen by a tap).
 */
function movingMaterial(kind: 'wings' | 'tail'): THREE.MeshStandardMaterial {
  const mat = propMaterial(0, { roughness: 0.9 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\nattribute float move;\nattribute float aMove;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
      ${kind === 'wings' ? `
      float a = (sin(uTime * 22.0 + ph) * 0.8 + 0.2) * move * aMove;
      float w = abs(position.x) - 0.035;
      transformed.x = mix(position.x, sign(position.x) * (0.035 + w * cos(a)), move * aMove);
      transformed.y = position.y + w * sin(a) * move * aMove;` : `
      float a = sin(uTime * (aMove > 1.5 ? 16.0 : 3.0) + ph) * 0.06 * move * min(aMove, 1.0);
      transformed.x += a * (1.0 + position.y * 4.0);`}`);
  };
  mat.customProgramCacheKey = () => `forest-critter-${kind}`;
  return mat;
}

export interface Critters {
  readonly herds: Herd[];
  readonly squirrels: Squirrel[];
  /** Every frame; `task` - the task open in the world: a robin or a squirrel on its place is put far under the ground
   * (not drawn there; a copy of no size would still stand on the place for the walkthrough's check). */
  update(dt: number, task?: WorldTaskShow | null): void;
  /** A tap no task took: true when it hit a robin or a squirrel (its reaction started). */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
}

/** The robins and the squirrels in the scene (`trees`: the forest's, ./scenery.ts placeTrees). */
export function buildCritters(g: Game, trees: readonly Tree[]): Critters {
  const { scene, sparks } = g;
  const noPond = { x: 0, z: 0, r: 1, water: 0 };
  const herds = ROBIN_GLADES.map((z, i) => createHerd({ ground: height, flowers: [], perches: crownsOf(z, trees), pond: noPond }, { fairy: 0, bird: ROBINS_EACH, fish: 0 }, 101 + i))
    .filter((h) => h.all.length);
  const robins = herds.flatMap((h) => h.all);
  const sq = createSquirrels(SQUIRREL_GLADES.flatMap(([z, n]) => Array.from({ length: n }, (_, i) => treeFeet(z, trees).slice(i % 2, (i % 2) + 4))));

  const mesh = (geo: THREE.BufferGeometry, kind: 'wings' | 'tail', n: number, name: string) => {
    const m = new THREE.InstancedMesh(geo, movingMaterial(kind), Math.max(1, n));
    m.count = n; m.frustumCulled = false; m.name = name;
    m.geometry.setAttribute('aMove', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n)), 1));
    scene.add(m);
    return m;
  };
  const robinMesh = mesh(robinGeometry(), 'wings', robins.length, 'forest-robins');
  const squirrelMesh = mesh(squirrelGeometry(), 'tail', sq.all.length, 'forest-squirrels');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), body = new THREE.Vector3();
  const away = new THREE.Vector3(), robinScale = new THREE.Vector3().setScalar(ROBIN_SIZE), squirrelScale = new THREE.Vector3().setScalar(SQUIRREL_SIZE);
  const robinMid = 0.07 * ROBIN_SIZE, squirrelMid = 0.09 * SQUIRREL_SIZE;

  return {
    herds, squirrels: sq.all,
    update(dt, task = null) {
      for (const h of herds) h.update(dt);
      sq.update(dt);
      const rm = robinMesh.geometry.getAttribute('aMove') as THREE.InstancedBufferAttribute;
      robins.forEach((c: Creature, i) => {
        e.set(c.pitch, c.heading, c.roll, 'YXZ'); q.setFromEuler(e);
        robinMesh.setMatrixAt(i, m4.compose(task && inTask(task, c.pos) ? away.copy(c.pos).setY(c.pos.y - 100) : c.pos, q, robinScale));
        rm.setX(i, c.state === 'perch' ? 0 : 1);
      });
      const sm = squirrelMesh.geometry.getAttribute('aMove') as THREE.InstancedBufferAttribute;
      sq.all.forEach((s, i) => {
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, s.heading);
        squirrelMesh.setMatrixAt(i, m4.compose(task && inTask(task, s.pos) ? away.copy(s.pos).setY(s.pos.y - 100) : s.pos, q, squirrelScale));
        sm.setX(i, s.state === 'run' ? 0 : s.state === 'freeze' ? 2 : 1);
      });
      robinMesh.instanceMatrix.needsUpdate = true; squirrelMesh.instanceMatrix.needsUpdate = true;
      rm.needsUpdate = true; sm.needsUpdate = true;
    },
    // only while she is free to walk: during a conversation or a scene a tap is not theirs
    tap(screenDist) {
      if (g.busy || !g.started()) return false;
      const reach = g.touch ? 70 : 46;
      for (const h of herds) {
        const c = h.tap((c) => screenDist(body.copy(c.pos).setY(c.pos.y + robinMid)), reach);
        if (c) { sparks.burst(c.pos, '#ffffff', 20, 2.5); sfx('jump'); return true; }
      }
      const s = sq.tap((s) => screenDist(body.copy(s.pos).setY(s.pos.y + squirrelMid)), reach);
      if (!s) return false;
      sparks.burst(body.copy(s.pos).setY(s.pos.y + squirrelMid), '#ffd9a8', 16, 2);
      sfx('pop');
      return true;
    },
  };
}
