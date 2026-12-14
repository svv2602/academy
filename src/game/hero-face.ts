/**
 * Her make-up on the face (the customer 2026-12-10: «пудру, румяна», «добавь еще тени, помада»): the lips, the eyelids
 * and the cheeks painted into the body's part of her atlas, in the canvas her dress and hair are painted in
 * (./hero.ts tintOf). No mesh, no draw call, no file.
 *
 * A place is an ellipsoid of her rest pose, in the model's metres (y up, the face looks along +z), measured on
 * hero-new/child.glb: the atlas is Tripo's and scattered, so the texels are found by where their triangle stands on her.
 * Only skin is painted: her eyes, lashes and brows stay. Her mouth is only the line of a smile, so the lips are a shape
 * of their own drawn around it (`lipOff`): the customer wants them full, not a tinted line (2026-12-14).
 */
import * as THREE from 'three';
import type { Face, FaceSlot } from './wardrobe';

export interface Ellipsoid { c: readonly [number, number, number]; r: readonly [number, number, number] }

const Z = 0.1, DEEP = 0.09;   // the front of the face, and how deep a place reaches from it: never the nape
export const FACE_ZONES: Readonly<Record<FaceSlot, readonly Ellipsoid[]>> = {
  lips: [{ c: [0.003, 0.697, Z], r: [0.028, 0.016, DEEP] }],   // the box round the lips; their shape is `lipOff`
  shadow: [{ c: [-0.058, 0.789, Z], r: [0.038, 0.0175, DEEP] }, { c: [0.063, 0.789, Z], r: [0.038, 0.0175, DEEP] }],
  blush: [{ c: [-0.072, 0.722, Z], r: [0.028, 0.022, DEEP] }, { c: [0.077, 0.722, Z], r: [0.028, 0.022, DEEP] }],
};
/** How much of the colour a place takes at its middle. */
const STRENGTH: Readonly<Record<FaceSlot, number>> = { lips: 0.95, shadow: 0.92, blush: 0.9 };
/** Inside this part of an ellipsoid the colour is whole, then it fades to nothing at its edge. */
const SOFT: Readonly<Record<FaceSlot, number>> = { lips: 0.7, shadow: 0.55, blush: 0.3 };

/** Her smile, measured on the model: the line's lowest point and its rise to the sides; the lips' half width and heights. */
const SMILE = { x: 0.003, y: 0.6932, rise: 0.009, span: 0.028 }, LIPS = { half: 0.025, up: 0.0108, low: 0.01 };

/** 0 on the line of her smile, 1 at the edge of her lips and above 1 outside: a bow above the line, a fuller lip below. */
export function lipOff(x: number, y: number): number {
  const u = (x - SMILE.x) / LIPS.half;
  if (Math.abs(u) >= 1) return 2;
  const line = SMILE.y + SMILE.rise * ((x - SMILE.x) / SMILE.span) ** 2;
  const tall = y > line
    ? LIPS.up * (1 - u * u) ** 0.5 * (1 - 0.3 * Math.exp(-((u / 0.2) ** 2)))   // the dip in the middle of the upper lip
    : LIPS.low * (1 - u * u) ** 0.6;
  return Math.abs(y - line) / tall;
}

/** The texels of a place and how much of the colour each takes (0-1). */
export interface FaceTexels { texels: Uint32Array; amount: Float32Array }

/**
 * The texels of the body's triangles that lie in the ellipsoids of `slot`, in a `w`×`h` atlas. `pos` - three numbers a
 * vertex in the rest pose; `part` - the part of each vertex (0 is the body).
 */
export function faceTexels(uv: ArrayLike<number>, pos: ArrayLike<number>, part: ArrayLike<number>, index: ArrayLike<number>, slot: FaceSlot, w: number, h: number, zones: readonly Ellipsoid[] = FACE_ZONES[slot]): FaceTexels {
  const found = new Map<number, number>();
  /** 0 at an ellipsoid's middle, 1 at its edge. */
  const off = (x: number, y: number, z: number) => slot === 'lips'
    ? (Math.abs(z - Z) < DEEP ? lipOff(x, y) : 2)
    : Math.min(...zones.map(({ c, r }) => Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2])));
  const reach = Math.max(...zones.flatMap((e) => [e.r[0], e.r[1]]));
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    if (Math.round(part[a]) !== 0) continue;
    if (zones.every((e) => [a, b, c].every((v) => Math.abs(pos[3 * v + 1] - e.c[1]) > 2 * reach || Math.abs(pos[3 * v] - e.c[0]) > 2 * reach))) continue;
    const ax = uv[2 * a] * w, ay = uv[2 * a + 1] * h, bx = uv[2 * b] * w, by = uv[2 * b + 1] * h, cx = uv[2 * c] * w, cy = uv[2 * c + 1] * h;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      let u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
      let v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
      let s = 1 - u - v;
      // a texel around the triangle too, so a sampled edge shows no line of the bare skin
      const edge = -1.5 / Math.sqrt(Math.abs(area));
      if (u < edge || v < edge || s < edge) continue;
      u = Math.max(0, u); v = Math.max(0, v); s = Math.max(0, s);
      const k = u + v + s;
      const at = (i: number) => (u * pos[3 * a + i] + v * pos[3 * b + i] + s * pos[3 * c + i]) / k;
      const d = off(at(0), at(1), at(2));
      if (d >= 1) continue;
      const fade = Math.min(1, (1 - d) / (1 - SOFT[slot])), amount = fade * fade * (3 - 2 * fade), i = y * w + x;
      if (amount > (found.get(i) ?? 0)) found.set(i, amount);
    }
  }
  return { texels: Uint32Array.from(found.keys()), amount: Float32Array.from(found.values()) };
}

/**
 * Paints the colour `hex` over the skin of a place in `rgba` (over what is there: blush and powder stack), keeping the
 * shading of the atlas as loaded (`orig`). Eyes, lashes and brows are not skin: dark or without colour.
 */
export function paintFace(rgba: Uint8ClampedArray, orig: ArrayLike<number>, place: FaceTexels, slot: FaceSlot, hex: string): void {
  const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  const skin: number[] = [];
  let sum = 0;
  for (let k = 0; k < place.texels.length; k++) {
    const i = place.texels[k];
    col.setRGB(orig[4 * i] / 255, orig[4 * i + 1] / 255, orig[4 * i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    if (hsl.l > 0.42 && hsl.l < 0.9 && hsl.s > 0.25 && (hsl.h < 0.11 || hsl.h > 0.93)) { skin.push(k); sum += hsl.l; }
  }
  const mean = skin.length ? sum / skin.length : 0.6;
  const to = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  for (const k of skin) {
    const i = place.texels[k], a = place.amount[k] * STRENGTH[slot];
    const light = (0.3 * orig[4 * i] + 0.59 * orig[4 * i + 1] + 0.11 * orig[4 * i + 2]) / 255;
    const shade = Math.min(1.15, Math.max(0.75, light / mean));
    for (let c = 0; c < 3; c++) rgba[4 * i + c] = rgba[4 * i + c] * (1 - a) + Math.min(255, to[c] * shade) * a;
  }
}

/** The places of a face in the order they are painted. */
export const facePainted = (face: Face): [FaceSlot, string][] =>
  (['blush', 'shadow', 'lips'] as const).flatMap((slot) => (face[slot] ? [[slot, face[slot]!] as [FaceSlot, string]] : []));
