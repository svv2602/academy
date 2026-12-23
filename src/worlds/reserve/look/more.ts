import * as THREE from 'three';
import { mulberry32 } from '../../../core/util';
import { COLLECT, DAILY_PLACES } from '../collect';
import { LANDS, MYSTERY_SPOTS, YARD_R, type LandId, type Place } from '../layout';
import type { Batch } from './batch';
import { PATH_HALF, SEA, onPath } from './ground';
import { fir, landToward } from './fields';
import { bar, heap, palm, type Block } from './lands';
import { reserved, scatter, type Put } from './places';
import { inTask } from '../../../game/worldtasks/blockers';
import type { WorldTaskShow } from '../../../game/worldtasks/core';

/**
 * The second pass of the reserve's look (the customer 2026-12-20: «мне кажется он мало детализирован»): what the other
 * worlds have and the reserve lacked, in its own simple shapes and in the batches it already draws - the small things
 * along the paths (one batch), two or three more things to look at in every land (into that land's batch: no draw call
 * more), the animals of the lands of docs/worlds/world-6.md (a bear and a boar in the forest, marmots in the steppe, a
 * camel in the desert: one mesh each, breathing) and what drifts in the air of each land (one instanced mesh: leaves,
 * fluff, sand, snow). Nothing here stands on a path, a place of a deed, a find, a mysterious star or a find of the day.
 */

/** m round every find, mysterious star and find of the day that nothing of this pass stands in. */
const FIND_R = 1.6;
const FINDS: readonly Place[] = [...COLLECT.items.map((i) => ({ x: i.x, z: i.z })), ...MYSTERY_SPOTS, ...DAILY_PLACES];

/** Whether (x, z) is free for a thing of radius `r`: off the paths, the reserved places, the finds and the stars. */
function open(x: number, z: number, r = 0.3): boolean {
  if (onPath(x, z, r)) return false;
  if (reserved().some((k) => Math.hypot(x - k.x, z - k.z) < k.r + r)) return false;
  return !FINDS.some((f) => Math.hypot(x - f.x, z - f.z) < FIND_R + r);
}

/** `open`, and off the animals and the big things set by the paths (BEASTS, BY_PATH) too. */
export function free(x: number, z: number, r = 0.3): boolean {
  if (!open(x, z, r)) return false;
  return ![...BEASTS, ...Object.values(BY_PATH)].some((k) => Math.hypot(x - k.x, z - k.z) < k.r + r);
}

/**
 * A place by the path from the yard to land `id` (the customer 2026-12-20, the second pass: «звери и ориентиры крупнее и
 * ближе к тропам»): `d` m along it from the yard's middle, `side` (-1 left, 1 right as she walks out) and at least `off` m
 * off its middle line - farther out, half a metre a step, until a thing of radius `r` stands free.
 */
function byPath(id: Exclude<LandId, 'yard'>, d: number, side: -1 | 1, off: number, r: number): Place & { r: number } {
  const l = LANDS[id], len = Math.hypot(l.x, l.z), ux = l.x / len, uz = l.z / len;
  // farther out first, then a little along the path either way
  for (const dd of [0, 1.5, -1.5, 3, -3, 4.5, -4.5]) for (let o = off; o < off + 5; o += 0.5) {
    const x = ux * (d + dd) - uz * o * side, z = uz * (d + dd) + ux * o * side;
    if (open(x, z, r)) return { x, z, r };
  }
  throw new Error(`no free place by the path to ${id} at ${d} m`);
}

/**
 * The big things of the lands set by the paths (the second pass), each with its radius: in the forest the pile of logs
 * and the bird house, in the steppe two haystacks, on the shore the boat, in the desert the red arch, in the polar land
 * the igloo and the snowman.
 */
export const BY_PATH = {
  logs: byPath('forest', 16.5, -1, 3, 1.3),
  birdhouse: byPath('forest', 27, 1, 2.6, 0.5),
  hay1: byPath('steppe', 25, 1, 3.4, 1.6),
  hay2: byPath('steppe', 28.5, 1, 5.6, 1.3),
  boat: byPath('shore', 24, -1, 3.4, 1.8),
  arch: byPath('desert', 30, 1, 4.6, 2.4),
  igloo: byPath('polar', 25, 1, 4.2, 2.2),
  snowman: byPath('polar', 20, -1, 2.6, 0.8),
};

/**
 * `b` drawing everything `s` times bigger round (cx, cz) and turned `yaw` about it: a shape built at its own size and
 * looking along +z, set bigger and turned.
 */
function bigger(b: Batch, s: number, cx: number, cz: number, yaw = 0): Batch {
  const c = Math.cos(yaw), n = Math.sin(yaw);
  return { add: (g: THREE.BufferGeometry, col: string, x: number, y: number, z: number, rot = 0) => {
    const dx = (x - cx) * s, dz = (z - cz) * s;
    b.add(g.clone().scale(s, s, s), col, cx + dx * c + dz * n, y * s, cz - dx * n + dz * c, rot + yaw);
  } } as Batch;
}

/** The turn (as a yaw of +z) that looks from (x, z) at the nearest point of the path to land `id`. */
export function facePath(x: number, z: number, id: Exclude<LandId, 'yard'>): number {
  const l = LANDS[id], len = Math.hypot(l.x, l.z), t = (x * l.x + z * l.z) / len;
  return Math.atan2((l.x / len) * t - x, (l.z / len) * t - z);
}

/** `scatter` (./places.ts) without the finds, the stars and the finds of the day. */
function spread(seed: number, n: number, middle: Place, maxR: number, minR = 0, margin = 0.3): Put[] {
  return scatter(seed, n * 2, middle, maxR, minR, margin).filter((p) => free(p.x, p.z, margin)).slice(0, n);
}

/** The colours of the small things by the paths, by the land they lie in. */
const WAYSIDE: Record<Exclude<LandId, 'yard'> | 'grass', { stone: string; bloom: readonly string[]; tuft: string }> = {
  grass: { stone: '#a3a197', bloom: ['#f6f0f8', '#f5d74a', '#d98ad0'], tuft: '#7fae5a' },
  forest: { stone: '#8f8d84', bloom: ['#f0f0ff', '#c9a0e8'], tuft: '#4f8a44' },
  steppe: { stone: '#b0a78c', bloom: ['#f5d74a', '#e8e0c0'], tuft: '#b8a858' },
  shore: { stone: '#c4beb0', bloom: ['#f4b9a4', '#e8d9c0'], tuft: '#9ab05a' },
  desert: { stone: '#c8a878', bloom: ['#e8b060'], tuft: '#b89a58' },
  polar: { stone: '#dfe8f0', bloom: ['#ffffff'], tuft: '#c8d8e6' },
};

/** The land (or the grass between) a point is in, by the lands' radii without a margin. */
function landAt(x: number, z: number): Exclude<LandId, 'yard'> | 'grass' {
  for (const id of ['forest', 'steppe', 'shore', 'desert', 'polar'] as const) {
    const l = LANDS[id];
    if (Math.hypot(x - l.x, z - l.z) < l.r) return id;
  }
  return 'grass';
}

/**
 * The small things along the five paths from the yard: a pebble, a tuft or a little flower every metre and a half on
 * either side, just off the trodden earth, coloured by the land they lie in.
 */
export function wayside(b: Batch): void {
  const rnd = mulberry32(2020), pebble = new THREE.DodecahedronGeometry(0.12, 0).scale(1, 0.55, 1);
  const blade = bar([0, 0, 0], [0.03, 0.26, 0], 0.025, 0.004, 3), dot = new THREE.IcosahedronGeometry(0.06, 0);
  for (const id of ['forest', 'steppe', 'shore', 'desert', 'polar'] as const) {
    const l = LANDS[id], len = Math.hypot(l.x, l.z), ux = l.x / len, uz = l.z / len;
    for (let d = YARD_R + 1.5; d < len - 2; d += 1.5) {
      const side = rnd() < 0.5 ? -1 : 1, off = PATH_HALF + 0.35 + rnd() * 0.6;
      const x = ux * d - uz * off * side, z = uz * d + ux * off * side;
      if (!free(x, z, 0.15)) continue;
      const look = WAYSIDE[landAt(x, z)], kind = rnd();
      if (kind < 0.4) b.add(pebble, look.stone, x, 0.04, z, rnd() * 6);
      else if (kind < 0.75) for (let k = 0; k < 4; k++) b.add(blade.clone().rotateY(k * 1.6 + rnd()), look.tuft, x + (rnd() - 0.5) * 0.15, 0, z + (rnd() - 0.5) * 0.15);
      else {
        b.add(bar([0, 0, 0], [0, 0.22, 0], 0.012, 0.01, 3), look.tuft, x, 0, z);
        b.add(dot, look.bloom[Math.floor(rnd() * look.bloom.length)], x, 0.24, z);
      }
    }
  }
}

/** A bush of berries: a round green crown with red berries on it. */
export function berryBush(b: Batch, x: number, z: number, s: number): void {
  b.add(new THREE.IcosahedronGeometry(0.55 * s, 1).scale(1, 0.75, 1), '#4d8a3e', x, 0.4 * s, z);
  b.add(new THREE.IcosahedronGeometry(0.4 * s, 1).scale(1, 0.75, 1), '#5c9a46', x + 0.35 * s, 0.32 * s, z + 0.15 * s);
  const berry = new THREE.IcosahedronGeometry(0.06, 0), rnd = mulberry32(Math.floor(x * 13 + z * 7));
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, up = 0.2 + rnd() * 0.5;
    b.add(berry, i % 3 ? '#d0303a' : '#9a2a5a', x + Math.cos(a) * 0.5 * s, (0.25 + up * 0.5) * s, z + Math.sin(a) * 0.5 * s * 0.9);
  }
}

/** A pile of logs: three below, two above, one on top, their cut ends pale. */
export function logPile(b: Batch, x: number, z: number, rot: number): void {
  const dx = Math.cos(rot), dz = Math.sin(rot), r = 0.2;
  const rows: [number, number][] = [[-2, 0], [0, 0], [2, 0], [-1, 1], [1, 1], [0, 2]];
  for (const [k, row] of rows) {
    const ox = -dz * k * r, oz = dx * k * r, y = r + row * r * 1.72;
    b.add(bar([-dx * 0.9, y, -dz * 0.9], [dx * 0.9, y, dz * 0.9], r, r * 0.95, 7), '#7a5232', x + ox, 0, z + oz);
    b.add(bar([dx * 0.89, y, dz * 0.89], [dx * 0.92, y, dz * 0.92], r * 0.92, r * 0.92, 7), '#d8b47e', x + ox, 0, z + oz);
  }
}

/** The forest: bushes of berries, a pile of logs and a bird house on a pole. */
export function forestMore(b: Batch, block: Block): void {
  const f = LANDS.forest;
  for (const p of spread(301, 6, f, 13.5, 5, 0.8)) berryBush(b, p.x, p.z, p.s);
  const { logs, birdhouse } = BY_PATH;
  logPile(bigger(b, 1.25, logs.x, logs.z), logs.x, logs.z, 0.4);
  block(logs.x, logs.z, 1.2);
  const hx = birdhouse.x, hz = birdhouse.z, hb = bigger(b, 1.3, hx, hz);
  hb.add(bar([0, 0, 0], [0, 2.4, 0], 0.07, 0.06, 6), '#7a5232', hx, 0, hz);
  hb.add(new THREE.BoxGeometry(0.5, 0.55, 0.45), '#c98a4e', hx, 2.6, hz);
  hb.add(new THREE.ConeGeometry(0.46, 0.35, 4).rotateY(Math.PI / 4), '#a0442e', hx, 3.05, hz);
  hb.add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10).rotateX(Math.PI / 2), '#3a2818', hx, 2.65, hz + 0.23);
  block(hx, hz, 0.25);
  // two more bushes of berries right by the path
  for (const [d, side] of [[19.5, 1], [29.5, -1]] as const) { const p = byPath('forest', d, side, 2.2, 0.8); berryBush(b, p.x, p.z, 1.15); }
}

/** A haystack: a rounded heap of hay with a stick out of its top. */
function haystack(b: Batch, x: number, z: number, s: number): void {
  b.add(new THREE.CylinderGeometry(0.9 * s, 1.15 * s, 1.1 * s, 10), '#d9b85a', x, 0.55 * s, z);
  b.add(heap(0.95 * s, 0.9 * s, 1, Math.floor(x * 5), 10), '#e3c468', x, 1.08 * s, z);
  b.add(bar([0, 0, 0], [0.05, 0.6, 0], 0.03, 0.025, 4), '#8a6440', x, 1.85 * s, z);
}

/** The steppe: two haystacks and more sunflowers by the burrows' side. */
export function steppeMore(b: Batch, block: Block): void {
  const { hay1, hay2 } = BY_PATH;
  haystack(b, hay1.x, hay1.z, 1.3);
  haystack(b, hay2.x, hay2.z, 1.05);
  block(hay1.x, hay1.z, 1.5); block(hay2.x, hay2.z, 1.2);
  // a little burrow of the marmots behind them, its bank of earth
  const m = BEASTS.find((k) => k.id === 'marmots')!, bx = m.x - Math.sin(m.yaw) * 0.9, bz = m.z - Math.cos(m.yaw) * 0.9;
  b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 10), '#4a3826', bx, 0.025, bz);
  b.add(new THREE.TorusGeometry(0.5, 0.16, 4, 10).rotateX(Math.PI / 2).scale(1, 0.7, 1), '#b59a62', bx, 0.03, bz);
}

/** The shore: a little wooden pier into the sea and an old boat turned over on the sand. */
export function shoreMore(b: Batch, block: Block): void {
  const a = 4.6, fromR = SEA.r + 0.6, toR = SEA.r - 3.4;
  const ux = Math.cos(a), uz = Math.sin(a), x0 = SEA.x + ux * fromR, z0 = SEA.z + uz * fromR;
  const len = fromR - toR, rot = -Math.atan2(uz, ux);
  for (let i = 0; i <= 8; i++) {
    const d = (i / 8) * len, x = x0 - ux * d, z = z0 - uz * d;
    b.add(new THREE.BoxGeometry(0.22, 0.06, 1.3), i % 2 ? '#b08a5a' : '#a47e50', x, 0.32, z, rot);
  }
  for (const d of [0.4, len / 2, len - 0.2]) for (const s of [-1, 1]) {
    const x = x0 - ux * d - uz * 0.55 * s, z = z0 - uz * d + ux * 0.55 * s;
    b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 6), '#6f4c30', x, 0.2, z);
  }
  const bx = BY_PATH.boat.x, bz = BY_PATH.boat.z;
  b = bigger(b, 1.3, bx, bz, facePath(bx, bz, 'shore'));
  // the hull turned over: red with a white stripe along its side, the keel on top, an oar beside it
  b.add(new THREE.SphereGeometry(0.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.7, 1.05, 0.72), '#b5523a', bx, 0, bz, 0.5);
  b.add(new THREE.SphereGeometry(0.77, 12, 2, 0, Math.PI * 2, Math.PI / 2 - 0.35, 0.2).scale(1.72, 1.06, 0.74), '#f2ece0', bx, 0, bz, 0.5);
  b.add(new THREE.BoxGeometry(2.5, 0.1, 0.1), '#6f4c30', bx, 0.8, bz, 0.5);
  b.add(bar([-0.9, 0.04, 0.95], [0.9, 0.04, 1.25], 0.035, 0.035, 5), '#8a6440', bx, 0, bz);
  b.add(new THREE.BoxGeometry(0.35, 0.03, 0.16), '#8a6440', bx + 0.95, 0.04, bz + 1.26, -0.17);
  block(bx, bz, 1.4);
}

/** A twisted shrub of the sands: a few dark crooked branches with grey-green tufts. */
export function sandShrub(b: Batch, x: number, z: number, seed: number): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 4; i++) {
    const a = rnd() * Math.PI * 2, h = 0.5 + rnd() * 0.4, tx = Math.cos(a) * 0.35, tz = Math.sin(a) * 0.35;
    b.add(bar([0, 0, 0], [tx, h, tz], 0.04, 0.02, 4), '#6a5038', x, 0, z);
    b.add(new THREE.IcosahedronGeometry(0.16, 0), '#9aa878', x + tx, h, z + tz);
  }
}

/** The desert: an arch of red stone, twisted shrubs and dry tumbleweeds. */
export function desertMore(b: Batch, block: Block): void {
  const ax = BY_PATH.arch.x, az = BY_PATH.arch.z, l = LANDS.desert, rot = Math.atan2(l.z, l.x), dx = Math.cos(rot), dz = Math.sin(rot);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.55, 0.75, 2.6, 6), s < 0 ? '#c47a4a' : '#b86e42', ax + dx * 1.5 * s, 1.3, az + dz * 1.5 * s, s);
    block(ax + dx * 1.5 * s, az + dz * 1.5 * s, 0.7);
  }
  b.add(new THREE.TorusGeometry(1.5, 0.5, 5, 9, Math.PI).rotateY(-rot), '#cc8452', ax, 2.5, az);
  for (const p of spread(311, 5, LANDS.desert, 12.5, 4, 0.6)) sandShrub(b, p.x, p.z, Math.floor(p.x * 9 + p.z));
  const weed = new THREE.IcosahedronGeometry(0.32, 0);
  for (const p of spread(313, 3, LANDS.desert, 12, 3, 0.5)) {
    b.add(weed, '#b89a62', p.x, 0.3, p.z, p.rot);
    b.add(weed.clone().scale(0.8, 0.8, 0.8), '#a88a52', p.x, 0.3, p.z, p.rot + 0.7);
  }
}

/** A cluster of ice crystals: pale blue six-sided points leaning out from one place. */
function crystals(b: Batch, x: number, z: number, seed: number): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2, lean = 0.2 + rnd() * 0.35, h = 0.5 + rnd() * 0.8;
    const g = new THREE.ConeGeometry(0.14 + rnd() * 0.06, h, 6).translate(0, h / 2, 0).rotateZ(lean).rotateY(a);
    b.add(g, ['#a8d8f0', '#c4e6f6', '#8fcbe8'][i % 3], x, 0, z);
  }
}

/** The polar land: an igloo, a snowman, clusters of ice crystals and more drifts of snow. */
export function polarMore(b: Batch, block: Block): void {
  const p = LANDS.polar, ix = BY_PATH.igloo.x, iz = BY_PATH.igloo.z, ib = bigger(b, 1.15, ix, iz, facePath(ix, iz, 'polar') + Math.PI / 2);
  ib.add(new THREE.SphereGeometry(1.6, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#e6eef5', ix, 0, iz);
  for (let k = 1; k < 4; k++) ib.add(new THREE.TorusGeometry(1.6 * Math.cos(k * 0.38), 0.03, 3, 18).rotateX(Math.PI / 2), '#c4d4e2', ix, 1.6 * Math.sin(k * 0.38), iz);
  ib.add(new THREE.CylinderGeometry(0.62, 0.62, 0.9, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), '#dfe8f0', ix - 1.6, 0.42, iz - 0.2);
  ib.add(new THREE.CircleGeometry(0.45, 10, 0, Math.PI).rotateY(-Math.PI / 2), '#5a6e82', ix - 2.06, 0.02, iz - 0.2);
  block(ix, iz, 2);
  const sx = BY_PATH.snowman.x, sz = BY_PATH.snowman.z, sb = bigger(b, 1.5, sx, sz, facePath(sx, sz, 'polar'));
  sb.add(new THREE.SphereGeometry(0.5, 10, 8), '#f0f4f8', sx, 0.45, sz);
  sb.add(new THREE.SphereGeometry(0.36, 10, 8), '#f0f4f8', sx, 1.12, sz);
  sb.add(new THREE.SphereGeometry(0.25, 10, 8), '#f0f4f8', sx, 1.58, sz);
  sb.add(new THREE.ConeGeometry(0.05, 0.25, 6).rotateX(Math.PI / 2), '#f08a2a', sx, 1.58, sz + 0.34);
  for (const s of [-1, 1]) sb.add(new THREE.SphereGeometry(0.035, 6, 4), '#222222', sx + s * 0.09, 1.66, sz + 0.22);
  sb.add(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 10), '#3a4a6a', sx, 1.86, sz);
  for (const s of [-1, 1]) sb.add(bar([0, 0, 0], [s * 0.5, 0.25, 0], 0.025, 0.015, 4), '#6a4a2a', sx + s * 0.32, 1.12, sz);
  block(sx, sz, 0.9);
  for (const q of spread(321, 5, p, 12.5, 4, 0.8)) crystals(b, q.x, q.z, Math.floor(q.x * 11 + q.z * 3));
  for (const q of spread(323, 8, p, 13.5, 3, 1)) b.add(heap(0.8 * q.s, 0.35 * q.s, 0.7, Math.floor(q.z * 7), 10).rotateY(q.rot), '#e2ebf3', q.x, 0, q.z);
}

/** One animal: its mesh and how it moves when standing still (breathing, rooting, chewing, standing up). */
interface Beast { mesh: THREE.Mesh; base: THREE.Vector3; move(m: THREE.Mesh, t: number): void }

/** Two black eyes on a head of `r` at (x, y, z), looking along +z. */
function eyes(b: Batch, x: number, y: number, z: number, r: number, gap: number): void {
  for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(r, 6, 4), '#1d1410', x + s * gap, y, z);
}

/** The bear of the forest, sitting by its berries (built along +z). */
function bearShape(b: Batch): void {
  b.add(new THREE.SphereGeometry(0.6, 10, 8).scale(1, 1.15, 0.9), '#7a5232', 0, 0.7, 0);
  b.add(new THREE.SphereGeometry(0.38, 10, 8), '#7a5232', 0, 1.45, 0.12);
  b.add(new THREE.SphereGeometry(0.17, 8, 6).scale(1, 0.8, 1.1), '#c09a6a', 0, 1.38, 0.45);
  b.add(new THREE.SphereGeometry(0.06, 6, 4), '#1d1410', 0, 1.42, 0.6);
  eyes(b, 0, 1.55, 0.42, 0.045, 0.14);
  for (const s of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.12, 8, 6), '#6a4428', s * 0.27, 1.76, 0.05);
    b.add(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 1.4, 1), '#6f4a2c', s * 0.5, 0.75, 0.3);
    b.add(new THREE.SphereGeometry(0.24, 8, 6).scale(1, 0.8, 1.4), '#6f4a2c', s * 0.3, 0.2, 0.45);
  }
  b.add(new THREE.SphereGeometry(0.3, 8, 6).scale(1, 0.9, 1), '#c09a6a', 0, 0.75, 0.42);
}

/** The boar of the forest, rooting the ground (built along +z). */
function boarShape(b: Batch): void {
  b.add(new THREE.SphereGeometry(0.45, 10, 8).scale(1, 0.95, 1.6), '#5a4436', 0, 0.62, 0);
  b.add(new THREE.ConeGeometry(0.3, 0.6, 8).rotateX(Math.PI / 2), '#5a4436', 0, 0.55, 0.85);
  b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8).rotateX(Math.PI / 2), '#c48a8a', 0, 0.5, 1.15);
  eyes(b, 0, 0.72, 0.75, 0.04, 0.16);
  for (const s of [-1, 1]) {
    b.add(new THREE.ConeGeometry(0.1, 0.22, 4).rotateZ(s * 0.4), '#4a3428', s * 0.2, 0.95, 0.55);
    b.add(new THREE.ConeGeometry(0.025, 0.14, 5).rotateX(-0.6), '#f0ead8', s * 0.12, 0.47, 1.02);
    for (const e of [-1, 1]) b.add(new THREE.CylinderGeometry(0.08, 0.06, 0.4, 6), '#3e2e24', s * 0.22, 0.2, e * 0.42);
  }
  for (let i = 0; i < 5; i++) b.add(new THREE.ConeGeometry(0.05, 0.16, 4), '#3a2a20', 0, 1.02 - i * 0.02, 0.35 - i * 0.18);
}

/** The camel of the desert, with two humps (built along +z). */
function camelShape(b: Batch): void {
  b.add(new THREE.SphereGeometry(0.62, 12, 8).scale(1, 0.8, 1.55), '#d0a060', 0, 1.25, 0);
  for (const z of [-0.42, 0.36]) b.add(new THREE.SphereGeometry(0.38, 10, 6).scale(1, 1.05, 1.1), '#c8955a', 0, 1.65, z);
  b.add(bar([0, 1.3, 0.75], [0, 1.65, 1.2], 0.2, 0.15, 8), '#d0a060', 0, 0, 0);
  b.add(bar([0, 1.6, 1.15], [0, 2.05, 1.2], 0.15, 0.13, 8), '#d0a060', 0, 0, 0);
  b.add(new THREE.SphereGeometry(0.22, 10, 6).scale(1, 0.85, 1.55), '#d6a868', 0, 2.1, 1.38);
  b.add(new THREE.SphereGeometry(0.1, 8, 5).scale(1.2, 0.8, 1), '#b88a50', 0, 2.03, 1.66);
  eyes(b, 0, 2.2, 1.42, 0.04, 0.13);
  for (const s of [-1, 1]) {
    b.add(new THREE.ConeGeometry(0.06, 0.14, 4), '#b88a50', s * 0.12, 2.3, 1.22);
    for (const e of [-1, 1]) {
      b.add(bar([0, 0.95, 0], [0, 0.08, 0], 0.11, 0.08, 6), '#c8955a', s * 0.27, 0, e * 0.55);
      b.add(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 7), '#9a7040', s * 0.27, 0.04, e * 0.55 + 0.03);
    }
  }
  b.add(bar([0, 1.25, -0.9], [0, 0.8, -1.05], 0.04, 0.025, 4), '#b88a50', 0, 0, 0);
}

/** Two marmots, standing up by their burrow (built along +z). */
function marmotsShape(b: Batch): void {
  for (const [x, z, s] of [[0, 0, 1], [0.6, -0.3, 0.8]] as const) {
    b.add(new THREE.SphereGeometry(0.18 * s, 8, 6).scale(1, 1.6, 0.9), '#a87e4e', x, 0.28 * s, z);
    b.add(new THREE.SphereGeometry(0.12 * s, 8, 6), '#a87e4e', x, 0.6 * s, z + 0.03);
    b.add(new THREE.SphereGeometry(0.06 * s, 6, 4), '#d8b888', x, 0.57 * s, z + 0.12 * s);
    eyes(b, x, 0.64 * s, z + 0.1 * s, 0.02, 0.06 * s);
    for (const e of [-1, 1]) b.add(new THREE.SphereGeometry(0.04 * s, 6, 4), '#8a623a', x + e * 0.09 * s, 0.38 * s, z + 0.12 * s);
  }
}

/** How much bigger than their shapes the animals stand (the second pass: seen from the path, not only up close). */
const BEAST_SCALE = { bear: 1.5, boar: 1.5, camel: 1.35, marmots: 1.8 } as const;
type BeastId = keyof typeof BEAST_SCALE;
/** Each animal by the path into its land, its radius, looking at the path (the yaw turns +z toward it). */
const beastAt = (id: BeastId, land: Exclude<LandId, 'yard'>, d: number, side: -1 | 1, off: number, r: number) => {
  const p = byPath(land, d, side, off, r);
  return { id, ...p, yaw: facePath(p.x, p.z, land) };
};
/** Where the animals stand and which way they look: by the paths, a few metres off, facing her as she walks by. */
export const BEASTS = [
  beastAt('bear', 'forest', 22, 1, 3.6, 1.2),
  beastAt('boar', 'forest', 27, -1, 3.4, 1.2),
  beastAt('camel', 'desert', 27, -1, 3.8, 1.3),
  beastAt('marmots', 'steppe', 20, -1, 2.6, 0.7),
];

/**
 * The animals of the lands: one mesh each (they are far apart, a land out of the picture costs nothing), in their places
 * for good, each moving a little as it stands: the bear sways, the boar roots, the camel chews, the marmots look round.
 */
export function createBeasts(scene: THREE.Scene, makeBatch: () => Batch, block: Block): { update(time: number): void } {
  const shapes = { bear: bearShape, boar: boarShape, camel: camelShape, marmots: marmotsShape };
  const moves: Record<BeastId, Beast['move']> = {
    bear: (m, t) => { m.rotation.z = Math.sin(t * 0.9) * 0.05; m.scale.y = m.userData.s * (1 + Math.sin(t * 1.6) * 0.015); },
    boar: (m, t) => { m.rotation.x = Math.max(0, Math.sin(t * 1.3)) * 0.12; },
    camel: (m, t) => { m.position.y = Math.abs(Math.sin(t * 2.4)) * 0.015; m.rotation.y = m.userData.yaw + Math.sin(t * 0.3) * 0.15; },
    marmots: (m, t) => { m.rotation.y = m.userData.yaw + Math.sin(t * 0.7) * 0.6; m.scale.y = m.userData.s * (1 + Math.max(0, Math.sin(t * 0.5)) * 0.12); },
  };
  const beasts: Beast[] = BEASTS.map((d) => {
    const b = makeBatch();
    shapes[d.id](b);
    const mesh = b.mesh(`reserve-${d.id}`);
    const k = BEAST_SCALE[d.id];
    mesh.position.set(d.x, 0, d.z); mesh.rotation.y = d.yaw; mesh.userData.yaw = d.yaw; mesh.userData.s = k;
    mesh.scale.setScalar(k);
    scene.add(mesh);
    block(d.x, d.z, d.id === 'marmots' ? 0.5 : 0.8 * k);
    return { mesh, base: mesh.position.clone(), move: moves[d.id] };
  });
  return {
    update(time: number) {
      for (const k of beasts) { k.mesh.position.copy(k.base); k.move(k.mesh, time); }
    },
  };
}

/** What drifts in the air of a land: its colour, how many, how it moves. */
const AIR = {
  forest: { colors: ['#e0902a', '#c8602a', '#9ab83a'], n: 36, kind: 'fall' },
  steppe: { colors: ['#fbf6e8', '#f0e8c8'], n: 40, kind: 'float' },
  desert: { colors: ['#e8c890', '#dcb878'], n: 40, kind: 'blow' },
  polar: { colors: ['#ffffff', '#eef6ff'], n: 60, kind: 'fall' },
} as const;

/**
 * The air of the lands: falling leaves in the forest, fluff of the feather grass over the steppe, sand blowing low over
 * the desert, snow over the polar land - one instanced mesh of tiny flat flakes, each coloured by its land.
 */
export function createAir(scene: THREE.Scene, task: () => TaskPlace | null = () => null): { mesh: THREE.InstancedMesh; update(time: number): void } {
  type Flake = { land: keyof typeof AIR; x: number; z: number; ph: number; sp: number; top: number };
  const rnd = mulberry32(4040), flakes: Flake[] = [];
  for (const land of Object.keys(AIR) as (keyof typeof AIR)[]) {
    const l = LANDS[land];
    for (let i = 0; i < AIR[land].n; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (l.r - 1);
      flakes.push({ land, x: l.x + Math.cos(a) * r, z: l.z + Math.sin(a) * r, ph: rnd() * 100, sp: 0.6 + rnd() * 0.8, top: 2.5 + rnd() * 3 });
    }
  }
  const geo = new THREE.IcosahedronGeometry(0.06, 0).scale(1, 0.3, 1);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), flakes.length);
  mesh.name = 'reserve-air'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  const c = new THREE.Color();
  flakes.forEach((f, i) => { const cs = AIR[f.land].colors; mesh.setColorAt(i, c.set(cs[i % cs.length])); });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  // none drifts over the place of a deed (a task's things are judged by what stands on them, src/game/worldtasks/blockers.ts):
  // a flake there is put away under the ground until it drifts out
  const keep = reserved();
  let open: TaskPlace | null = null;
  const update = (time: number) => {
    // and none over the place of a task open in the world, whatever its height (the CI of 2026-12-20: a leaf on the
    // place of Burmylo's «whose», which stands off every reserved place): every task, by its own place
    open = task();
    flakes.forEach((f, i) => {
      const t = time * f.sp + f.ph, kind = AIR[f.land].kind;
      if (kind === 'fall') {
        const span = f.top, y = span - ((t * (f.land === 'polar' ? 0.35 : 0.25)) % span);
        p.set(f.x + Math.sin(t * 0.9) * 0.6, y, f.z + Math.cos(t * 0.7) * 0.6);
        s.setScalar(f.land === 'forest' ? 1.6 : 0.9);
      } else if (kind === 'float') {
        p.set(f.x + Math.sin(t * 0.21) * 3, 0.8 + f.top * 0.35 + Math.sin(t * 0.6) * 0.5, f.z + Math.cos(t * 0.17) * 3);
        s.setScalar(0.7);
      } else {
        const run = ((t * 1.6) % 10) - 5;
        p.set(f.x + run, 0.1 + Math.abs(Math.sin(t * 2)) * 0.25, f.z + Math.sin(t) * 0.4);
        s.setScalar(0.5);
      }
      if (keep.some((k) => Math.hypot(p.x - k.x, p.z - k.z) < k.r + 0.5) || overTask(open, p)) p.y = -50;
      e.set(t * 1.3, t * 0.7, 0);
      mesh.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  scene.add(mesh);
  return { mesh, update };
}

/**
 * The open grass between the lands (the second pass: «гуще пустые места»): the five gaps between the petals, half way
 * round from one land to the next, as their middle directions (rad from +x round to +z).
 */
export const GAPS: readonly number[] = (() => {
  const a = (['forest', 'steppe', 'shore', 'desert', 'polar'] as const).map((id) => Math.atan2(LANDS[id].z, LANDS[id].x));
  return a.map((x, i) => { const y = a[(i + 1) % a.length], d = Math.atan2(Math.sin(y - x), Math.cos(y - x)); return x + d / 2; });
})();

/** A point `r` m out along the gap's direction `a`, turned `da` rad round. */
export const gapAt = (a: number, r: number, da = 0): Place => ({ x: Math.cos(a + da) * r, z: Math.sin(a + da) * r });

/**
 * The copses of the gaps: three to five trees in each, far out (40-47 m), behind the line from one land's landmark to the
 * next one's (tools/reserve-grey.mjs looks along it), off everything `free` keeps clear. Own low trees of a few faces
 * (`copseTree`), not the forest's kit: twenty of those cost 200k triangles in the picture.
 */
function gapTrees(): { x: number; z: number; s: number; rot: number }[] {
  const rnd = mulberry32(5150), out: { x: number; z: number; s: number; rot: number }[] = [];
  for (const a of GAPS) {
    let n = 0;
    for (let t = 0; t < 60 && n < 5; t++) {
      const p = gapAt(a, 40 + rnd() * 7, (rnd() - 0.5) * 0.36);
      if (!free(p.x, p.z, 1.6) || out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 3.2)) continue;
      out.push({ ...p, s: 0.8 + rnd() * 0.4, rot: rnd() * Math.PI * 2 }); n++;
    }
  }
  return out;
}

/**
 * The small things of the gaps, into the batch of the wayside (no draw call more): an old stump, a fallen log and a
 * ring of white mushrooms in each gap, nearer than its copse.
 */
export function gapThings(b: Batch, block: Block): void {
  const rnd = mulberry32(5160), cap = new THREE.SphereGeometry(0.12, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  gapTrees().forEach((t, i) => {
    // each copse is of the lands it stands between: firs by the forest and the ice, palms by the desert, birches elsewhere
    const land = landToward(Math.atan2(t.z, t.x));
    if (land === 'forest' || land === 'polar') fir(b, t.x, t.z, t.s * (i % 3 ? 1.15 : 0.8), land === 'polar');
    else if (land === 'desert') palm(b, t.x, t.z, 2.8 + t.s * 1.4, t.rot, 0.85, 0.12);
    else copseTree(b, t.x, t.z, t.s, i);
    block(t.x, t.z, 0.5);
  });
  for (const a of GAPS) {
    const at = (r: number, da: number, rad: number): Place | null => {
      for (let t = 0; t < 30; t++) { const p = gapAt(a, r + (rnd() - 0.5) * 6, da + (rnd() - 0.5) * 0.2); if (free(p.x, p.z, rad)) return p; }
      return null;
    };
    const st = at(30, -0.12, 0.6);
    if (st) {
      b.add(new THREE.CylinderGeometry(0.42, 0.52, 0.5, 9), '#7a5232', st.x, 0.25, st.z);
      b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 9), '#d8b47e', st.x, 0.51, st.z);
      for (let k = 0; k < 3; k++) b.add(cap, '#c8603a', st.x + Math.cos(k * 2.1) * 0.55, 0.02, st.z + Math.sin(k * 2.1) * 0.55);
      block(st.x, st.z, 0.5);
    }
    const lg = at(34, 0.14, 1.2);
    if (lg) {
      const r = rnd() * Math.PI, dx = Math.cos(r), dz = Math.sin(r);
      b.add(bar([-dx * 1.1, 0.24, -dz * 1.1], [dx * 1.1, 0.24, dz * 1.1], 0.24, 0.2, 8), '#6f4a2c', lg.x, 0, lg.z);
      b.add(bar([dx * 1.09, 0.24, dz * 1.09], [dx * 1.12, 0.24, dz * 1.12], 0.2, 0.2, 8), '#d8b47e', lg.x, 0, lg.z);
      b.add(new THREE.IcosahedronGeometry(0.18, 0).scale(1, 0.5, 1), '#5c9a46', lg.x + dx * 0.3, 0.46, lg.z + dz * 0.3);
      block(lg.x, lg.z, 1);
    }
    // two thickets nearer the yard: own round bushes, flowers and tufts (the first world's kit cost 100k triangles here)
    for (const [r, da] of [[22, 0.1], [31, -0.05]] as const) {
      const c = at(r, da, 0.5);
      if (!c) continue;
      for (let k = 0; k < 14; k++) {
        const q = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 3.2, x = c.x + Math.cos(q) * d, z = c.z + Math.sin(q) * d;
        if (!free(x, z, 0.3)) continue;
        if (k < 4) {
          const s = 0.7 + rnd() * 0.5;
          b.add(new THREE.IcosahedronGeometry(0.55 * s, 1).scale(1, 0.75, 1), k % 2 ? '#5c9a46' : '#4d8a3e', x, 0.38 * s, z);
          b.add(new THREE.IcosahedronGeometry(0.4 * s, 1).scale(1, 0.75, 1), '#6aa852', x + 0.35 * s, 0.3 * s, z + 0.15 * s);
          block(x, z, 0.4 * s);
        } else if (k < 9) {
          b.add(bar([0, 0, 0], [0, 0.26, 0], 0.012, 0.01, 3), '#5c9a46', x, 0, z);
          b.add(new THREE.IcosahedronGeometry(0.07, 0), ['#f6f0f8', '#f5d74a', '#d98ad0', '#9ac0f0'][k % 4], x, 0.28, z);
        } else for (let m = 0; m < 4; m++) b.add(bar([0, 0, 0], [0.04, 0.3, 0], 0.03, 0.004, 3).rotateY(m * 1.6 + rnd()), '#7fae5a', x + (rnd() - 0.5) * 0.2, 0, z + (rnd() - 0.5) * 0.2);
      }
    }
    const ring = at(24, 0, 1);
    if (ring) for (let k = 0; k < 9; k++) {
      const q = (k / 9) * Math.PI * 2;
      b.add(bar([0, 0, 0], [0, 0.09, 0], 0.025, 0.025, 4), '#f0ead8', ring.x + Math.cos(q) * 0.9, 0, ring.z + Math.sin(q) * 0.9);
      b.add(cap, '#f4efe4', ring.x + Math.cos(q) * 0.9, 0.08, ring.z + Math.sin(q) * 0.9);
    }
  }
}

/** A tree of the copses: a trunk and three round crowns of a few faces, a birch (white trunk) every third. */
function copseTree(b: Batch, x: number, z: number, s: number, i: number): void {
  const birch = i % 3 === 0, rnd = mulberry32(7000 + i), h = (birch ? 3.4 : 2.8) * s;
  b.add(bar([0, 0, 0], [0.1, h, 0.05], 0.2 * s, 0.12 * s, 6), birch ? '#ece8e0' : '#7a5232', x, 0, z);
  const greens = birch ? ['#8ec25a', '#9ccc66', '#7fb24e'] : ['#4f8a44', '#5c9a4a', '#447a3c'];
  for (let k = 0; k < 3; k++) {
    const a = rnd() * Math.PI * 2, r = (k === 0 ? 0 : 0.7) * s, cr = (birch ? 0.95 : 1.3) * s * (k === 0 ? 1.15 : 0.9);
    b.add(new THREE.IcosahedronGeometry(cr, 1).scale(1, birch ? 1.3 : 1, 1), greens[k], x + Math.cos(a) * r, h + (k === 0 ? 0.5 : -0.1) * s, z + Math.sin(a) * r);
  }
}

/** The place of a task open in the world (src/game/worldtasks/blockers.ts inTask): its middle, turn and footprint. */
export type TaskPlace = Pick<WorldTaskShow, 'center' | 'facing' | 'extent'>;
/** m beyond a task's place (and its own margin) that no flake of the air comes nearer than. */
export const AIR_CLEAR = 0.6;
const probe = new THREE.Vector3();
/**
 * Whether a flake at `p` is over the open task's place `t` (or within AIR_CLEAR of it), at any height: it is put away
 * under the ground then. Null - no task open.
 */
export function overTask(t: TaskPlace | null, p: THREE.Vector3): boolean {
  if (!t) return false;
  const wide = { center: t.center, facing: t.facing, extent: { side: t.extent.side + AIR_CLEAR, depth: t.extent.depth + AIR_CLEAR } };
  return inTask(wide, probe.set(p.x, t.center.y, p.z));
}
