/**
 * The feast of the lanterns («Свято ліхтариків»; the customer's word of 2026-12-13 «Праздник фонарей … - делаем», and
 * his answers of the same day: «Первый вечер + раз в неделю», «Без праздника» in «Завжди день», the counting question
 * «Один раз за праздник»): sky lanterns rising from her hands and carried off by a turbulent wind, and little lights on
 * the water - lotuses, or candles on the ice in the winter. A shared module: it knows no world; the first world's pond
 * (src/worlds/fairy/lanterns.ts) calls it with its own places.
 *
 * - The wind is the `airFlow` of «codevember-2026» (https://github.com/spite/codevember-2026, `23/embers.js` lines
 *   14-29, MIT, CREDITS.md): the curl of a vector potential made of drifting plane waves - divergence-free, full of
 *   eddies - rewritten here in GLSL with the same table of waves.
 * - Each kind is one `InstancedMesh` (one draw call), drawn only while one of it is alive: no call at all otherwise.
 *   A launch writes one instance's start (place and game time); the vertex shader moves it from then on - nothing is
 *   updated per frame.
 * - Light by the material alone (no light source): the shaders read `uLamps` (./daytime.ts) and glow brighter at night.
 * - Game time from src/core/materials.ts `uTime`.
 *
 * «codevember-2026» is under the MIT License, Copyright (c) 2026 Jaume Sanchez: Permission is hereby granted, free of
 * charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to
 * do so, subject to the following conditions: The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uTime } from '../core/materials';
import { EVENING, MORNING, uLamps } from './daytime';
import { uSnow } from './season';

// ---------------------------------------------------------------------------------------------------------------
// When: the first evening she plays, then once a week
// ---------------------------------------------------------------------------------------------------------------

/** Days between two feasts. */
export const WEEK = 7;
/** The lanterns of one feast that make it whole (the book's row); she may send more. */
export const FEAST_LANTERNS = 7;
/** The lantern after which the cat asks how many are in the sky (once a feast). */
export const ASK_AFTER = 5;

/** What a world keeps of its feasts: the evening of the last (dayKey of the evening), lanterns sent then, asked then. */
export interface FeastRecord { day: string; sent: number; asked?: true }

/** The record read as stored: anything damaged reads as none (mended where read, no new version of the save). */
export function feastRecord(x: unknown): FeastRecord | null {
  if (typeof x !== 'object' || x === null) return null;
  const r = x as Partial<FeastRecord>;
  if (typeof r.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.day)) return null;
  const sent = typeof r.sent === 'number' && Number.isFinite(r.sent) && r.sent >= 0 ? Math.floor(r.sent) : 0;
  return r.asked === true ? { day: r.day, sent, asked: true } : { day: r.day, sent };
}

/** The evening (lamps lit) by the hour of the device: from EVENING's start till MORNING's. */
export const isEvening = (hour: number): boolean => hour >= EVENING[0] || hour < MORNING[0];

const pad = (n: number) => String(n).padStart(2, '0');
/**
 * The day an evening belongs to (dayKey): the small hours after midnight are still the evening before - a feast begun
 * at nine goes on past midnight.
 */
export function eveningKey(now: Date, hour: number): string {
  const d = new Date(now.getTime());
  if (hour < MORNING[0]) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole days from dayKey `a` to dayKey `b`. */
export function daysBetween(a: string, b: string): number {
  const at = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((at(b) - at(a)) / 86400000);
}

/**
 * Is it a feast now: an evening (never in «Завжди день»), and either the first evening she plays with none before, the
 * evening of the last feast still, or a week or more since it.
 */
export function feastNow(rec: FeastRecord | null, evening: string, hour: number, alwaysDay: boolean): boolean {
  if (alwaysDay || !isEvening(hour)) return false;
  if (!rec || rec.day === evening) return true;
  return daysBetween(rec.day, evening) >= WEEK;
}

// ---------------------------------------------------------------------------------------------------------------
// The wind (airFlow of «codevember-2026», 23/embers.js)
// ---------------------------------------------------------------------------------------------------------------

type V3 = [number, number, number];
const norm = (v: V3, len: number): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l * len, v[1] / l * len, v[2] / l * len]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The ten plane waves of the wind: wave vector k, its curl term c = k × A, angular speed w, phase f (the source's table, seed 7). */
export const WAVES: readonly { k: V3; c: V3; w: number; f: number }[] = (() => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 10 }, () => {
    const k = norm([r() - 0.5, r() - 0.5, r() - 0.5], 1.1 + r() * 2.6);
    const a = norm([r() - 0.5, r() - 0.5, r() - 0.5], 0.3 / Math.hypot(...k));
    return { k, c: cross(k, a), w: 0.15 + r() * 0.45, f: r() * Math.PI * 2 };
  });
})();

/** The wind at `p` and time `t` (the same as the shader's `airFlow`; the tests check it is free of divergence). */
export function airFlow(p: V3, t: number): V3 {
  const out: V3 = [0, 0, 0];
  for (const { k, c, w, f } of WAVES) {
    const s = Math.cos(k[0] * p[0] + k[1] * p[1] + k[2] * p[2] + w * t + f);
    out[0] += c[0] * s; out[1] += c[1] * s; out[2] += c[2] * s;
  }
  return out;
}

const g3 = (v: V3) => `vec3(${v.map((x) => x.toFixed(6)).join(', ')})`;
/** The wind in GLSL: `vec3 airFlow(vec3 p, float t)`. */
export const AIR_FLOW = `
vec3 airFlow(vec3 p, float t) {
  vec3 o = vec3(0.0);
${WAVES.map(({ k, c, w, f }) => `  o += ${g3(c)} * cos(dot(${g3(k)}, p) + ${w.toFixed(6)} * t + ${f.toFixed(6)});`).join('\n')}
  return o;
}`;

// ---------------------------------------------------------------------------------------------------------------
// The sky lanterns
// ---------------------------------------------------------------------------------------------------------------

/** At most this many in the sky at once: a new one takes the place of the oldest. */
export const SKY_MAX = 24;
/** s a sky lantern lives: it rises, drifts and fades high over the valley. */
export const SKY_LIFE = 40;
/**
 * m/s it rises at, once warm (it starts slowly: RISE_WARM s to reach it) - slowly, so that the breeze carries it over the
 * pond low enough to be seen and counted; after CLIMB_AFTER s it climbs faster and faster (CLIMB m/s²·½) out of sight.
 */
export const RISE = 0.22, RISE_WARM = 4, CLIMB_AFTER = 22, CLIMB = 0.06;
/** m it has risen `a` s after it was let go (the shader's same formula, RISE_GLSL). */
export const riseAt = (a: number): number =>
  RISE * (a - RISE_WARM * (1 - Math.exp(-a / RISE_WARM))) + CLIMB * Math.max(0, a - CLIMB_AFTER) ** 2;
const RISE_GLSL = `${RISE.toFixed(3)} * (a - ${RISE_WARM.toFixed(1)} * (1.0 - exp(-a / ${RISE_WARM.toFixed(1)}))) + ${CLIMB.toFixed(3)} * pow(max(0.0, a - ${CLIMB_AFTER.toFixed(1)}), 2.0)`;

export interface LanternLook {
  /** The paper by day, and its glow (linear 0..1). */
  paper: V3;
  glow: V3;
}
/** The sky's lanterns are drawn this much larger than the shared figure: far over the pond they stay lanterns, not specks. */
export const SKY_SCALE = 1.4;
/** At night: the top of the paper and its bottom over the flame (linear; the bottom's luminance under the bloom's 0.9). */
export const NIGHT_TOP: V3 = [0.45, 0.09, 0.015], NIGHT_FIRE: V3 = [1.1, 0.68, 0.24];
const v3 = (c: V3) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
/** Warm paper lanterns. */
export const PAPER: LanternLook = { paper: [0.9, 0.2, 0.04], glow: [1.0, 0.32, 0.06] };

/**
 * A paper lantern: a body a little wider at the top, open below, 0.36 m high from its foot at 0 (the flame inside lights
 * it from the bottom). Shared, so that every lantern of the game looks alike (the sky's, the fairy castle's).
 */
export function lanternGeometry(): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(0.17, 0.13, 0.36, 6, 1, true).translate(0, 0.18, 0);
  const top = new THREE.CircleGeometry(0.17, 6).rotateX(-Math.PI / 2).translate(0, 0.36, 0);
  const geo = mergeGeometries([body.toNonIndexed(), top.toNonIndexed()], false)!;
  body.dispose(); top.dispose();
  geo.computeVertexNormals();
  return geo;
}

const SKY_VERTEX = `
uniform float uTime;
attribute vec4 aStart;      // x, y, z of her hands, the game time it was let go (< 0: none)
varying float vH, vGlow;
${AIR_FLOW}
#include <fog_pars_vertex>
void main() {
  float a = uTime - aStart.w;
  float alive = step(0.0, aStart.w) * step(0.0, a) * step(a, ${SKY_LIFE.toFixed(1)});
  float h = ${RISE_GLSL};
  // the wind takes it more once it is clear of her hands, and a breeze carries it off over the pond
  // each its own way through the wind (a seed from the moment it was let go), and the breeze off the valley's north
  vec2 seed = vec2(sin(aStart.w * 17.3), cos(aStart.w * 23.9));
  vec3 q = aStart.xyz * 0.07 + vec3(seed.x * 2.0, h * 0.05, seed.y * 2.0);
  vec3 wind = airFlow(q, a * 0.35 + aStart.w * 0.01);
  float free = smoothstep(1.0, 8.0, a);
  vec2 breeze = vec2(0.12 + 0.1 * seed.x, -0.42 + 0.08 * seed.y);
  // the eddies weaker low down (a third), whole once it is over her head: it spreads, but does not wander back round her
  float high = 0.35 + 0.65 * smoothstep(1.0, 4.0, h);
  vec3 off = vec3(wind.x * 9.0, wind.y * 2.0, wind.z * 9.0) * free * high + vec3(breeze.x, 0.0, breeze.y) * a * free;
  float grow = smoothstep(0.0, 0.5, a) * (1.0 - smoothstep(${(SKY_LIFE - 4).toFixed(1)}, ${SKY_LIFE.toFixed(1)}, a)) * alive;
  // a little sway, as the wind turns it
  float sway = 0.12 * sin(a * 1.3 + aStart.w);
  vec3 p = position;
  p.x += p.y * sway;
  vec3 world = aStart.xyz + vec3(0.0, h, 0.0) + off + p * grow * ${SKY_SCALE.toFixed(2)};
  vH = position.y / 0.36;
  vGlow = grow * (1.0 - 0.35 * smoothstep(20.0, ${SKY_LIFE.toFixed(1)}, a));
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const SKY_FRAGMENT = `
uniform vec3 uPaper, uGlow;
uniform float uLamps;
varying float vH, vGlow;
#include <fog_pars_fragment>
void main() {
  // the flame inside lights the paper from below: brightest at its open bottom, dimmer at the top
  // by day the paper, warmer below; at night the flame inside: the bottom bright and warm, the top a dark orange - kept
  // under the bloom's threshold (0.9 of luminance), so it glows as a light and does not blur into a white spot
  float fire = 1.0 - vH;
  vec3 day = mix(uPaper, uGlow, 0.35 + 0.5 * fire) * (0.8 + 0.2 * fire);
  vec3 night = mix(${v3(NIGHT_TOP)}, ${v3(NIGHT_FIRE)}, pow(fire, 1.4));
  vec3 col = mix(day, night, uLamps) * (0.4 + 0.6 * vGlow);
  gl_FragColor = vec4(min(col, vec3(1.6)), 1.0);
  #include <fog_fragment>
}`;

export interface SkyLanterns {
  readonly mesh: THREE.InstancedMesh;
  /** Lets one go from `at` (her hands) now; the oldest gives way past SKY_MAX. */
  launch(at: THREE.Vector3): void;
  /** How many are in the sky now (let go and not yet faded). */
  aloft(): number;
  /** Shows the mesh only while one is alive (no draw call otherwise): call once a frame. */
  update(): void;
  dispose(): void;
}

export function createSkyLanterns(scene: THREE.Scene, look: LanternLook = PAPER): SkyLanterns {
  const geo = lanternGeometry();
  const starts = new Float32Array(SKY_MAX * 4).fill(-1);
  const attr = new THREE.InstancedBufferAttribute(starts, 4);
  attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aStart', attr);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime, uLamps,
      uPaper: { value: new THREE.Vector3(...look.paper) }, uGlow: { value: new THREE.Vector3(...look.glow) },
    },
    vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, fog: true, side: THREE.DoubleSide,
  });
  material.name = 'sky-lanterns';
  const mesh = new THREE.InstancedMesh(geo, material, SKY_MAX);
  mesh.name = 'sky-lanterns';
  // the shader places every one: the instance matrices stay as they are, the bounds are the whole sky over the world
  mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.visible = false;
  scene.add(mesh);
  const born = (i: number) => starts[i * 4 + 3];
  const alive = (i: number) => born(i) >= 0 && uTime.value - born(i) <= SKY_LIFE;
  return {
    mesh,
    launch(at) {
      let i = 0;
      for (let j = 0; j < SKY_MAX; j++) {
        if (!alive(j)) { i = j; break; }
        if (born(j) < born(i)) i = j;
      }
      starts.set([at.x, at.y, at.z, uTime.value], i * 4);
      attr.addUpdateRange(i * 4, 4);
      attr.needsUpdate = true;
      mesh.visible = true;
    },
    aloft() { let n = 0; for (let i = 0; i < SKY_MAX; i++) if (alive(i)) n++; return n; },
    update() { if (mesh.visible) { let any = false; for (let i = 0; i < SKY_MAX && !any; i++) any = alive(i); mesh.visible = any; } },
    dispose() { scene.remove(mesh); geo.dispose(); material.dispose(); mesh.dispose(); },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The lights on the water: lotuses; in the winter (the water frozen) candles on the ice
// ---------------------------------------------------------------------------------------------------------------

/** At most this many on the water at once: a new one takes the place of the oldest. */
export const FLOAT_MAX = 7;
/** s a light on the water burns before it goes out. */
export const FLOAT_LIFE = 120;
/** How much larger the winter's candle stands on the ice than the lotus's (no petals round it). */
export const WINTER_CANDLE = 1.6;

/** The parts of a lotus light (attribute `aPart`): 0 the candle, 1 the flame, 2 the petals, 3 the leaf. */
function floatGeometry(): THREE.BufferGeometry {
  const parts: [THREE.BufferGeometry, number][] = [];
  const candle = new THREE.CylinderGeometry(0.07, 0.075, 0.16, 6).translate(0, 0.08, 0);
  const flame = new THREE.ConeGeometry(0.05, 0.16, 5).translate(0, 0.24, 0);
  parts.push([candle, 0], [flame, 1]);
  // six petals round the candle, leaning out, and a round leaf under them
  for (let i = 0; i < 6; i++) {
    const petal = new THREE.ConeGeometry(0.1, 0.32, 4).scale(1, 1, 0.35).rotateX(0.6).translate(0, 0.09, 0.16).rotateY((i / 6) * Math.PI * 2);
    parts.push([petal, 2]);
  }
  parts.push([new THREE.CircleGeometry(0.42, 9).rotateX(-Math.PI / 2).translate(0, 0.005, 0), 3]);
  const flat = parts.map(([g, part]) => {
    const n = g.toNonIndexed();
    g.dispose();
    n.deleteAttribute('uv');
    n.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(n.getAttribute('position').count).fill(part), 1));
    return n;
  });
  const geo = mergeGeometries(flat, false)!;
  for (const f of flat) f.dispose();
  geo.computeVertexNormals();
  return geo;
}

const FLOAT_VERTEX = `
uniform float uTime, uSnow, uY;
attribute vec4 aFloat;      // x, z where it was set on the water, the game time it was set (< 0: none), a seed
attribute float aPart;
varying float vPart, vGlow, vY;
${AIR_FLOW}
#include <fog_pars_vertex>
void main() {
  float a = uTime - aFloat.z;
  float alive = step(0.0, aFloat.z) * step(0.0, a) * step(a, ${FLOAT_LIFE.toFixed(1)});
  float ice = step(0.5, uSnow);
  float grow = smoothstep(0.0, 0.6, a) * (1.0 - smoothstep(${(FLOAT_LIFE - 3).toFixed(1)}, ${FLOAT_LIFE.toFixed(1)}, a)) * alive;
  // on the water the wind drifts it a little round where it was set and it bobs; on the ice it stands
  vec3 wind = airFlow(vec3(aFloat.x, 0.0, aFloat.y) * 0.15, a * 0.25 + aFloat.w * 10.0);
  vec2 drift = (1.0 - ice) * vec2(wind.x, wind.z) * 2.2 * smoothstep(0.0, 8.0, a);
  float bob = (1.0 - ice) * 0.015 * sin(a * 2.1 + aFloat.w * 6.28);
  // the winter's candle has no petals and no leaf, and stands larger on the ice
  float keep = aPart > 1.5 ? 1.0 - ice : 1.0 + ${(WINTER_CANDLE - 1).toFixed(2)} * ice;
  vec3 p = position * grow * keep;
  vY = position.y;
  float turn = aFloat.w * 6.28 + (1.0 - ice) * 0.05 * a;
  p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
  vec3 world = vec3(aFloat.x + drift.x, uY + bob, aFloat.y + drift.y) + p;
  vPart = aPart;
  vGlow = grow;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FLOAT_FRAGMENT = `
uniform vec3 uPetal, uLeaf, uWax, uFlame;
uniform float uLamps;
varying float vPart, vGlow, vY;
#include <fog_pars_fragment>
void main() {
  vec3 col;
  if (vPart > 2.5) col = uLeaf * (0.8 + 0.2 * uLamps * vGlow);
  // the petals lit by the candle from inside: warm gold low in the cup, the petal's own pink at the tips
  else if (vPart > 1.5) col = mix(uFlame * (0.8 + 0.3 * uLamps), uPetal * (0.85 + 0.3 * uLamps), smoothstep(0.02, 0.2, vY)) * vGlow;
  else if (vPart > 0.5) col = uFlame * (1.0 + 0.3 * uLamps) * vGlow;
  else col = mix(uWax, uFlame, 0.35 + 0.35 * uLamps) * vGlow;
  gl_FragColor = vec4(min(col, vec3(1.6)), 1.0);
  #include <fog_fragment>
}`;

export interface FloatLook { petal: V3; leaf: V3; wax: V3; flame: V3 }
/** Pink lotuses with a white candle. */
export const LOTUS: FloatLook = { petal: [0.95, 0.55, 0.62], leaf: [0.2, 0.5, 0.25], wax: [0.92, 0.88, 0.8], flame: [1.0, 0.5, 0.12] };

export interface FloatLights {
  readonly mesh: THREE.InstancedMesh;
  /** Sets one on the water at (x, z) now; the oldest gives way past FLOAT_MAX. */
  place(x: number, z: number): void;
  /** How many burn on the water now. */
  lit(): number;
  /** Shows the mesh only while one burns (no draw call otherwise): call once a frame. */
  update(): void;
  dispose(): void;
}

/** The lights on a water whose surface is at height `y`. */
export function createFloatLights(scene: THREE.Scene, y: number, look: FloatLook = LOTUS): FloatLights {
  const geo = floatGeometry();
  const floats = new Float32Array(FLOAT_MAX * 4);
  for (let i = 0; i < FLOAT_MAX; i++) floats.set([0, 0, -1, i / FLOAT_MAX], i * 4);
  const attr = new THREE.InstancedBufferAttribute(floats, 4);
  attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aFloat', attr);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime, uLamps, uSnow, uY: { value: y },
      uPetal: { value: new THREE.Vector3(...look.petal) }, uLeaf: { value: new THREE.Vector3(...look.leaf) },
      uWax: { value: new THREE.Vector3(...look.wax) }, uFlame: { value: new THREE.Vector3(...look.flame) },
    },
    vertexShader: FLOAT_VERTEX, fragmentShader: FLOAT_FRAGMENT, fog: true, side: THREE.DoubleSide,
  });
  material.name = 'float-lights';
  const mesh = new THREE.InstancedMesh(geo, material, FLOAT_MAX);
  mesh.name = 'float-lights';
  mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.visible = false;
  scene.add(mesh);
  const born = (i: number) => floats[i * 4 + 2];
  const alive = (i: number) => born(i) >= 0 && uTime.value - born(i) <= FLOAT_LIFE;
  return {
    mesh,
    place(x, z) {
      let i = 0;
      for (let j = 0; j < FLOAT_MAX; j++) {
        if (!alive(j)) { i = j; break; }
        if (born(j) < born(i)) i = j;
      }
      floats[i * 4] = x; floats[i * 4 + 1] = z; floats[i * 4 + 2] = uTime.value;
      attr.addUpdateRange(i * 4, 3);
      attr.needsUpdate = true;
      mesh.visible = true;
    },
    lit() { let n = 0; for (let i = 0; i < FLOAT_MAX; i++) if (alive(i)) n++; return n; },
    update() { if (mesh.visible) { let any = false; for (let i = 0; i < FLOAT_MAX && !any; i++) any = alive(i); mesh.visible = any; } },
    dispose() { scene.remove(mesh); geo.dispose(); material.dispose(); mesh.dispose(); },
  };
}
