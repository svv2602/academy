import * as THREE from 'three';
import { uTime } from '../../core/materials';
import { uSnow } from '../../game/season';
import { mulberry32 } from '../../core/util';
import type { Game } from '../../game/context';
import type { Creatures } from '../../game/meadow/creatures';
import { GLADE } from './layout';
import { GLADE_FACE, GLADE_RING_R } from './hiding';
import { POND, WATER_Y, height, pathDist } from './terrain';

/**
 * The pond of the first world, alive (the customer's «да» of 2026-12-07 ≈22:50 and ≈23:4x to the pictures of clear water
 * and of mountain lakes, «ок» 23:48 to the vines; the order of 2026-12-08 01:06 «начинаем так»):
 * - rings on the water where it is touched (a tap no task or button took - it never stops her walk), where a fish leaps
 *   out and falls back in, and at her feet as she wades; each ring runs out, fades and comes back off the shore. Drawn
 *   by the water's own shader (./sky.ts buildWater) from RIPPLES sources: no draw call;
 * - the clear water itself (./sky.ts): see-through by the shore, deeper in the middle, the sky and the line of the trees
 *   mirrored in it at a slant, the sun's light on its bed (./terrain.ts) - no picture of the scene drawn twice;
 * - pebbles on its bed, vines in bloom arching over its bank, mist and spray at the foot of the waterfall of the hidden
 *   glade: a mesh each, drawn only near (NEAR m of the camera) - none of them where the mushroom king stands.
 */

/** How many rings the water shows at once (the oldest gives way). */
export const RIPPLES = 8;
/** s a ring lives; m/s it runs; m the shore it comes back off (the water's edge). */
export const RING_LIFE = 3, RING_SPEED = 1.2, SHORE_R = POND.r - 0.4;
/** The pit a ring begins with: its depth (times the ring's strength), how narrow (1/m²), how fast it closes (1/s). */
const PIT = 1.2, PIT_NARROW = 9, PIT_CLOSE = 4;
/**
 * The pads on the water (./scenery.ts `lilies`): m they rise for a ring of height 1 and at most, m they dip at most (the
 * water is just under them), the share of the ring's slope they tilt by and at most, m from their middle it is taken at.
 */
export const PAD = { lift: 0.14, up: 0.14, down: 0.015, tilt: 0.12, most: 0.22, r: 0.35 };
/**
 * m of the camera the waterfall's mist is drawn within; m of the pond's middle the camera is within for its pebbles and
 * vines (the mushroom king, the heaviest point on the S22, is 33 m off it: none of them drawn there - tools/calls.mjs).
 */
export const NEAR = 30, NEAR_POND = 24;
/** s between two rings of her steps in the water; m/s she must be moving at. */
const STEP_S = 0.4, STEP_MIN_SPEED = 0.6;
/** px on the screen a tap may be off the nearest point of the water's grid (1 m apart) and still ring it. */
const TAP_PX = 40;

/** The rings' sources for the water's shader: x, z, the time it began (uTime), its strength (0 - none). */
export const pondRipples = { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) };
let nextRing = 0;

/** A ring at (x, z) of `strength` (0..1) beginning now; false if (x, z) is not on the water. */
export function addRipple(x: number, z: number, strength: number, now = uTime.value): boolean {
  if (!onWater(x, z)) return false;
  pondRipples.value[nextRing].set(x, z, now, strength);
  nextRing = (nextRing + 1) % RIPPLES;
  return true;
}

/** Whether (x, z) is on the pond's water. */
export const onWater = (x: number, z: number): boolean => Math.hypot(x - POND.x, z - POND.z) < SHORE_R;

/**
 * The height of the rings at (x, z) at `now` - the shader's sum (./sky.ts RING_GLSL) in TypeScript, for the tests: each
 * ring a short wave train round its front, fading with its age, and its echo off the shore (the mirror of its source in
 * the circle of the shore) once the front has reached it.
 */
export function ringHeight(x: number, z: number, now: number, rings = pondRipples.value): number {
  let h = 0;
  for (const r of rings) {
    const age = now - r.z;
    if (r.w <= 0 || age < 0 || age > RING_LIFE) continue;
    const front = age * RING_SPEED, fade = r.w * (1 - age / RING_LIFE);
    const wave = (d: number) => Math.exp(-(d - front) * (d - front) * 6) * Math.sin((d - front) * 12);
    const d = Math.hypot(x - r.x, z - r.y);
    h += wave(d) * fade - Math.exp(-d * d * PIT_NARROW - age * PIT_CLOSE) * PIT * r.w;
    // the echo: the source mirrored in the shore's circle, once the front got there
    const sx = r.x - POND.x, sz = r.y - POND.z, sr = Math.hypot(sx, sz) || 1e-3, k = (2 * SHORE_R - sr) / sr;
    if (front > SHORE_R - sr) h += wave(Math.hypot(x - (POND.x + sx * k), z - (POND.z + sz * k))) * fade * 0.5;
  }
  return h;
}

/**
 * How a pad at (x, z) rides the rings at `now`: the metres it is lifted (or dips) and its slope along x and z. The shader
 * of the pads (`rideRings`) works the same sums.
 */
export function padRide(x: number, z: number, now: number, rings = pondRipples.value): { lift: number; sx: number; sz: number } {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), h = (dx: number, dz: number) => ringHeight(x + dx, z + dz, now, rings);
  const slope = (a: number, b: number) => clamp(((a - b) / (2 * PAD.r)) * PAD.tilt, -PAD.most, PAD.most);
  return { lift: clamp(h(0, 0) * PAD.lift, -PAD.down, PAD.up), sx: slope(h(PAD.r, 0), h(-PAD.r, 0)), sz: slope(h(0, PAD.r), h(0, -PAD.r)) };
}

/** GLSL: `rings(p)`, the height of the rings at p (world x, z) - `ringHeight`'s sum. Wants uniforms uTime and uRings. */
export const RING_GLSL = `
      uniform float uTime; uniform vec4 uRings[${RIPPLES}];
      const vec2 C = vec2(${POND.x.toFixed(2)}, ${POND.z.toFixed(2)});
      const float SHORE = ${SHORE_R.toFixed(2)};
      float wave(float d, float front) { float e = d - front; return exp(-e * e * 6.0) * sin(e * 12.0); }
      float rings(vec2 p) {
        float h = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
          vec4 r = uRings[i];
          float age = uTime - r.z;
          if (r.w <= 0.0 || age < 0.0 || age > ${RING_LIFE.toFixed(1)}) continue;
          float front = age * ${RING_SPEED.toFixed(2)}, fade = r.w * (1.0 - age / ${RING_LIFE.toFixed(1)});
          float d = distance(p, r.xy);
          h += wave(d, front) * fade - exp(-d * d * ${PIT_NARROW.toFixed(1)} - age * ${PIT_CLOSE.toFixed(1)}) * ${PIT.toFixed(2)} * r.w;
          vec2 s = r.xy - C; float sr = max(length(s), 0.001);
          if (front > SHORE - sr) h += wave(distance(p, C + s * ((2.0 * SHORE - sr) / sr)), front) * fade * 0.5;
        }
        return h;
      }`;

/**
 * Puts the ride on the rings into the vertex shader of the pads (an InstancedMesh at the origin, so an instance's place is
 * the world's): each pad lifts and tilts as one, breathes a little when the water is still, and lies still on the ice.
 */
export function rideRings(sh: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(sh.uniforms, { uTime, uRings: pondRipples, uSnow });
  const f = (n: number) => n.toFixed(3);
  sh.vertexShader = `${RING_GLSL}\nuniform float uSnow;\n` + sh.vertexShader.replace('#include <project_vertex>',
    THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `if (uSnow < 0.5) {
    vec2 c = instanceMatrix[3].xz;
    float h = rings(c);
    vec2 sl = vec2(rings(c + vec2(${f(PAD.r)}, 0.0)) - rings(c - vec2(${f(PAD.r)}, 0.0)), rings(c + vec2(0.0, ${f(PAD.r)})) - rings(c - vec2(0.0, ${f(PAD.r)}))) * ${f(PAD.tilt / (2 * PAD.r))};
    sl = clamp(sl, ${f(-PAD.most)}, ${f(PAD.most)}) + 0.02 * vec2(sin(uTime * 0.7 + c.x), cos(uTime * 0.9 + c.y));
    mvPosition.y += clamp(h * ${f(PAD.lift)}, ${f(-PAD.down)}, ${f(PAD.up)}) + 0.008 * sin(uTime * 0.9 + c.x * 1.7) + dot(sl, mvPosition.xz - c);
  }
  mvPosition = modelViewMatrix * mvPosition;`));
}

/** The pebbles of the bed: deterministic, on the bed between the shallows and the deep. */
export function pebbleSpots(n = 70, seed = 17): { x: number; z: number; s: number; rot: number }[] {
  const rnd = mulberry32(seed), out: { x: number; z: number; s: number; rot: number }[] = [];
  for (let t = 0; out.length < n && t < 2000; t++) {
    const a = rnd() * Math.PI * 2, r = 1.5 + Math.sqrt(rnd()) * (SHORE_R - 2);
    out.push({ x: POND.x + Math.cos(a) * r, z: POND.z + Math.sin(a) * r, s: 0.1 + rnd() * 0.16, rot: rnd() * 6.28 });
  }
  return out;
}

/** Where the vines stand on the bank: off the paths, at the water's edge, leaning over it. */
export function vineSpots(n = 5, seed = 29): { x: number; z: number; lean: number; h: number }[] {
  const rnd = mulberry32(seed), out: { x: number; z: number; lean: number; h: number }[] = [];
  for (let t = 0; out.length < n && t < 400; t++) {
    const a = rnd() * Math.PI * 2, x = POND.x + Math.cos(a) * (POND.r + 0.9), z = POND.z + Math.sin(a) * (POND.r + 0.9);
    if (pathDist(x, z) < 3 || out.some((v) => Math.hypot(v.x - x, v.z - z) < 6)) continue;
    out.push({ x, z, lean: Math.atan2(POND.x - x, POND.z - z), h: 2.6 + rnd() * 0.8 });
  }
  return out;
}

/** The foot of the hidden glade's waterfall (./secrets.ts builds its curtain there). */
export function waterfallFoot(): THREE.Vector3 {
  const x = GLADE.x + Math.sin(GLADE_FACE) * GLADE_RING_R, z = GLADE.z + Math.cos(GLADE_FACE) * GLADE_RING_R;
  return new THREE.Vector3(x, height(x, z), z);
}

const flat = (g: THREE.BufferGeometry) => { const p = g.index ? g.toNonIndexed() : g; p.deleteAttribute('uv'); p.computeVertexNormals(); return p; };

/** A vine: a stem rising from the bank and bending out over the water, leaves along it and flowers hanging from its end. */
function vineGeometry(h: number): THREE.BufferGeometry {
  const pts = Array.from({ length: 7 }, (_, i) => { const k = i / 6; return new THREE.Vector3(0, h * Math.sin(k * Math.PI * 0.62), k * 2.6); });
  const curve = new THREE.CatmullRomCurve3(pts), parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, c: string) => {
    const p = flat(g), col = new THREE.Color(c), a = new Float32Array(p.getAttribute('position').count * 3);
    for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i);
    p.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return p;
  };
  parts.push(paint(new THREE.TubeGeometry(curve, 14, 0.05, 4), '#6b8f3a'));
  const FLOWERS = ['#ff9ed2', '#ffffff', '#ffd1ec', '#c9a0ff'];
  for (let i = 1; i < 12; i++) {
    const k = i / 12, p = curve.getPoint(k);
    parts.push(paint(new THREE.IcosahedronGeometry(0.13, 0).scale(1.4, 0.4, 0.8).rotateY(i * 1.3).translate(p.x + (i % 2 ? 0.12 : -0.12), p.y, p.z), '#79b84f'));
    // the blooms: clusters hanging under the arc, longer to its end
    if (k > 0.35) for (let j = 0; j < 3; j++) {
      const drop = 0.15 + j * 0.18 + k * 0.3;
      parts.push(paint(new THREE.IcosahedronGeometry(0.07 + 0.02 * (j % 2), 0).translate(p.x + (j - 1) * 0.08, p.y - drop, p.z + 0.03 * j), FLOWERS[(i + j) % FLOWERS.length]));
    }
  }
  const n = parts.reduce((s, g) => s + g.getAttribute('position').count, 0), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) { pos.set(g.getAttribute('position').array as Float32Array, o * 3); col.set(g.getAttribute('color').array as Float32Array, o * 3); o += g.getAttribute('position').count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

/** The vines' material: their colours, and a slow sway growing to the arc's end (by its length along z). */
function vineMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  m.name = 'pond-vines';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float k = clamp(position.z / 2.6, 0.0, 1.0); float ph = instanceMatrix[3].x * 0.7;
    transformed.x += sin(uTime * 1.1 + ph) * 0.12 * k * k; transformed.y += sin(uTime * 0.8 + ph) * 0.05 * k; }`);
  };
  m.customProgramCacheKey = () => 'pond-vines';
  return m;
}

/**
 * The mist and the spray at the waterfall's foot: soft sheets rising and fading, and drops thrown out and falling - all
 * moved by the shader on the game's time (uTime), no update of their own.
 */
function buildWaterfallMist(scene: THREE.Scene): THREE.Object3D[] {
  const foot = waterfallFoot(), out: THREE.Object3D[] = [];
  const mistMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float n(vec2 p){ return sin(p.x * 3.1 + uTime * 0.7) * sin(p.y * 2.3 - uTime * 0.9) * 0.5 + 0.5; }
      void main(){
        vec2 c = vUv - vec2(0.5, 0.0);
        float body = smoothstep(0.5, 0.05, abs(c.x)) * smoothstep(1.0, 0.15, vUv.y) * smoothstep(0.0, 0.12, vUv.y);
        float puff = n(vUv * vec2(2.0, 3.0) + vec2(0.0, -uTime * 0.25));
        gl_FragColor = vec4(vec3(0.96, 0.99, 1.0), body * (0.45 + 0.4 * puff));
      }`,
  });
  mistMat.name = 'waterfall-mist';
  const sheets = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 2.2).translate(0, 1.1, 0), mistMat, 3);
  sheets.name = 'waterfall-mist';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  // the sheets just in front of the curtain, turned a little each way (seen from any side of the valley)
  const outDir = new THREE.Vector3(Math.sin(GLADE_FACE), 0, Math.cos(GLADE_FACE));
  for (let i = 0; i < 3; i++) {
    q.setFromEuler(new THREE.Euler(0, GLADE_FACE + (i - 1) * 0.6, 0));
    sheets.setMatrixAt(i, m4.compose(foot.clone().addScaledVector(outDir, 0.5 + i * 0.15), q, s));
  }
  sheets.castShadow = false; sheets.receiveShadow = false; sheets.renderOrder = 4;
  scene.add(sheets); out.push(sheets);
  // the spray: drops of a seed each, thrown out of the foot and falling back, again and again
  const N = 60, seeds = new Float32Array(N * 3), rnd = mulberry32(41);
  for (let i = 0; i < N; i++) seeds.set([rnd(), rnd(), rnd()], i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
  const sprayMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime, uFoot: { value: foot.clone().setY(foot.y + 0.2) }, uOut: { value: outDir }, uPx: { value: Math.min(2, window.devicePixelRatio || 1) } },
    vertexShader: `uniform float uTime, uPx; uniform vec3 uFoot, uOut; attribute vec3 seed; varying float vA;
      void main(){
        float life = 1.1 + seed.x * 0.6, t = mod(uTime + seed.y * 7.0, life) / life;
        vec3 side = vec3(-uOut.z, 0.0, uOut.x);
        vec3 v = uOut * (0.8 + seed.z * 1.4) + side * (seed.x - 0.5) * 2.4 + vec3(0.0, 2.2 + seed.y * 1.6, 0.0);
        vec3 p = uFoot + side * (seed.z - 0.5) * 2.0 + v * t * life + vec3(0.0, -4.9, 0.0) * t * t * life * life;
        vA = (1.0 - t) * smoothstep(0.0, 0.1, t);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uPx * 60.0 * (0.5 + seed.x * 0.6) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.92, 0.98, 1.0), vA * smoothstep(0.5, 0.15, d) * 0.85); }`,
  });
  sprayMat.name = 'waterfall-spray';
  const spray = new THREE.Points(g, sprayMat);
  spray.name = 'waterfall-spray'; spray.frustumCulled = false; spray.renderOrder = 4;
  scene.add(spray); out.push(spray);
  return out;
}

export interface Pond {
  update(dt: number): void;
  /** A tap no task, button, character or creature took: a ring where it meets the water. Never takes the tap (false). */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  readonly debug: { rings: () => { x: number; z: number; age: number; strength: number }[]; near: () => Record<string, boolean>; ring: (x: number, z: number) => boolean };
}

/**
 * `onTap` hears where a tap rang the water (the feast of the lanterns sets a light there, ./lanterns.ts); it never takes
 * the tap either.
 */
export function createPond(g: Game, creatures: Creatures | null, onTap?: (x: number, z: number) => void): Pond {
  const { scene } = g;
  // the pebbles of the bed, a colour each
  const spots = pebbleSpots();
  const pebbles = new THREE.InstancedMesh(flat(new THREE.IcosahedronGeometry(1, 0).scale(1.3, 0.55, 1)), new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), spots.length);
  pebbles.name = 'pond-pebbles';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sv = new THREE.Vector3(), c = new THREE.Color();
  const STONES = ['#b9b2a4', '#d8cfbf', '#9fa7a8', '#c9b79a', '#e6e0d4'];
  spots.forEach((p, i) => {
    pebbles.setMatrixAt(i, m4.compose(v.set(p.x, height(p.x, p.z) + p.s * 0.2, p.z), q.setFromAxisAngle(up, p.rot), sv.setScalar(p.s)));
    pebbles.setColorAt(i, c.set(STONES[i % STONES.length]));
  });
  pebbles.castShadow = false; pebbles.receiveShadow = false;
  scene.add(pebbles);
  // the vines in bloom over the bank
  const vs = vineSpots();
  const vines = new THREE.InstancedMesh(vineGeometry(3), vineMaterial(), vs.length);
  vines.name = 'pond-vines';
  vs.forEach((p, i) => vines.setMatrixAt(i, m4.compose(v.set(p.x, height(p.x, p.z), p.z), q.setFromAxisAngle(up, p.lean), sv.set(1, p.h / 3, 1))));
  vines.castShadow = false; vines.receiveShadow = false;
  scene.add(vines);
  const mist = buildWaterfallMist(scene);
  const pondAt = new THREE.Vector3(POND.x, WATER_Y, POND.z), footAt = waterfallFoot();
  // the fish: whether each was leaping last frame (out of the water in a leap or a splash; its start and its end ring it)
  const fish = (creatures?.herd.all ?? []).filter((f) => f.kind === 'fish');
  const leaping = (f: (typeof fish)[number]) => f.state === 'leap' || f.state === 'splash';
  const was = new Map(fish.map((f) => [f, leaping(f)]));
  let stepT = 0;
  const last = new THREE.Vector3().copy(g.hero.root.position);
  const near = { pebbles: false, vines: false, mist: false };
  return {
    update(dt) {
      const cam = g.camera.position;
      near.pebbles = near.vines = cam.distanceTo(pondAt) < NEAR_POND;
      // a frozen curtain (the winter, ./secrets.ts) throws no mist and no spray
      near.mist = cam.distanceTo(footAt) < NEAR && uSnow.value < 0.5;
      pebbles.visible = near.pebbles; vines.visible = near.vines;
      for (const o of mist) o.visible = near.mist;
      for (const f of fish) {
        const now = leaping(f);
        if (now !== was.get(f)) { was.set(f, now); addRipple(f.pos.x, f.pos.z, now ? 0.6 : 0.9); }
      }
      // her steps in the water
      const hp = g.hero.root.position, speed = dt > 0 ? Math.hypot(hp.x - last.x, hp.z - last.z) / dt : 0;
      last.copy(hp);
      stepT -= dt;
      if (stepT <= 0 && speed > STEP_MIN_SPEED && onWater(hp.x, hp.z)) { addRipple(hp.x, hp.z, 0.45); stepT = STEP_S; }
    },
    tap(screenDist) {
      // the point of the water nearest the tap on screen: a coarse grid over the pond, then a fine one round the best
      const best = { x: 0, z: 0, d: TAP_PX, hit: false };
      const look = (x: number, z: number) => { if (!onWater(x, z)) return; const d = screenDist(v.set(x, WATER_Y, z)); if (d < best.d) Object.assign(best, { x, z, d, hit: true }); };
      for (let x = -SHORE_R; x <= SHORE_R; x += 1) for (let z = -SHORE_R; z <= SHORE_R; z += 1) look(POND.x + x, POND.z + z);
      if (!best.hit) return false;
      const bx = best.x, bz = best.z;
      for (let x = -0.75; x <= 0.75; x += 0.25) for (let z = -0.75; z <= 0.75; z += 0.25) look(bx + x, bz + z);
      addRipple(best.x, best.z, 1);
      onTap?.(best.x, best.z);
      return false;
    },
    debug: {
      rings: () => pondRipples.value.filter((r) => r.w > 0 && uTime.value - r.z < RING_LIFE).map((r) => ({ x: +r.x.toFixed(2), z: +r.y.toFixed(2), age: +(uTime.value - r.z).toFixed(2), strength: r.w })),
      near: () => ({ ...near }),
      ring: (x, z) => addRipple(x, z, 1),
    },
  };
}
