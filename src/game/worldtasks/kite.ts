import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng';
import { numberTexture } from '../../core/canvas-text';
import { generate as generatePattern, pattern, type PatternSpec } from '../tasks/pattern';
import { figureOf } from '../tasks/odd';
import type { TaskHooks } from '../taskviews/panel';
import { GEAR_PAINT, choiceShow, type ClockPlace, type WorldChoices, type WorldClockOptions } from './clock';
import { painted } from './parts-mesh';

/**
 * «Хвіст змія» (WORLD-31, docs/worlds/seasons.md «Просьбы жителей», the sky's summer «Повітряні змії»): a kite hangs in
 * the air before the child, its tail a string across the view with the bows of the pattern's row tied on it and one
 * place at its end left bare; three bows lie in a row before it, a tap on one (by its distance on the screen) answers -
 * the right one flies onto the tail, a wrong one rocks and stays. The frame is the gears' (./clock.ts `choiceShow`).
 *
 * The description is the panel's (`tasks/pattern.ts`), every level: 1-3 a row of colours (a bow each), 4 a growing row
 * (knots of one, two, three bows of one colour: how many in the next knot?), 5 two features at once (the colour by one
 * unit, the shape by another: a round, a three-cornered or a square bow). Its hint is the panel's: the units of the row
 * lit one after another (`markUnits`), on level 4 the number of bows over each knot (`showNumbers`).
 *
 * The kite and the tail are one mesh of vertex colours (`kiteGeometry`, `tailGeometry`); a choice is a mesh of its own
 * (it moves and glows), the hint's light one box. Like every show of a task it draws no random numbers.
 */

/** The highest level the show plays: the description's top (5). */
export const KITE_TOP_LEVEL = 5;
/** A task of the show at the child's `level` of «Закономірності». */
export const generateKite = (level: number, rng: Rng): PatternSpec => generatePattern(Math.min(KITE_TOP_LEVEL, Math.max(1, Math.round(level))), rng);

/** The paints of the figures' colours (level 5, `tasks/odd.ts` FIG_COLORS). */
export const FIG_PAINT: Readonly<Record<string, string>> = { red: '#e0473c', blue: '#3b7be0', yellow: '#f0c22a', green: '#3cbf58' };
const KNOT = '#f6f0dc', STRING = '#fdfbf2';

/** m: a bow's half width and half height (a finger's size on a phone: tools/world-pass.mjs MIN_TAP_PX). */
export const BOW = { w: 0.42, h: 0.3 } as const;
const PITCH = 1.0;        // m between two bows on the tail (as the gears on their axle, ./clock.ts)
const KNOT_PITCH = 0.4;   // m between two bows of a knot (level 4), each KNOT_BOW of a bow
const KNOT_BOW = 0.55;
/** m: the widest half of the tail on an upright screen: the frame near enough for the choices to stay big. */
const UPRIGHT_HALF = 2.0;
/** m: the narrowest half of the tail the frame is taken for, lying (as the gears' row, ./clock.ts FRAME_HALF). */
const FRAME_HALF = 5.5;
const GAP = 1.35;         // m between two choices in their row
const FRONT = 1.6;        // m from the tail to the row of choices, toward the child
const TAIL_Y = 1.25;      // m: the tail over the ground
const SAG = 0.25;         // m: how low the middle of the tail hangs
const LABEL = 0.6;        // m: the number over a knot (the hint of level 4)
const KITE_SCALE = 0.8;   // the kite of the show, of `kiteGeometry`'s size
/** Of `kiteGeometry`'s: its height, the height of its cross. */
const KITE_H = 1.25, KITE_CROSS = KITE_H * 0.65;

/** What a place of the tail holds: bows of a paint and a shape. */
export interface Bows { paint: string; shape: 'bow' | 'circle' | 'triangle' | 'square'; n: number }
/** The bows of one value of the description: a colour (levels 1-3), a knot of a colour (4), a figure (5). */
export function bowsOf(v: string, level: number): Bows {
  if (level >= 5) { const f = figureOf(v); return { paint: FIG_PAINT[f.color] ?? '#cccccc', shape: f.shape, n: 1 }; }
  const glyphs = [...v];
  return { paint: GEAR_PAINT[glyphs[0]] ?? '#cccccc', shape: 'bow', n: level === 4 ? glyphs.length : 1 };
}

/** One bow, about its middle, facing +z: a ribbon's two wings and its knot, or a flat figure of level 5 with a knot over it. */
export function bowGeometry(b: Pick<Bows, 'paint' | 'shape'>): THREE.BufferGeometry {
  const { w, h } = BOW, d = 0.05;
  let body: THREE.BufferGeometry;
  if (b.shape === 'bow') {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(-w, h); s.lineTo(-w, -h); s.lineTo(0, 0); s.lineTo(w, -h); s.lineTo(w, h); s.lineTo(0, 0);
    body = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  } else if (b.shape === 'circle') body = new THREE.CylinderGeometry(h * 1.1, h * 1.1, d, 14).rotateX(Math.PI / 2);
  else if (b.shape === 'triangle') body = new THREE.CylinderGeometry(h * 1.35, h * 1.35, d, 3).rotateX(Math.PI / 2).rotateZ(Math.PI);
  else body = new THREE.BoxGeometry(h * 1.9, h * 1.9, d);
  const parts = [painted(body, b.paint), painted(new THREE.SphereGeometry(0.07, 6, 4).translate(0, b.shape === 'bow' ? 0 : h * 1.2, 0.02), KNOT)]
    .map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geo;
}

/** The bows of a place laid side by side about its middle (`n` of them a knot), across +x. */
function bowsGeometry(b: Bows): THREE.BufferGeometry {
  const one = bowGeometry(b);
  if (b.n === 1) return one;
  one.scale(KNOT_BOW, KNOT_BOW, KNOT_BOW);
  const all = Array.from({ length: b.n }, (_, i) => one.clone().translate((i - (b.n - 1) / 2) * KNOT_PITCH, 0, 0));
  const geo = mergeGeometries(all);
  for (const p of [one, ...all]) p.dispose();
  return geo;
}

/** The kite: a diamond of two colours with its cross of sticks, standing up facing +z, its bottom corner at the origin. */
export function kiteGeometry(): THREE.BufferGeometry {
  const W = 0.8, H = KITE_H, d = 0.04, low = KITE_CROSS;
  const half = (side: number, paint: string) => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(side * W, low); s.lineTo(0, H); s.lineTo(0, 0);
    return painted(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), paint);
  };
  const parts = [half(-1, '#e0473c'), half(1, '#f0c22a'),
    painted(new THREE.BoxGeometry(0.04, H, 0.04).translate(0, H / 2, d), '#8a5a33'),
    painted(new THREE.BoxGeometry(2 * W, 0.04, 0.04).translate(0, low, d), '#8a5a33')].map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geo;
}

/** A string between two points, as a thin box (painted, non-indexed: it merges with the bows). */
function stringGeometry(a: THREE.Vector3, b: THREE.Vector3): THREE.BufferGeometry {
  const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
  const geo = painted(new THREE.BoxGeometry(0.025, 0.025, len), STRING);
  geo.lookAt(b.clone().sub(a)); geo.translate(mid.x, mid.y, mid.z);
  return geo.index ? geo.toNonIndexed() : geo;
}

export function showKiteInWorld(scene: THREE.Scene, spec: PatternSpec, at: ClockPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldClockOptions): WorldChoices {
  const { row, options, answer, unit } = spec.body, level = spec.level;
  const group = new THREE.Group();
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), sx = -Math.cos(at.facing), sz = Math.sin(at.facing);
  const yaw = at.facing;
  const widest = level === 4 ? Math.max(...[...row, ...options].map((v) => bowsOf(v, level).n)) : 1;
  const step = level === 4 ? Math.max(PITCH, widest * KNOT_PITCH + 0.35) : PITCH;
  const n = row.length + 1;
  // upright, the tail closer (its half no wider than UPRIGHT_HALF) and its bows smaller in step: one row, as when lying
  const pitch = o.upright ? Math.min(step, UPRIGHT_HALF / ((n - 1) / 2)) : step;
  // a bow a little narrower than its place (as a gear, ./clock.ts); a knot of level 4 as its place narrows
  const small = Math.min(1, level === 4 ? pitch / step : (pitch * 0.48) / BOW.w);
  const along = (i: number) => (i - (n - 1) / 2) * pitch;
  // the tail hangs a little in its middle; local frame: x across the view, z toward the child
  const sag = (u: number) => -SAG * (1 - (2 * u / Math.max(1e-6, (n - 1) * pitch)) ** 2);
  const local = (i: number) => new THREE.Vector3(along(i), TAIL_Y + sag(along(i)), 0);
  const world = (p: THREE.Vector3) => new THREE.Vector3(at.x + sx * p.x - fx * p.z, at.y + p.y, at.z + sz * p.x - fz * p.z);
  // the kite before the start of the tail, its cross a little over the string: no higher than the row's own height over
  // it (over the start of the tail it stood under the stars' bar on a phone, the lead's word of 2026-12-13); the tail
  // hangs from its right corner
  const k = KITE_SCALE * small, KW = 0.8 * k, cross = KITE_CROSS * k;
  // (upright the screen is narrow and tall: the kite over the start of the tail, as it was)
  const kiteAt = o.upright ? new THREE.Vector3(along(0) - 0.3, TAIL_Y + 0.3, -0.1) : new THREE.Vector3(along(0) - pitch * 0.7 - KW, TAIL_Y - cross + 0.1, -0.1);
  const pieces: THREE.BufferGeometry[] = [kiteGeometry().scale(k, k, k).translate(kiteAt.x, kiteAt.y, kiteAt.z)];
  let prev = o.upright ? kiteAt.clone() : new THREE.Vector3(kiteAt.x + KW, kiteAt.y + cross, kiteAt.z);
  for (let i = 0; i < n; i++) {
    const p = local(i);
    pieces.push(stringGeometry(prev, p));
    if (i < row.length) {
      const b = bowsOf(row[i], level);
      pieces.push(bowsGeometry(b).scale(small, small, small).translate(p.x, p.y, p.z));
    }
    prev = p;
  }
  const tailGeo = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  const tailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const tail = new THREE.Mesh(tailGeo, tailMat);
  tail.name = 'kite-tail';
  tail.position.set(at.x, at.y, at.z); tail.rotation.y = yaw + Math.PI;
  group.add(tail);
  // the bare place at the end: a ring of light
  const empty = new THREE.Mesh(new THREE.TorusGeometry(BOW.w * 0.9, 0.035, 6, 20), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }));
  empty.position.copy(world(local(n - 1))); empty.rotation.y = yaw; empty.scale.setScalar(small * Math.max(1, level === 4 ? widest * 0.6 : 1));
  group.add(empty);
  // the hint's light: a soft box over the unit lit
  const lightMat = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.35, depthWrite: false });
  const light = new THREE.Mesh(new THREE.BoxGeometry(1, BOW.h * 2.8, 0.1), lightMat);
  light.rotation.y = yaw; light.visible = false;
  group.add(light);
  const geos = new Map<string, THREE.BufferGeometry>();
  const geoOf = (v: string) => { let g = geos.get(v); if (!g) { g = bowsGeometry(bowsOf(v, level)); geos.set(v, g); } return g; };
  const gap = level === 4 ? Math.max(GAP, widest * KNOT_PITCH + 0.35) : GAP;
  const choices = options.map((v, j) => {
    const m = new THREE.Mesh(geoOf(v), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffe27a', emissiveIntensity: 0, roughness: 0.7 }));
    const off = (j - (options.length - 1) / 2) * gap;
    m.position.set(at.x + sx * off - fx * FRONT, at.y + BOW.h + 0.25, at.z + sz * off - fz * FRONT);
    m.rotation.y = yaw + Math.PI;      // facing the child, as the tail's bows
    m.userData = { v };
    group.add(m);
    return m;
  });
  // the hint of level 4: the number of bows over each knot
  const textures: THREE.Texture[] = [];
  const numbers = row.map((v, i) => {
    const tex = numberTexture(bowsOf(v, level).n);
    if (!tex) return null;
    textures.push(tex);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#d4d4d4', depthTest: false, toneMapped: false, fog: false }));
    s.scale.set(LABEL, LABEL, 1); s.renderOrder = 2; s.visible = false;
    s.position.copy(world(local(i))).setY(at.y + TAIL_Y + sag(along(i)) + BOW.h + 0.45);
    group.add(s);
    return s;
  });
  scene.add(group);
  hooks.prompt(spec.prompt, spec.cond);
  let marking: { t: number } | null = null, flying = false, time = 0;
  // the units the hint lights: the row's unit; on level 5 the longer of its two (the colour's and the shape's); none on
  // level 4 (its hint numbers the knots)
  const per = level >= 5 ? Math.max(...unit.split('/').map((u) => u.length)) : level === 4 ? 1 : unit.length;
  const center = new THREE.Vector3(at.x - fx * FRONT / 2, at.y + 0.8, at.z - fz * FRONT / 2);
  const ends = o.upright ? [] : [world(new THREE.Vector3(-FRAME_HALF, TAIL_Y, 0)), world(new THREE.Vector3(FRAME_HALF, TAIL_Y, 0))];
  return choiceShow(scene, group, 'kite', at, o, hooks, spec, choices, answer, world(local(n - 1)),
    (v) => pattern.answer(spec, null, v as string),
    { markUnits: () => { marking = { t: time }; }, showNumbers: () => { for (const s of numbers) if (s) s.visible = true; } },
    () => { empty.visible = false; flying = true; },
    center, [world(local(0)), world(local(n - 1)), ...ends],
    () => { tailGeo.dispose(); tailMat.dispose(); for (const g of geos.values()) g.dispose(); for (const t of textures) t.dispose(); },
    (t) => {
      time = t;
      // the tail whole: the kite and its tail sway a little in the wind
      if (flying) tail.rotation.z = Math.sin(t * 2) * 0.03;
      const k = marking ? Math.floor((t - marking.t) / 0.8) : -1;
      if (marking && k * per >= row.length) marking = null;
      light.visible = marking !== null && per > 1;
      if (light.visible) {
        const first = k * per, last = Math.min(row.length, first + per) - 1;
        light.position.copy(world(local(first)).add(world(local(last))).multiplyScalar(0.5));
        light.scale.x = (last - first) * pitch + BOW.w * 2.4 * small;
      }
    }, small, () => [
      ...row.map((_, i) => ({ pos: world(local(i)), r: BOW.w * small })),
      // the kite: its top and its left corner seen too (the frame keeps it whole: ./frames.test.ts)
      { pos: world(new THREE.Vector3(kiteAt.x, kiteAt.y + KITE_H * k, kiteAt.z)), r: 0.25 },
      { pos: world(new THREE.Vector3(kiteAt.x - KW, kiteAt.y + cross, kiteAt.z)), r: 0.25 },
    ]);
}
