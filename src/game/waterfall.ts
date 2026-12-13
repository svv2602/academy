/**
 * A waterfall of any world (the lead 2026-12-13, by the customer's word of the same day to bring into the game
 * what the review of other repositories found useful): a sheet of streams and lace foam on noise, bent along one path from its lip down, and a spray of
 * points thrown along the same path. The idea and the path come from the `cascade()` of "4elements"
 * (https://github.com/TheOrcDev/4elements, apps/gpt-6.3-astra/src/water.js, MIT, CREDITS.md), rewritten here.
 *
 * - The sheet is one mesh on one grid: the path bends its vertices in the vertex shader, the streams and the foam are
 *   painted in the fragment shader - the draw call of a flat curtain, nothing more. A single layer drawn in one pass
 *   (`forceSinglePass`: a see-through two-sided sheet is otherwise drawn twice), so what is drawn over again is the
 *   area of the sheet and no more. `opaque` (thick water: chocolate) - no blending at all, the ragged edges cut, broad slow folds.
 * - The spray: one batch of SPRAY points (+1 draw call), none on q0 and none while the sheet is frozen.
 * - Its colours and foam come from outside (`FallLook`): water, chocolate, anything that falls.
 * - The seasons by the shared uniforms (./season.ts `uSnow`): in the winter of the world entered a sheet with
 *   `winter: 'ice'` stands frozen - still, icy, opaque, icicles down to `iceFoot`, no spray; `winter: 'flow'` keeps falling.
 *   Evening and night by ./daytime.ts (`uNight`): a lit sheet would glow in the dark.
 * - Game time from src/core/materials.ts `uTime`: nothing to call each frame.
 * - Who walks through it: `part` cuts an arch out of the sheet round them (nothing until the world sets it).
 *
 * "4elements" is under the MIT License, Copyright (c) 2026 ElementBench contributors: Permission is hereby granted,
 * free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge,
 * publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall
 * be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY
 * OF ANY KIND, EXPRESS OR IMPLIED.
 *
 * Local frame of `root`: x across the sheet (`width`), y up from its foot (0) to its lip (`height`), +z the way the
 * water leans out (`bulge`). The world places `root` and turns it.
 */
import * as THREE from 'three';
import { uTier, uTime } from '../core/materials';
import { uNight } from './daytime';
import { uSnow } from './season';

/** The points of the spray. */
export const SPRAY = 150;

export interface FallShape {
  /** m across the lip. */
  width: number;
  /** m from the lip down to the foot. */
  height: number;
  /** m the water leans out from the lip by the time it lands (default 0.3). */
  bulge?: number;
}
type Rgb = readonly [number, number, number];
export interface FallLook {
  /** The deep of the streams, their light, and the foam and lace (linear 0..1; keep the foam under the bloom's 0.9). */
  deep: Rgb;
  light: Rgb;
  foam: Rgb;
  /** The spray's colour; null - no spray. */
  spray: Rgb | null;
  /** Thick, not see-through (chocolate): drawn opaque, its ragged edges cut. */
  opaque?: boolean;
  /** In the winter of its world: 'ice' - frozen still; 'flow' - it keeps falling (default 'ice'). */
  winter?: 'ice' | 'flow';
  /** The colours of its ice (default ICE). */
  ice?: { deep: Rgb; light: Rgb };
  /**
   * How far down the fall its icicles reach in the winter, 0 (the lip) .. 1 (the foot), the icicles' tips
   * lower by up to 0.22 and the sides by 0.3 more; default 0.8 - frozen near to the ground. A curtain she walks through takes less: the way under the icicles stays open.
   */
  iceFoot?: number;
}
/** Clear water: the forest's curtain (the first world's glade has its own lighter look, src/worlds/fairy/secrets.ts GLADE_WATER). */
export const WATER: FallLook = { deep: [0.03, 0.22, 0.42], light: [0.18, 0.6, 0.76], foam: [0.74, 0.86, 0.88], spray: [0.42, 0.62, 0.7] };
/** The ice of a frozen sheet. */
export const ICE = { deep: [0.34, 0.5, 0.62] as Rgb, light: [0.66, 0.78, 0.84] as Rgb };

export interface Waterfall {
  readonly root: THREE.Group;
  readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly spray: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> | null;
  /**
   * The opening round who walks through: x - their place across the sheet, y - the half-width of the arch (0: the sheet
   * is whole), z - its height from the foot. Local metres of `root`.
   */
  readonly part: { value: THREE.Vector3 };
  /** Whether it stands frozen now (the winter of its world and `winter: 'ice'`). */
  frozen(): boolean;
}

/** The path of the water, shared by the sheet and the spray: u -1..1 across, f 0 (the lip) .. 1 (the foot). */
const PATH = `
uniform vec3 uShape;
uniform float uIce, uSnow;
float fallFrozen() { return uIce * step(0.5, uSnow); }
vec3 fallPath(float u, float f, float t, float still) {
  float w = uShape.x * 0.5, h = uShape.y, b = uShape.z;
  float live = 1.0 - still;
  float x = u * w * (1.0 + 0.1 * f) + live * 0.035 * sin(f * 9.0 - t * 1.3 + u * 2.0) * f;
  float y = h * (1.0 - f);
  float z = b * (1.0 - (1.0 - f) * (1.0 - f)) + live * 0.05 * sin(t * 0.9 + f * 6.0 + u * 3.0) * f;
  return vec3(x, y, z);
}
// game time folded so that the noise's hash keeps its precision on a phone (a step once in 1000 s, in the streams only)
float fallTime(float t) { return mod(t, 1000.0); }
`;
const NOISE = `
float fallHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fallNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 k = f * f * (3.0 - 2.0 * f);
  return mix(mix(fallHash(i), fallHash(i + vec2(1.0, 0.0)), k.x), mix(fallHash(i + vec2(0.0, 1.0)), fallHash(i + vec2(1.0, 1.0)), k.x), k.y);
}`;

const SHEET_VERTEX = `
uniform float uTime;
varying vec2 vFall;
varying vec3 vLocal;
${PATH}
#include <fog_pars_vertex>
void main() {
  float u = uv.x * 2.0 - 1.0, f = 1.0 - uv.y;
  float still = fallFrozen();
  vec3 p = fallPath(u, f, fallTime(uTime) * (1.0 - still), still);
  vFall = vec2(u, f);
  vLocal = p;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const SHEET_FRAGMENT = `
uniform float uTime, uNight;
uniform vec3 uDeep, uLight, uFoam, uIceDeep, uIceLight;
uniform float uIceFoot;
uniform vec3 uPart;
varying vec2 vFall;
varying vec3 vLocal;
${PATH}
${NOISE}
#include <fog_pars_fragment>
void main() {
  float u = vFall.x, f = vFall.y;
  float X = u * uShape.x * 0.5;          // m across
  if (uPart.y > 0.0) {
    // an arch round who walks through, its edge running with the water
    vec2 o = vec2((vLocal.x - uPart.x) / uPart.y, max(vLocal.y - uPart.z * 0.6, 0.0) / (uPart.z * 0.4));
    if (length(o) + 0.3 * (fallNoise(vec2(vLocal.y * 7.0 + fallTime(uTime) * 3.0, vLocal.x * 5.0)) - 0.5) < 1.0) discard;
  }
  vec3 n = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
  float glint = pow(clamp(abs(dot(n, normalize(vec3(-0.3, 0.8, 0.5)))), 0.0, 1.0), 7.0);
  vec3 col;
  float alpha;
  if (fallFrozen() > 0.5) {
    // ice: ridges down the sheet, still; it froze as it fell - icicles hang from the lip down to uIceFoot of the fall
    // (longer at the sides), so the way under them stays open; ragged sides, cut
    float ridge = fallNoise(vec2(X * 9.0, f * 0.8)) * 0.7 + fallNoise(vec2(X * 31.0, f * 2.0)) * 0.3;
    float icicle = fallNoise(vec2(X * 11.0, 0.5)) * 0.6 + fallNoise(vec2(X * 37.0, 1.5)) * 0.4;
    if (f > uIceFoot + 0.22 * icicle + 0.3 * u * u) discard;
    if (abs(u) > 0.9 + 0.08 * fallNoise(vec2(f * 6.0, 3.0))) discard;
    col = mix(uIceDeep, uIceLight, ridge) + glint * 0.18;
    alpha = 1.0;
  } else {
    float t = fallTime(uTime);
    #ifdef FALL_OPAQUE
    const float grain = 0.35, pace = 1.8;      // thick: broad slow folds
    #else
    const float grain = 1.0, pace = 5.0;
    #endif
    float s = f * uShape.y * 3.0 - t * pace;   // runs down
    float q = fallNoise(vec2(X * 3.0, s * 0.3));
    float x = X + (q - 0.5) * (0.04 + 0.12 * f);
    float streams = fallNoise(vec2(x * 18.0 * grain, s * 0.5 * grain));
    float lace = fallNoise(vec2(x * 55.0 * grain, s * 1.6 * grain));
    float rim = smoothstep(0.72, 0.99, abs(u) + 0.26 * q - 0.14);
    float foot = smoothstep(0.72, 1.0, f);
    float white = smoothstep(0.62, 0.9, streams * 0.49 + lace * 0.25 + q * 0.27 + rim * 0.27 + 0.45 * exp(-f * 10.0) + 0.7 * foot);
    col = mix(uDeep, uLight, q * 0.57 + 0.44 * streams);
    col = mix(col, uFoam, white);
    col += glint * 0.22 + uLight * rim * 0.25;
    alpha = (0.7 + white * 0.26 + 0.2 * streams) * (1.0 - 0.35 * rim);
    alpha *= 1.0 - smoothstep(0.9, 1.0, abs(u) + 0.08 * (q - 0.5));
    alpha *= 1.0 - smoothstep(0.94, 1.0, f);
    #ifdef FALL_OPAQUE
    if (alpha < 0.5) discard;
    alpha = 1.0;
    #endif
  }
  col *= 1.0 - 0.45 * uNight;
  gl_FragColor = vec4(min(col, vec3(0.88)), clamp(alpha, 0.0, 1.0));
  #include <fog_fragment>
}`;

const SPRAY_VERTEX = `
uniform float uTime, uHalfH;
attribute vec4 seed;
varying float vAlpha;
${PATH}
void main() {
  float t = fallTime(uTime);
  float f = fract(seed.x + t * (0.32 + seed.y * 0.22));
  // most of the spray near the foot: the fall eased toward it
  float g = 1.0 - (1.0 - f) * (1.0 - f) * 0.35;
  float u = seed.z * 2.0 - 1.0;
  vec3 p = fallPath(u * 0.95, g, t, 0.0);
  p.z += (0.03 + seed.w * 0.3) * f * f;
  p.x += (seed.w - 0.5) * 0.5 * f * f;
  p.y += seed.y * 0.25 * sin(f * 3.14159) * smoothstep(0.7, 1.0, g);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uHalfH * projectionMatrix[1][1] * (0.03 + 0.07 * pow(seed.w, 3.0)) / -mv.z, 1.0, 24.0);
  vAlpha = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.7, 1.0, f)) * (0.25 + 0.35 * seed.y);
}`;
const SPRAY_FRAGMENT = `
uniform vec3 uSpray;
uniform float uNight;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(uSpray * (1.0 - 0.45 * uNight), vAlpha * (1.0 - smoothstep(0.2, 0.5, r)));
}`;

/** The grid of the sheet: columns across and rows down, by its size (one row a 12 cm, one column a 18 cm). */
export const sheetGrid = (shape: FallShape): [number, number] =>
  [Math.max(4, Math.min(16, Math.round(shape.width / 0.18))), Math.max(6, Math.min(32, Math.round(shape.height / 0.12)))];

/** A tiny steady random (mulberry32): the spray lies the same every time. */
function steady(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWaterfall(shape: FallShape, look: FallLook): Waterfall {
  const bulge = shape.bulge ?? 0.3;
  const uShape = { value: new THREE.Vector3(shape.width, shape.height, bulge) };
  const uIce = { value: (look.winter ?? 'ice') === 'ice' ? 1 : 0 };
  const ice = look.ice ?? ICE;
  const part = { value: new THREE.Vector3() };
  const shared = { uTime, uSnow, uNight, uShape, uIce };
  const root = new THREE.Group();
  root.name = 'waterfall';
  // the bounds of what the path bends: the grid is flat, the shaders move it
  const bounds = new THREE.Sphere(new THREE.Vector3(0, shape.height / 2, bulge / 2), Math.hypot(shape.width * 0.6 + 0.3, shape.height / 2 + 0.3, bulge + 0.4));

  const [cols, rows] = sheetGrid(shape);
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  geo.boundingSphere = bounds.clone();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...shared,
      uDeep: { value: new THREE.Vector3(...look.deep) }, uLight: { value: new THREE.Vector3(...look.light) },
      uFoam: { value: new THREE.Vector3(...look.foam) },
      uIceDeep: { value: new THREE.Vector3(...ice.deep) }, uIceLight: { value: new THREE.Vector3(...ice.light) },
      uIceFoot: { value: look.iceFoot ?? 0.8 },
      uPart: part,
    },
    vertexShader: SHEET_VERTEX, fragmentShader: SHEET_FRAGMENT,
    defines: look.opaque ? { FALL_OPAQUE: '' } : {},
    fog: true, side: THREE.DoubleSide, forceSinglePass: true,
    transparent: !look.opaque, depthWrite: !!look.opaque,
  });
  const sheet = new THREE.Mesh(geo, mat);
  sheet.name = 'waterfall-sheet';
  root.add(sheet);
  const frozen = () => uIce.value > 0.5 && uSnow.value > 0.5;

  let spray: Waterfall['spray'] = null;
  if (look.spray) {
    const rnd = steady(0x5eed);
    const seeds = new Float32Array(SPRAY * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    const pg = new THREE.BufferGeometry();
    // three draws as many points as the position attribute has: the shader places them by their seed
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPRAY * 3), 3));
    pg.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
    pg.boundingSphere = bounds.clone();
    const uHalfH = { value: 400 };
    const pm = new THREE.ShaderMaterial({
      uniforms: { ...shared, uHalfH, uSpray: { value: new THREE.Vector3(...look.spray) } },
      vertexShader: SPRAY_VERTEX, fragmentShader: SPRAY_FRAGMENT,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(pg, pm);
    pts.name = 'waterfall-spray';
    const size = new THREE.Vector2();
    pts.onBeforeRender = (renderer) => { uHalfH.value = renderer.getDrawingBufferSize(size).y / 2; };
    root.add(pts);
    spray = pts;
  }
  // what the next frame draws: frozen ice is opaque and has no spray, q0 has no spray (decided as the sheet is drawn:
  // the lists of this frame are made already, the next one takes it)
  const settle = () => {
    const ice = frozen();
    if (!look.opaque && mat.transparent === ice) { mat.transparent = !ice; mat.depthWrite = ice; }
    if (spray) spray.visible = !ice && uTier.value > 0;
  };
  sheet.onBeforeRender = settle;
  settle();
  return { root, sheet, spray, part, frozen };
}
