/**
 * The kerb of the forest's paths (the liveliness of worlds 2-5, 2026-12-06: «детализирован и интересен», as the first world):
 * small things underfoot along every path - pebbles, little mushrooms, fallen leaves, clover, flowers - where the
 * undergrowth leaves the ground bare (./undergrowth.ts PATH_CLEAR). Shapes of our own on the style's colours; they are baked
 * into the undergrowth's cells (./undergrowth.ts buildUndergrowth), so they cost no draw call of their own and are drawn
 * as near her as the undergrowth is. All of them low (under 0.25 m): the camera walks the paths behind her.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../core/style';
import { mulberry32 } from '../../core/util';
import { EASEL, HALF, OWL_TREE, ZONES, inMaze } from './layout';
import { COLLECT, DAILY_PLACES } from './collect';
import { colliders, pathDist, streamDist } from './terrain';
import type { Plant } from './undergrowth';

/** m off the middle of a path: the band of the kerb - past the path's painted edge, within the undergrowth's bare strip. */
export const KERB_IN = 1.1, KERB_OUT = 2.3;
/** How many things lie along the paths of the whole map (some 6 to a 10 m of path, both sides; the forest's frame is near its triangles). */
export const KERB_COUNT = 800;

type Part = THREE.BufferGeometry;
/** A part of one colour: position, normal and colour - as the undergrowth's plants (./undergrowth.ts, staticGeo). */
const coloured = (g: THREE.BufferGeometry, colour: string): Part => {
  const p = new THREE.BufferGeometry(), src = g.index ? g.toNonIndexed() : g;
  p.setAttribute('position', src.getAttribute('position').clone());
  p.setAttribute('normal', src.getAttribute('normal').clone());
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
};
/** The parts as one indexed geometry, its foot at 0 (the undergrowth's geometries are indexed: the merge needs them alike). */
const shape = (parts: Part[]) => mergeVertices(mergeGeometries(parts, false)!, 1e-4);
const P = PALETTE;

/** The kinds of the kerb: [name, weight]; their geometries in this order (kerbGeometries). */
export const KERB_KINDS = [['pebbles', 3], ['mushrooms', 2], ['leaves', 3], ['clover', 3], ['flowers', 3]] as const;
/** Which of KERB_KINDS are flowers: the magic opens them with the undergrowth's (./undergrowth.ts `uBloom`). */
export const KERB_FLOWERS = KERB_KINDS.findIndex((k) => k[0] === 'flowers');

function pebbles(): Part {
  return shape([[0, 0, 0.09, '#9c9486'], [0.1, 0.05, 0.06, '#b3aa9b'], [-0.07, 0.08, 0.05, '#86907a']].map(([x, z, r, c]) =>
    coloured(new THREE.IcosahedronGeometry(r as number, 0).scale(1, 0.55, 0.85).translate(x as number, (r as number) * 0.35, z as number), c as string)));
}
function mushrooms(): Part {
  // two or three little toadstools of the evening's woods: a cream stalk, a red or ochre cap with a light rim
  return shape([[0, 0, 1, '#d9534f'], [0.09, 0.05, 0.75, '#e0a040'], [-0.06, 0.07, 0.6, '#d9534f']].flatMap(([x, z, s, cap]) => {
    const k = s as number;
    return [
      coloured(new THREE.CylinderGeometry(0.016 * k, 0.022 * k, 0.09 * k, 5, 1, true).translate(x as number, 0.045 * k, z as number), '#f3e6cf'),
      coloured(new THREE.SphereGeometry(0.055 * k, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(x as number, 0.085 * k, z as number), cap as string),
    ];
  }));
}
function leaves(): Part {
  // fallen leaves of the oaks and maples: flat diamonds lying on the ground, ochre, orange, red
  return shape([[0, 0, 0.3, P.gold], [0.11, -0.04, 1.6, '#e08a3c'], [-0.08, 0.08, 2.6, '#c8553d'], [0.04, 0.12, 4.2, '#d9a441']].map(([x, z, a, c]) =>
    coloured(new THREE.OctahedronGeometry(1, 0).scale(0.05, 0.006, 0.085).rotateY(a as number).translate(x as number, 0.008, z as number), c as string)));
}
function clover(): Part {
  // three tufts of three round leaves each, a little tilted, on short stalks
  return shape([[0, 0], [0.1, 0.04], [-0.05, 0.09]].flatMap(([x, z], t) => [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2 + t;
    return coloured(new THREE.CircleGeometry(0.03, 6).rotateX(-Math.PI / 2 + 0.35).rotateY(a).translate(x + Math.cos(a) * 0.026, 0.05, z + Math.sin(a) * 0.026), t === 1 ? '#5fa84e' : '#6fbf5a');
  })));
}
function flowers(): Part {
  // three little flowers: a stalk, five petals round a gold middle - white, lilac, rose
  return shape([[0, 0, P.white], [0.08, 0.05, P.lilac], [-0.06, 0.07, P.rose]].flatMap(([x, z, c], t) => {
    const h = 0.14 + t * 0.03, xx = x as number, zz = z as number;
    return [
      coloured(new THREE.CylinderGeometry(0.006, 0.008, h, 4, 1, true).translate(xx, h / 2, zz), '#4f9a45'),
      coloured(new THREE.OctahedronGeometry(0.014, 0).translate(xx, h + 0.004, zz), P.gold),
      ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return coloured(new THREE.OctahedronGeometry(0.016, 0).scale(1, 0.35, 1).translate(xx + Math.cos(a) * 0.022, h, zz + Math.sin(a) * 0.022), c as string); }),
    ];
  }));
}

/** The geometries of the kinds, in the order of KERB_KINDS (each indexed, its foot at 0, position + normal + colour). */
export const kerbGeometries = (): THREE.BufferGeometry[] => [pebbles(), mushrooms(), leaves(), clover(), flowers()];

/**
 * Where the things of the kerb lie, deterministic: in the band KERB_IN..KERB_OUT off a path, never in the stream, the maze,
 * a zone's middle, what stands (a collider) or a place taken out (`clear`: the characters, the finds); `k0` - the index of
 * the first kind among the undergrowth's geometries (the kerb's kinds follow the plants').
 */
export function placeKerb(k0: number, clear: readonly { x: number; z: number; r: number }[] = [], seed = 23): Plant[] {
  const rnd = mulberry32(seed), out: Plant[] = [];
  const weights = KERB_KINDS.map((k) => k[1] as number), sum = weights.reduce((a, b) => a + b, 0);
  const zones = Object.values(ZONES), finds = [...COLLECT.items, ...DAILY_PLACES, EASEL];
  for (let tries = 0; out.length < KERB_COUNT && tries < KERB_COUNT * 60; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 2), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const d = pathDist(x, z);
    if (d < KERB_IN || d > KERB_OUT) continue;
    if (streamDist(x, z) < 1.2 || inMaze(x, z, 1.5) || Math.hypot(OWL_TREE.x - x, OWL_TREE.z - z) < 3) continue;
    if (zones.some((p) => Math.hypot(p.x - x, p.z - z) < 3.5)) continue;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.2)) continue;
    if (finds.some((f) => Math.hypot(f.x - x, f.z - z) < 1) || clear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) continue;
    let pick = rnd() * sum, k = 0;
    while ((pick -= weights[k]) > 0) k++;
    out.push({ k: k0 + k, x, z, s: 1.2 + rnd() * 0.6, rot: rnd() * 6.28 });
  }
  return out;
}
