/**
 * The big slow ones of the sea (the liveliness of worlds 2-5, 2026-12-06): two sea turtles and a manta ray swimming wide
 * slow rounds high over the floor, as the first world's birds fly over its trees - seen from far, rowing with their
 * flippers, the ray's wings beating slowly. They belong to no task. Since she can swim up (src/game/swim.ts) they swim low
 * enough to meet her up there, and a tap makes one roll over with joy, with sparkles and a sound. Shapes of our
 * own (vertex colours), each kind one InstancedMesh, its flippers moved in the vertex shader; no shadow - two draw calls.
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { propMaterial, uTime } from '../../core/materials';
import { ZONES, type ZoneId } from './layout';
import { height } from './terrain';

/** A round: its middle (a zone), radius, height over the floor, m/s, which way round (1 or -1). */
export interface Round { zone: ZoneId; r: number; up: number; speed: number; dir: 1 | -1 }
// within her reach when she swims up (src/game/swim.ts SWIM_TOP 6 m; the customer's «1 - да» of 2026-12-07): the turtles at
// 5-5.5 m, the ray just over her at 6.5 m (they swam at 6-8 m, out of reach)
export const TURTLES: readonly Round[] = [{ zone: 'reef', r: 14, up: 5, speed: 1.1, dir: 1 }, { zone: 'garden', r: 12, up: 5.5, speed: 0.9, dir: -1 }];
export const RAYS: readonly Round[] = [{ zone: 'square', r: 18, up: 6.5, speed: 1.4, dir: 1 }];
/** s a tapped one rolls over with joy; m over its point its body's middle is (for the tap). */
export const JOY_S = 1.6;
/** Drawn this much larger than the shapes (≈1 m): a turtle ≈1.6 m, the ray ≈3 m across - seen from the floor, far off. */
export const TURTLE_SIZE = 1.6, RAY_SIZE = 2.6;

/** Where a swimmer of `round` is at `t` seconds and its heading: along its circle, rising and sinking a little. */
export function swimAt(round: Round, t: number, out = new THREE.Vector3()): { at: THREE.Vector3; heading: number } {
  const c = ZONES[round.zone], a = (t * round.speed) / round.r * round.dir;
  const x = c.x + Math.cos(a) * round.r, z = c.z + Math.sin(a) * round.r;
  out.set(x, height(x, z) + round.up + Math.sin(t * 0.4 + round.r) * 0.6, z);
  // heading: the tangent of the circle, the way it goes round (0 = +z)
  return { at: out, heading: Math.atan2(-Math.sin(a) * round.dir, Math.cos(a) * round.dir) };
}

type Part = THREE.BufferGeometry;
const part = (g: THREE.BufferGeometry, colour: string, move = 0): Part => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  p.setAttribute('move', new THREE.BufferAttribute(new Float32Array(n).fill(move), 1));
  return p;
};

/** A sea turtle, ≈1 m long, +z forward, its middle at 0: a domed shell, a head, four flippers (`move` 1). */
export function turtleGeometry(): THREE.BufferGeometry {
  const shell = '#6f8a4a', skin = '#c9b98a', dark = '#4f6a36';
  return mergeGeometries([
    part(new THREE.SphereGeometry(0.42, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1.2), shell),
    part(new THREE.SphereGeometry(0.42, 10, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.15, 1.2), skin),
    part(new THREE.SphereGeometry(0.2, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1.1).translate(0, 0.17, -0.05), dark),
    part(new THREE.SphereGeometry(0.11, 8, 5).scale(0.9, 0.8, 1.2).translate(0, 0.02, 0.6), skin),
    ...[-1, 1].map((s) => part(new THREE.SphereGeometry(0.016, 4, 3).translate(s * 0.07, 0.06, 0.68), '#2b2233')),
    // the flippers: the front two long, the back two short, flat, hinged at the shell's edge (x = ±0.38)
    ...[-1, 1].flatMap((s) => [
      part(new THREE.SphereGeometry(1, 6, 3).scale(0.3, 0.025, 0.1).rotateY(s * -0.4).translate(s * 0.62, 0, 0.3), skin, 1),
      part(new THREE.SphereGeometry(1, 6, 3).scale(0.14, 0.02, 0.08).rotateY(s * 0.5).translate(s * 0.44, 0, -0.42), skin, 0.6),
    ]),
  ], false)!;
}

/** A manta ray, ≈1.2 m across its wings, +z forward, its middle at 0: a flat body, wings (`move` by the distance out), a tail. */
export function rayGeometry(): THREE.BufferGeometry {
  const back = '#3d4f6a', belly = '#e8eef2';
  const wing = (s: number) => {
    const g = new THREE.BufferGeometry();
    // a triangle of wing, from the body's side to its tip, both faces
    const v = [0.1 * s, 0, 0.3, 0.62 * s, 0, -0.05, 0.1 * s, 0, -0.32];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...v, v[0], v[1] - 0.01, v[2], v[6], v[7] - 0.01, v[8], v[3], v[4] - 0.01, v[5]], 3));
    g.computeVertexNormals();
    const p = part(g, back);
    // the move grows to the tip: 0 at the body, 1 at the tip
    const pos = p.getAttribute('position'), mv = p.getAttribute('move') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) mv.setX(i, Math.abs(pos.getX(i)) / 0.62);
    return p;
  };
  return mergeGeometries([
    part(new THREE.SphereGeometry(0.2, 8, 4).scale(1, 0.25, 1.6), back),
    part(new THREE.SphereGeometry(0.19, 8, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.2, 1.55).translate(0, -0.005, 0), belly),
    wing(1), wing(-1),
    ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.03, 0.14, 4).rotateX(Math.PI / 2).translate(s * 0.1, 0, 0.36), back)),
    part(new THREE.CylinderGeometry(0.006, 0.015, 0.6, 4).rotateX(Math.PI / 2).translate(0, 0, -0.6), back),
  ], false)!;
}

/** The material of both: lit vertex colours; a vertex with `move` beats up and down with time (each copy its own phase). */
function rowMaterial(speed: number, amp: number): THREE.MeshStandardMaterial {
  const mat = propMaterial(0, { roughness: 0.85, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\nattribute float move;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.3;
      transformed.y += sin(uTime * ${speed.toFixed(2)} + ph) * ${amp.toFixed(3)} * move;`);
  };
  mat.customProgramCacheKey = () => `sea-row-${speed}-${amp}`;
  return mat;
}

/** The turtles and the ray in the scene; `update(time)` every frame swims them round; `tap` - a tap on one makes it roll over. */
export function buildBigOnes(scene: THREE.Scene, g?: Pick<Game, 'sparks' | 'busy' | 'started' | 'touch'>) {
  const make = (geo: THREE.BufferGeometry, rounds: readonly Round[], mat: THREE.Material, size: number, name: string) => {
    const m = new THREE.InstancedMesh(geo, mat, rounds.length);
    m.name = name; m.frustumCulled = false; m.castShadow = false;
    scene.add(m);
    return { m, rounds, size, joy: rounds.map(() => -Infinity), at: rounds.map(() => new THREE.Vector3()) };
  };
  const kinds = [make(turtleGeometry(), TURTLES, rowMaterial(1.6, 0.14), TURTLE_SIZE, 'sea-turtles'), make(rayGeometry(), RAYS, rowMaterial(1.1, 0.22), RAY_SIZE, 'sea-rays')];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), at = new THREE.Vector3();
  let now = 0;
  /** How far over a tapped one has rolled now (rad), 0 when not rolling. */
  const rollOf = (t0: number) => { const k = (now - t0) / JOY_S; return k >= 0 && k < 1 ? (k * k * (3 - 2 * k)) * Math.PI * 2 : 0; };
  const update = (time: number) => {
    now = time;
    for (const k of kinds) {
      k.rounds.forEach((r, i) => {
        const w = swimAt(r, time + i * 7, at);
        k.at[i].copy(w.at);
        e.set(0, w.heading, rollOf(k.joy[i]), 'YXZ'); q.setFromEuler(e);
        k.m.setMatrixAt(i, m4.compose(w.at, q, s.setScalar(k.size)));
      });
      k.m.instanceMatrix.needsUpdate = true;
    }
  };
  update(0);
  return {
    meshes: kinds.map((k) => k.m), update,
    /** The one a tap at `screenDist` hits: it rolls over (not again while rolling), sparkles and a sound; false - none. */
    tap(screenDist: (p: THREE.Vector3) => number): boolean {
      if (!g || g.busy || !g.started()) return false;
      let best: { k: (typeof kinds)[number]; i: number } | null = null, bd = g.touch ? 80 : 56;
      for (const k of kinds) k.at.forEach((p, i) => { const d = screenDist(p); if (d < bd) { bd = d; best = { k, i }; } });
      if (!best) return false;
      const { k, i } = best as { k: (typeof kinds)[number]; i: number };
      if (rollOf(k.joy[i]) === 0) k.joy[i] = now;
      g.sparks.burst(k.at[i].clone(), '#e6fbff', 22, 2.6);
      sfx('chime');
      return true;
    },
    /** What a walkthrough reads: where each is and whether it rolls now. */
    state: () => kinds.map((k) => k.rounds.map((_, i) => ({ at: k.at[i].toArray(), rolling: rollOf(k.joy[i]) !== 0 }))),
  };
}
