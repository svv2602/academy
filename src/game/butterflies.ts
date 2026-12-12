import * as THREE from 'three';
import { mulberry32 } from '../core/util';
import { uTime } from '../core/materials';
import { uSnow } from './season';
import { offTask, TASK_MARGIN } from './worldtasks/blockers';
import type { WorldTaskShow } from './worldtasks/core';

/** m from the camera a butterfly comes no nearer than: closer, a wing fills the screen (the gate of 2026-12-12). */
export const EYE_CLEAR = 2;
/**
 * m from the camera a butterfly starts to shrink at. A butterfly of the swarm is 0.6 m across, flat and unlit: nearer
 * than ~5 m it read in the pictures not as a butterfly but as a lilac heart or bow the size of the cat (the lead,
 * 2026-12-12). From EYE_FADE to EYE_HALF it shrinks to EYE_SMALL of its size, from there to nothing at EYE_CLEAR; it
 * never jumps. A butterfly a task counts keeps its size (`Fly.fade` false).
 */
export const EYE_FADE = 6;
/** m from the camera where a butterfly is drawn at EYE_SMALL of its size. */
export const EYE_HALF = 3;
/** Of its own size, a butterfly at EYE_HALF from the camera. */
export const EYE_SMALL = 0.4;
const smooth = (a: number, b: number, d: number) => { const k = Math.min(1, Math.max(0, (d - a) / (b - a))); return k * k * (3 - 2 * k); };
/** How big a butterfly is drawn `d` m from the camera, of its own size: 0 at EYE_CLEAR and nearer, 1 from EYE_FADE. */
export function eyeFade(d: number): number {
  return d >= EYE_HALF ? EYE_SMALL + (1 - EYE_SMALL) * smooth(EYE_HALF, EYE_FADE, d) : EYE_SMALL * smooth(EYE_CLEAR, EYE_HALF, d);
}
/** m of the corridor from the camera to an open task, round the line at the camera (it widens to the task's place). */
const CORRIDOR_NEAR = 0.6;
/** m a butterfly keeps off the edge of what it must not cover: about its span. */
const SPAN = 0.35;
export type TaskPlace = Pick<WorldTaskShow, 'center' | 'facing' | 'extent'>;
export interface ClearOf { eye: THREE.Vector3; task: TaskPlace | null }

const along = new THREE.Vector3(), rel = new THREE.Vector3(), shift = new THREE.Vector3();
/**
 * Where a butterfly at `p` is drawn (`out`) so that it hides neither the view nor an open task, as the fish of the sea
 * (src/worlds/sea/creatures.ts): off the task's place (`offTask`), out of the corridor from the camera to that place (a
 * cone from CORRIDOR_NEAR at the eye to the place's half diagonal at its middle), and no nearer than EYE_CLEAR to the
 * eye. Its own flight is kept: only where it is drawn moves. `out` is `p` when nothing is in the way.
 */
export function clearOf(p: THREE.Vector3, { eye, task }: ClearOf, out: THREE.Vector3): THREE.Vector3 {
  out.copy(p);
  if (task) {
    out.add(offTask(task, out, shift, SPAN));
    along.subVectors(task.center, eye);
    const len = along.length();
    if (len > 1e-3) {
      along.divideScalar(len);
      rel.subVectors(out, eye);
      const s = rel.dot(along);
      if (s > 0 && s < len) {
        const far = Math.hypot(task.extent.side, task.extent.depth) + TASK_MARGIN;
        const r = CORRIDOR_NEAR + (far - CORRIDOR_NEAR) * (s / len) + SPAN;
        rel.addScaledVector(along, -s);                  // from the line, square to it
        const d = rel.length();
        if (d < r) {
          // out of the cone, square to the line; straight on it - up, over the line of sight
          if (d < 1e-4) rel.set(0, 1, 0); else rel.divideScalar(d);
          out.copy(eye).addScaledVector(along, s).addScaledVector(rel, r);
        }
      }
    }
  }
  rel.subVectors(out, eye);
  const e = rel.length();
  if (e < EYE_CLEAR) {
    if (e < 1e-4) rel.set(0, 1, 0); else rel.divideScalar(e);
    out.copy(eye).addScaledVector(rel, EYE_CLEAR);
  }
  return out;
}


interface Fly {
  home: THREE.Vector3; r: number; phase: number; speed: number; pos: THREE.Vector3; heading: number; scale: number; landed: boolean;
  /** It shrinks near the camera (EYE_FADE); false - a butterfly a task counts, drawn at its size wherever it is. */
  fade: boolean;
}

/** All butterflies in one InstancedMesh; wings flap in the vertex shader. `height` is the ground of the world they fly over. */
export class Butterflies {
  readonly mesh: THREE.InstancedMesh;
  readonly flies: Fly[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private rnd = mulberry32(31);
  private drawn = new THREE.Vector3();
  private size = new THREE.Vector3();
  /** The camera and the open task now (./context.ts): what the butterflies keep clear of (./clearOf); null - nothing. */
  clear: (() => ClearOf) | null = null;

  constructor(scene: THREE.Scene, capacity: number, private readonly height: (x: number, z: number) => number) {
    // Two wings in the XZ plane, body along Z.
    const wing = [0, 0, -0.05, 0.22, 0, -0.2, 0.3, 0, 0.02, 0, 0, -0.05, 0.3, 0, 0.02, 0.18, 0, 0.2, 0, 0, -0.05, 0.18, 0, 0.2, 0, 0, 0.1];
    const v: number[] = [];
    for (const side of [1, -1]) for (let i = 0; i < wing.length; i += 3) v.push(wing[i] * side, 0, wing[i + 2]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
    // In the winter of a world (WORLD-31, ./season.ts uSnow) they are winter butterflies: the tips of the wings frosted
    // white and a glint running over them now and then - the colour of the middle kept (a task counts them by it).
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime; sh.uniforms.uSnow = uSnow;
      sh.vertexShader = 'uniform float uTime;\nvarying float vWing;\nvarying float vPh;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        float a = sin(uTime * 13.0 + ph) * 0.95 + 0.25;
        vWing = abs(position.x) / 0.3; vPh = ph;
        vec3 transformed = vec3(position.x * cos(a), abs(position.x) * sin(a), position.z);`);
      sh.fragmentShader = 'uniform float uTime;\nuniform float uSnow;\nvarying float vWing;\nvarying float vPh;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (uSnow > 0.5) {
          float glint = pow(max(0.0, sin(uTime * 2.3 + vPh * 5.0 - vWing * 3.0)), 14.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), smoothstep(0.6, 1.0, vWing) * 0.65 + glint * 0.5);
        }`);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'butterflies';
    scene.add(this.mesh);
  }

  add(x: number, z: number, roam: number, color: THREE.ColorRepresentation, scale = 1) {
    const i = this.flies.length;
    const home = new THREE.Vector3(x, this.height(x, z) + 0.9 + this.rnd() * 0.9, z);
    this.flies.push({ home, r: roam, phase: this.rnd() * 100, speed: 0.5 + this.rnd() * 0.5, pos: home.clone(), heading: 0, scale, landed: false, fade: true });
    this.mesh.setColorAt(i, new THREE.Color(color));
    this.mesh.count = i + 1;
    this.mesh.instanceColor!.needsUpdate = true;
    return i;
  }

  setColor(i: number, color: THREE.ColorRepresentation) {
    this.mesh.setColorAt(i, new THREE.Color(color));
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** Removes the last `n` butterflies (the task ones are always added last). */
  truncate(n: number) { this.flies.length -= n; this.mesh.count = this.flies.length; }

  update(t: number) {
    const clear = this.clear?.() ?? null;
    for (let i = 0; i < this.flies.length; i++) {
      const f = this.flies[i];
      if (!f.landed) {
        const a = t * f.speed + f.phase;
        const nx = f.home.x + Math.sin(a) * f.r + Math.sin(a * 2.3 + f.phase) * f.r * 0.4;
        const nz = f.home.z + Math.cos(a * 0.8) * f.r + Math.cos(a * 1.9) * f.r * 0.4;
        const ny = f.home.y + Math.sin(a * 3.1) * 0.35;
        f.heading = Math.atan2(nx - f.pos.x, nz - f.pos.z);
        f.pos.set(nx, ny, nz);
      }
      this.e.set(0.35, f.heading, 0, 'YXZ');
      this.q.setFromEuler(this.e);
      const at = clear ? clearOf(f.pos, clear, this.drawn) : f.pos;
      const s = f.scale * (clear && f.fade ? eyeFade(at.distanceTo(clear.eye)) : 1);
      this.m.compose(at, this.q, this.size.set(s, s, s));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
