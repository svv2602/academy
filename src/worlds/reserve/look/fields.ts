import * as THREE from 'three';
import { mulberry32, vnoise } from '../../../core/util';
import { tuftParts, type TuftLook } from '../../../game/meadow/meadow';
import { isWinter } from '../../../game/season';
import { HOMES, LANDS, LAND_IDS, RADIUS, YARD_R, type LandId, type Place } from '../layout';
import { Batch } from './batch';
import { SEA, POOL, onPath } from './ground';
import { bar, heap, palm, type Block } from './lands';
import { berryBush, free, logPile, overTask, sandShrub, type TaskPlace } from './more';
import { reserved } from './places';

/**
 * The fields between the lands (the audit of 2026-12-23: the lands are rich, the ways between the friends bare): groups
 * of small things along the straight ways from friend to friend, the first world's grass and flowers round the heroine,
 * and beyond the edge hills and the groves of the nearest land. All of the world's own simple shapes.
 */

/** The ways a child runs: from friend to neighbouring friend, straight over the grass. */
export const WAYS: readonly (readonly [string, string])[] = [
  ['burmylo', 'leleka'], ['leleka', 'shustriachka'], ['shustriachka', 'povilna'], ['povilna', 'kovzanchyk'], ['kovzanchyk', 'burmylo'],
];
/** What the things of a group are of. */
export type Theme = 'forest' | 'steppe' | 'shore' | 'desert' | 'polar' | 'meadow';
/** The theme of the friend's land at each end of a way. */
const HOME_THEME: Record<string, Theme> = { burmylo: 'forest', leleka: 'shore', shustriachka: 'steppe', povilna: 'desert', kovzanchyk: 'polar' };

export interface Group extends Place { theme: Theme; way: number; seed: number }

/** m: a group's middle off the straight way (the way itself stays open), and from the next group. */
export const OFF_WAY = 2.6;
const APART = 3.6;
/** The barer ways (the audit): desert to polar land, and the steppe to the desert. */
const STEP = [4.4, 4.4, 3.4, 3, 4.4];

/** m from (x, z) to the straight way `i`. */
export function toWay(x: number, z: number, i: number): number {
  const a = HOMES[WAYS[i][0]], b = HOMES[WAYS[i][1]], dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

/** Whether (x, z) lies in the fields: out of the yard and not deep in a land (their places of deeds are there). */
function inFields(x: number, z: number): boolean {
  if (Math.hypot(x, z) < YARD_R + 1.5) return false;
  return !LAND_IDS.some((id) => id !== 'yard' && Math.hypot(x - LANDS[id].x, z - LANDS[id].z) < LANDS[id].r - 4);
}

/** The groups of the ways: the same every time. */
export function wayGroups(): Group[] {
  const rnd = mulberry32(2323), out: Group[] = [];
  WAYS.forEach(([from, to], way) => {
    const a = HOMES[from], b = HOMES[to], len = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    let side = 1;
    for (let d = 4; d < len - 3; d += STEP[way]) {
      side = -side;
      for (let t = 0; t < 12; t++) {
        const s = t < 6 ? side : -side, off = OFF_WAY + rnd() * 2.2, along = d + (rnd() - 0.5) * 2;
        const x = a.x + ux * along - uz * off * s, z = a.z + uz * along + ux * off * s;
        if (!inFields(x, z) || !free(x, z, 1.1) || WAYS.some((_, i) => toWay(x, z, i) < OFF_WAY)) continue;
        if (out.some((g) => Math.hypot(g.x - x, g.z - z) < APART)) continue;
        const k = along / len + (rnd() - 0.5) * 0.2;
        out.push({ x, z, way, seed: Math.floor(rnd() * 1e6), theme: k < 0.34 ? HOME_THEME[from] : k > 0.66 ? HOME_THEME[to] : 'meadow' });
        break;
      }
    }
  });
  return out;
}

const ball = (r: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
const capGeo = (r: number) => new THREE.SphereGeometry(r, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
/** A tiny round thing: eight faces, not told apart from twenty at its size. */
const bit = (r: number) => new THREE.OctahedronGeometry(r, 0);
/** A thin stalk, open at its ends. */
const stalk = (h: number, r: number) => new THREE.CylinderGeometry(r * 0.8, r, h, 3, 1, true).translate(0, h / 2, 0);

/** A red mushroom with white dots. */
function mushroom(b: Batch, x: number, z: number, s: number): void {
  b.add(new THREE.CylinderGeometry(0.07 * s, 0.09 * s, 0.3 * s, 5, 1, true), '#f0ead8', x, 0.15 * s, z);
  b.add(capGeo(0.24 * s), '#d0452f', x, 0.27 * s, z);
  for (let i = 0; i < 4; i++) b.add(bit(0.04 * s), '#fff6ea', x + Math.cos(i * 1.7) * 0.15 * s, 0.45 * s, z + Math.sin(i * 1.7) * 0.15 * s);
}

/** A stump with its pale cut. */
function stump(b: Batch, x: number, z: number, s: number): void {
  b.add(new THREE.CylinderGeometry(0.34 * s, 0.44 * s, 0.45 * s, 9), '#7a5232', x, 0.22 * s, z);
  b.add(new THREE.CylinderGeometry(0.33 * s, 0.33 * s, 0.03, 9), '#d8b47e', x, 0.45 * s, z);
}

/** A boulder with two small stones by it, `top` a patch on it (moss, snow) or none. */
function boulder(b: Batch, x: number, z: number, s: number, stone: string, top: string | null, rot: number): void {
  const g = new THREE.DodecahedronGeometry(0.45 * s, 0).scale(1.2, 0.75, 1);
  b.add(g, stone, x, 0.24 * s, z, rot);
  b.add(g.clone().scale(0.45, 0.5, 0.45), stone, x + 0.65 * s, 0.1 * s, z + 0.2 * s, rot + 1);
  b.add(g.clone().scale(0.3, 0.35, 0.3), stone, x - 0.45 * s, 0.07 * s, z + 0.5 * s, rot + 2);
  if (top) b.add(ball(0.3 * s).scale(1.2, 0.35, 1), top, x - 0.05, 0.52 * s, z, rot);
}

/** A bed of flowers: little stems with round heads of the colours given. */
function flowerBed(b: Batch, x: number, z: number, colors: readonly string[], rnd: () => number, n = 9): void {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.9, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = 0.22 + rnd() * 0.16;
    b.add(stalk(h, 0.014), '#5c9a46', px, 0, pz);
    b.add(bit(0.095).scale(1, 0.6, 1), colors[i % colors.length], px, h, pz);
    if (i % 3 === 0) b.add(bit(0.15).scale(1.3, 0.3, 0.8), '#69a84c', px, 0.04, pz, a);
  }
}

/** A sunflower: a stalk with a brown middle in yellow. */
function sunflower(b: Batch, x: number, z: number, h: number): void {
  b.add(bar([0, 0, 0], [0, h, 0], 0.03, 0.022, 4), '#6f9a3e', x, 0, z);
  b.add(ball(0.2).scale(1, 1, 0.35), '#f5c93a', x, h, z);
  b.add(ball(0.1).scale(1, 1, 0.5), '#7a5230', x, h, z + 0.07);
}

/** A tree of the horizon and the gaps: a fir of three cones, `snow` - its tops white. */
export function fir(b: Batch, x: number, z: number, s: number, snow = false): void {
  b.add(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 0.8 * s, 5), '#6f4a2c', x, 0.4 * s, z);
  const greens = ['#3f7440', '#488048', '#528c50'];
  for (let k = 0; k < 3; k++)
    b.add(new THREE.ConeGeometry((1.35 - k * 0.33) * s, 1.5 * s, 7), snow && k === 2 ? '#dfe9f0' : greens[k], x, (1.35 + k * 0.85) * s, z);
}

/** The things of one group: what stands there is by its theme; `block` for the big one. */
export function groupThings(b: Batch, block: Block, g: Group): void {
  const rnd = mulberry32(g.seed), { x, z } = g;
  const near = (d: number): [number, number] => { const a = rnd() * Math.PI * 2; return [x + Math.cos(a) * d, z + Math.sin(a) * d]; };
  const big = Math.floor(rnd() * 3), s = 0.85 + rnd() * 0.35, rot = rnd() * Math.PI * 2;
  if (g.theme === 'forest') {
    if (big === 0) { stump(b, x, z, 1.2 * s); block(x, z, 0.5); } else if (big === 1) { berryBush(b, x, z, 1.1 * s); block(x, z, 0.55); } else { logPile(b, x, z, rot); block(x, z, 0.9); }
    for (let i = 0; i < 3; i++) mushroom(b, ...near(0.9 + rnd() * 0.5), 0.8 + rnd() * 0.6);
    fir(b, ...near(1.6), 0.45 + rnd() * 0.15);
  } else if (g.theme === 'steppe') {
    if (big === 0) { boulder(b, x, z, s, '#b0a78c', null, rot); block(x, z, 0.55); }
    else for (let i = 0; i < 4; i++) sunflower(b, x + (i - 1.5) * 0.35, z + (rnd() - 0.5) * 0.4, 0.8 + rnd() * 0.5);
    flowerBed(b, ...near(1.2), ['#f5d74a', '#f6f0f8'], rnd);
    b.add(heap(0.55, 0.45, 1, g.seed, 9), '#e3c468', ...xz(near(1.4)));
  } else if (g.theme === 'shore') {
    if (big === 2) { b.add(bar([-0.9, 0.16, 0], [0.9, 0.2, 0.15], 0.16, 0.12, 7), '#b3a590', x, 0, z, rot); block(x, z, 0.6); }
    else { boulder(b, x, z, s, '#c4beb0', null, rot); block(x, z, 0.55); }
    for (let i = 0; i < 5; i++) b.add(capGeo(0.11).scale(1, 0.55, 1.1), i % 2 ? '#f4b9a4' : '#fbeee0', ...xz(near(0.8 + rnd())), rnd() * 6);
    const [rx, rz] = near(1.3);
    for (let i = 0; i < 6; i++) b.add(bar([0, 0, 0], [(rnd() - 0.5) * 0.2, 0.6 + rnd() * 0.4, (rnd() - 0.5) * 0.2], 0.025, 0.006, 3), '#9ab05a', rx + (rnd() - 0.5) * 0.4, 0, rz + (rnd() - 0.5) * 0.4);
  } else if (g.theme === 'desert') {
    if (big === 2) { sandShrub(b, x, z, g.seed); b.add(ball(0.32), '#b89a62', ...xz(near(1), 0.3), rot); }
    else { boulder(b, x, z, 1.15 * s, big ? '#c47a4a' : '#c8a878', null, rot); block(x, z, 0.6); }
    sandShrub(b, ...near(1.3), g.seed + 1);
    for (let i = 0; i < 4; i++) b.add(ball(0.09).scale(1, 0.6, 1), '#d8b080', ...xz(near(0.7 + rnd()), 0.04), rnd() * 6);
  } else if (g.theme === 'polar') {
    if (big === 0) { boulder(b, x, z, 1.1 * s, '#9fb0c0', '#eef4fa', rot); block(x, z, 0.6); }
    else { fir(b, x, z, 0.6 + rnd() * 0.2, true); block(x, z, 0.35); }
    for (let i = 0; i < 2; i++) b.add(heap(0.6 + rnd() * 0.3, 0.22, 0.75, g.seed + i, 9), '#e2ebf3', ...xz(near(1.2 + rnd() * 0.5)), rnd() * 6);
    const [ix, iz] = near(1);
    for (let i = 0; i < 4; i++) {
      const h = 0.35 + rnd() * 0.5;
      b.add(new THREE.ConeGeometry(0.1, h, 6).translate(0, h / 2, 0).rotateZ(0.25 + rnd() * 0.25).rotateY(i * 1.6), i % 2 ? '#a8d8f0' : '#8fcbe8', ix, 0, iz);
    }
  } else {
    if (big === 0) { stump(b, x, z, s); block(x, z, 0.45); }
    else if (big === 1) { boulder(b, x, z, s, '#a3a197', '#6f9e4a', rot); block(x, z, 0.55); }
    else { berryBush(b, x, z, s); block(x, z, 0.5); }
    flowerBed(b, ...near(1.3), [['#f6f0f8', '#f5d74a'], ['#d98ad0', '#f6f0f8'], ['#9ac0f0', '#f5d74a']][g.seed % 3], rnd, 8);
    for (let i = 0; i < 2; i++) mushroom(b, ...near(0.8 + rnd() * 0.5), 0.7 + rnd() * 0.4);
  }
}
/** The spread of a `near` place as Batch.add takes it: x, y, z. */
const xz = ([x, z]: [number, number], y = 0): [number, number, number] => [x, y, z];

/** m: hills and groves stand this far from the yard's middle - beyond where she walks. */
export const HILLS_FROM = RADIUS + 16, GROVES_FROM = RADIUS + 4;
const HILL: Record<Exclude<LandId, 'yard'>, readonly string[]> = {
  forest: ['#5f9450', '#6fa258'], steppe: ['#cdbb6c', '#d8c87a'], shore: ['#9cbf78', '#b4cc86'], desert: ['#e2bd78', '#d8ac6a'], polar: ['#c2d4e2', '#d2e0ea'],
};
const bearing = (p: Place) => Math.atan2(p.z, p.x);
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** The land whose side of the world the bearing `a` looks to. */
export function landToward(a: number): Exclude<LandId, 'yard'> {
  const ids = LAND_IDS.filter((id) => id !== 'yard') as Exclude<LandId, 'yard'>[];
  return ids.reduce((best, id) => (turn(a, bearing(LANDS[id])) < turn(a, bearing(LANDS[best])) ? id : best));
}
/** Whether the bearing `a` looks over the sea: no hill and no tree stands there. */
const overSea = (a: number) => turn(a, bearing(SEA)) < 0.2;

/** The hills and the groves round the edge, one batch a quarter of the round (the quarter behind her is not drawn). */
export function horizon(): Batch[] {
  const quarters = [new Batch(), new Batch(), new Batch(), new Batch()], rnd = mulberry32(8181);
  const at = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
  const of = (a: number) => quarters[Math.floor(((a / (Math.PI * 2) + 1) % 1) * 4) % 4];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.12;
    if (overSea(a)) continue;
    const land = landToward(a), r = HILLS_FROM + rnd() * 8, [x, z] = at(a, r), w = 8 + rnd() * 6, h = (land === 'desert' || land === 'steppe' ? 2.4 : 3.6) + rnd() * 3.2;
    of(a).add(heap(w, h, 0.7, 500 + i, 11).rotateY(Math.PI / 2 - a), HILL[land][i % 2], x, -0.2, z);
  }
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    if (overSea(a)) continue;
    const land = landToward(a), b = of(a), n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const [x, z] = at(a + (rnd() - 0.5) * 0.16, GROVES_FROM + rnd() * 9), s = 0.9 + rnd() * 0.8;
      if (land === 'forest') fir(b, x, z, s * 1.2);
      else if (land === 'polar') fir(b, x, z, s, true);
      else if (land === 'desert') { if (k === 0) palm(b, x, z, 3.2 + rnd() * 2.2, rnd() * 6, 0.9, 0.1); else b.add(heap(1.2 * s, 0.7 * s, 0.8, i * 7 + k, 8), '#e6c685', x, 0, z); }
      else if (land === 'steppe') { if (k === 0) fir(b, x, z, s * 0.7); else b.add(ball(0.9 * s).scale(1.2, 0.7, 1), k % 2 ? '#a9b25a' : '#98a850', x, 0.5 * s, z); }
      else { b.add(new THREE.CylinderGeometry(0.1, 0.16, 1.6 * s, 5), '#8a6a48', x, 0.8 * s, z); b.add(ball(0.9 * s).scale(1, 1.3, 1), k % 2 ? '#7fae5a' : '#8ec26a', x, 2.3 * s, z); }
    }
  }
  return quarters;
}

/** m round the heroine that the grass and the flowers grow in, and over which they shrink away at its edge. */
export const GRASS_R = 24;
const FADE = 6;
/** How far she goes before the pools are filled again. */
const REFILL = 1.5;

/** A place of the grass: its tint over the blades' own colours. */
export interface Tuft extends Place { s: number; rot: number; tint: readonly [number, number, number] }
/** The tint over the green blades by the ground under them, and how thick the grass grows there (0..1). */
const GRASS: Record<LandId | 'grass', { tint: readonly [number, number, number]; thick: number; flowers: number }> = {
  grass: { tint: [1, 1, 1], thick: 1, flowers: 1 }, yard: { tint: [1, 1, 1], thick: 0, flowers: 0 },
  forest: { tint: [0.65, 0.82, 0.7], thick: 0.6, flowers: 0.35 }, steppe: { tint: [1.5, 1.08, 0.6], thick: 0.55, flowers: 0.5 },
  shore: { tint: [1.45, 1.15, 0.85], thick: 0.18, flowers: 0 }, desert: { tint: [1.6, 1.05, 0.6], thick: 0.12, flowers: 0 },
  polar: { tint: [1, 1, 1], thick: 0, flowers: 0 },
};
const landUnder = (x: number, z: number): LandId | 'grass' => {
  const ragged = (vnoise(x * 0.32, z * 0.32) - 0.5) * 3.2;
  return LAND_IDS.find((id) => Math.hypot(x - LANDS[id].x, z - LANDS[id].z) + ragged < LANDS[id].r) ?? 'grass';
};

/** All the places of the grass and of the flowers of the reserve (the pools show those near her). */
export function meadowPlaces(): { tufts: Tuft[]; flowers: Tuft[] } {
  const rnd = mulberry32(9090), tufts: Tuft[] = [], flowers: Tuft[] = [];
  const keep = reserved(false);
  const bare = (x: number, z: number, r: number) => onPath(x, z, r) || keep.some((k) => Math.hypot(x - k.x, z - k.z) < Math.min(k.r, 2.5))
    || Math.hypot(x - SEA.x, z - SEA.z) < SEA.r + 1.5 || Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 0.8;
  const STEP_M = 1.14, R = RADIUS + 6;
  for (let gx = -R; gx < R; gx += STEP_M) for (let gz = -R; gz < R; gz += STEP_M) {
    const x = gx + rnd() * STEP_M, z = gz + rnd() * STEP_M, pick = rnd(), bloom = rnd(), s = 0.7 + rnd() * 0.8, rot = rnd() * 6.28, light = 0.9 + rnd() * 0.2;
    if (Math.hypot(x, z) > R || bare(x, z, 0.25)) continue;
    const look = GRASS[landUnder(x, z)], patch = vnoise(x * 0.3, z * 0.3);
    if (pick < look.thick * (patch > 0.35 ? 0.95 : 0.35)) tufts.push({ x, z, s, rot, tint: [look.tint[0] * light, look.tint[1] * light, look.tint[2] * light] });
    // flowers in patches of their own
    if (bloom < look.flowers * (vnoise(x * 0.17 + 30, z * 0.17) > 0.55 ? 0.3 : 0.03) && !bare(x + 0.4, z - 0.3, 0.25)) flowers.push({ x: x + 0.4, z: z - 0.3, s: 0.8 + (s - 0.7) * 0.6, rot, tint: [1, 1, 1] });
  }
  return { tufts, flowers };
}

/** A clump of three little flowers, white, yellow and pink, its colours in its vertices. */
function clump(): THREE.BufferGeometry {
  const b = new Batch(), heads = ['#ffffff', '#ffd84a', '#f29ac8'];
  heads.forEach((c, i) => {
    const a = i * 2.3, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, h = 0.2 + i * 0.05;
    b.add(new THREE.CylinderGeometry(0.008, 0.01, h, 3, 1, true).translate(0, h / 2, 0), '#5c9a46', x, 0, z);
    b.add(new THREE.OctahedronGeometry(0.08).scale(1, 0.45, 1), c, x, h, z);
  });
  return b.geometry();
}

/** The tufts in the winter: short dry grass out of the snow (the first world's, src/worlds/fairy/scenery.ts FROST). */
const FROSTED: TuftLook = { base: '#8a9e8c', tip: '#d3dcd4', height: [0.1, 0.12], hue: [0.3, 0.05], sat: 0.08, light: [0.88, 0.1] };

/** Most tufts and clumps drawn at once. */
export const TUFT_CAP = 900, FLOWER_CAP = 170;

export interface Meadow {
  /** Fills the pools round `at`; none on the place of the open `task`. */
  update(at: Place | null, task: TaskPlace | null): void;
  meshes: readonly THREE.InstancedMesh[];
}

/** The grass and the flowers: two instanced meshes, refilled with the places near her. Two draw calls, no shadows. */
export function createMeadow(scene: THREE.Scene): Meadow {
  const places = meadowPlaces(), winter = isWinter();
  const { geo, mat } = tuftParts(winter ? FROSTED : {}, mulberry32(11));
  const make = (name: string, g: THREE.BufferGeometry, m: THREE.Material, cap: number) => {
    const mesh = new THREE.InstancedMesh(g, m, cap);
    mesh.name = name; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(mesh);
    return mesh;
  };
  const grass = make('reserve-meadow-grass', geo, mat, TUFT_CAP);
  grass.userData.noSnow = winter;   // the frost is in their own colours
  const blooms = make('reserve-meadow-flowers', clump(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), FLOWER_CAP);
  blooms.visible = !winter;

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const fill = (mesh: THREE.InstancedMesh, list: Tuft[], at: Place, task: TaskPlace | null) => {
    let n = 0;
    for (const t of list) {
      const d = Math.hypot(t.x - at.x, t.z - at.z);
      if (d > GRASS_R || overTask(task, p.set(t.x, task?.center.y ?? 0, t.z))) continue;
      const k = t.s * Math.min(1, (GRASS_R - d) / FADE);
      mesh.setMatrixAt(n, m4.compose(p.set(t.x, -0.03, t.z), q.setFromAxisAngle(up, t.rot), s.setScalar(k)));
      mesh.setColorAt(n, c.setRGB(...t.tint));
      if (++n === mesh.instanceMatrix.count) break;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  let last: Place | null = null, hadTask: TaskPlace | null = null;
  return {
    meshes: [grass, blooms],
    update(at, task) {
      if (!at || (last && task === hadTask && Math.hypot(at.x - last.x, at.z - last.z) < REFILL)) return;
      last = { x: at.x, z: at.z }; hadTask = task;
      fill(grass, places.tufts, last, task);
      fill(blooms, places.flowers, last, task);
    },
  };
}
