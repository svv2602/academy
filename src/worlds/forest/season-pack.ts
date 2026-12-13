/**
 * The things of the forest's spring and autumn (WORLD-31 steps 5 and 7; the winter's are ./winter-pack.ts): one pack, one draw call, no
 * shadow (src/game/season-things.ts). The lead's budget of 2026-12-12: the spring's pack within 7 thousand triangles -
 * the berries of the bushes it hides (not ripe in the spring: ./index.ts) give back 7.0 thousand at the heaviest point.
 * - snowdrops at the roots: a clump at each place of a winter's drift (`placeDrifts`: off the paths, the stream, the maze,
 *   what stands and the residents' grounds);
 * - catkins on the Old Oak (the card «Дуб навесні», B1): yellow-green tassels hanging under its crown;
 * - once Yasen's request «Підсніжники» is done, a ring of snowdrops round his foot (what the request made - the pass's
 *   step 5c sees the pack grow).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildSeasonPack, placeAt as m4, seasonPart as part } from '../../game/season-things';
import { mulberry32 } from '../../core/util';
import { ARRIVAL, OAK, SPAWN, ZONES, type Place } from './layout';
import { lanternSpots } from './decor';
import { colliders, pathDist } from './terrain';
import { placeDrifts } from './winter-pack';

/** The colours of a snowdrop: its white bell (under the bloom's threshold lit), its green tip, stem and leaves. */
export const SNOWDROP = { bell: '#f3f6f0', tip: '#8fc45a', stem: '#4f9a48', leaf: '#5aa650' } as const;
const CATKIN = '#c8c25a', CATKIN_DARK = '#a9a443';
/** m: how long a catkin hangs, the shortest and the longest. */
export const CATKIN_HANG = [1.6, 2.6] as const;
/** How many snowdrops a clump at the roots, the most catkins on the Oak, the ring round Yasen. */
export const SPRING = { clump: 5, catkins: 36, ring: 14, ringR: 2.2, entry: 3, entryClump: 7 } as const;
/**
 * How much bigger a snowdrop's head is by the path where she comes in: the clumps there read as grass with flowers at
 * first (the lead's word of 2026-12-12: «Білі головки крупніше»); m from the path's middle a clump there lies.
 */
export const ENTRY_BELL = 1.9, ENTRY_OFF = [1.0, 1.6] as const;

/**
 * Where she comes into the forest (from the hub, at the first time) and the lanterns nearest to the way in: the spring is
 * seen at once by clumps of snowdrops by the path there (the lead's word of 2026-12-12: the entry read weakly).
 */
export function entryClumps(): Place[] {
  const anchors = [ARRIVAL, SPAWN, ...lanternSpots().sort((a, b) => Math.hypot(a.x - ARRIVAL.x, a.z - ARRIVAL.z) - Math.hypot(b.x - ARRIVAL.x, b.z - ARRIVAL.z)).slice(0, 2)];
  const out: Place[] = [];
  for (const c of anchors) {
    let got = 0;
    for (let k = 0; k < 24 && got < SPRING.entry; k++) {
      const a = (k / 24) * Math.PI * 2 + 0.3, d = 1.4 + (k % 3) * 0.5, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      const off = pathDist(x, z);
      // at the edge of the trodden path, not on it; off what stands and off another clump
      if (off < ENTRY_OFF[0] || off > ENTRY_OFF[1] || colliders.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.4)) continue;
      if (out.some((q) => Math.hypot(q.x - x, q.z - z) < 1.2)) continue;
      out.push({ x, z }); got++;
    }
  }
  return out;
}

/**
 * A snowdrop at x, z on the ground y, its bell turned `a`: a stem, a hanging white bell, two leaves - 28 triangles, open
 * ends; `bell` - how much bigger its head is than its size `s` gives (ENTRY_BELL by the way in).
 */
function snowdrop(out: THREE.BufferGeometry[], x: number, y: number, z: number, a: number, s = 1, bell = 1) {
  const h = 0.26 * s, b = s * bell;
  out.push(part(new THREE.CylinderGeometry(0.008, 0.01, h, 4, 1, true).translate(0, h / 2, 0), SNOWDROP.stem, m4(x, y, z, a)));
  // the head a closed drop (an octahedron drawn out down), its upper faces to the sun: an open cone turned down showed
  // its shaded outside, grey at the entry (the lead's word of 2026-12-12)
  out.push(part(new THREE.OctahedronGeometry(0.04 * b, 0).scale(1, 1.4, 1).translate(0.03 * b, h - 0.045 * b, 0), SNOWDROP.bell, m4(x, y, z, a)));
  out.push(part(new THREE.OctahedronGeometry(0.014 * b, 0).translate(0.03 * b, h, 0), SNOWDROP.tip, m4(x, y, z, a)));
  for (const k of [-1, 1]) out.push(part(new THREE.PlaneGeometry(0.03 * s, 0.2 * s).translate(0, 0.1 * s, 0), SNOWDROP.leaf, m4(x + k * 0.02, y, z, a + k * 0.5, 1, 1, 1, k * 0.25)));
}

export interface SpringPackPlaces {
  groundY(x: number, z: number): number;
  /** Round places no clump may lie on (the residents, the tasks' grounds, the finds). */
  clear: readonly { x: number; z: number; r: number }[];
  /** Yasen's foot once his request of the spring is done; null - not done yet. */
  ring: Place | null;
}

/** The parts of the spring's pack. */
export function springParts(p: SpringPackPlaces): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rnd = mulberry32(61);
  // a clump of snowdrops where a drift of the winter lies
  for (const [x0, z0] of placeDrifts(p.clear)) {
    for (let i = 0; i < SPRING.clump; i++) {
      const a = rnd() * Math.PI * 2, d = 0.08 + rnd() * 0.22, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
      snowdrop(out, x, p.groundY(x, z), z, rnd() * Math.PI * 2, 1.5 + rnd() * 0.4);
    }
  }
  // clumps by the path where she comes in
  for (const c of entryClumps()) {
    for (let i = 0; i < SPRING.entryClump; i++) {
      const a = rnd() * Math.PI * 2, d = 0.06 + rnd() * 0.26, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      snowdrop(out, x, p.groundY(x, z), z, rnd() * Math.PI * 2, 1.5 + rnd() * 0.4, ENTRY_BELL);
    }
  }
  // the Oak's catkins: tassels hanging from under its crown (an icosahedron squashed to 0.8 at OAK.crownY)
  {
    const ox = ZONES.oak.x, oz = ZONES.oak.z, y0 = p.groundY(ox, oz);
    for (let i = 0; i < SPRING.catkins; i++) {
      // a point of the lower part of the crown's surface, seen from below and from the side
      // from the lower part of the crown (down: 0 - its waist, 1 - its bottom), long enough to hang below it: seen from
      // the ground by the Oak (the lead's word of 2026-12-12)
      const a = rnd() * Math.PI * 2, down = 0.72 + rnd() * 0.24;
      const r = OAK.crownR * Math.sqrt(1 - down * down) * 0.95, y = y0 + OAK.crownY - OAK.crownR * 0.8 * down;
      const x = ox + Math.cos(a) * r, z = oz + Math.sin(a) * r, l = CATKIN_HANG[0] + rnd() * (CATKIN_HANG[1] - CATKIN_HANG[0]);
      out.push(part(new THREE.CylinderGeometry(0.15, 0.08, l, 5, 1, true).translate(0, -l / 2, 0), i % 3 ? CATKIN : CATKIN_DARK, m4(x, y, z, a)));
    }
  }
  // the ring of snowdrops round Yasen, once his request is done
  if (p.ring) {
    for (let i = 0; i < SPRING.ring; i++) {
      const a = (i / SPRING.ring) * Math.PI * 2, x = p.ring.x + Math.cos(a) * SPRING.ringR, z = p.ring.z + Math.sin(a) * SPRING.ringR;
      snowdrop(out, x, p.groundY(x, z), z, a, 1.8);
    }
  }
  return out;
}

/** The spring's things of the forest as one mesh, `spring-pack`. */
export const buildSpringPack = (scene: THREE.Scene, p: SpringPackPlaces): THREE.Mesh => buildSeasonPack(scene, springParts(p), 'spring-pack');

/**
 * The autumn's (the concept «forest-autumn», docs/worlds/seasons.md: red crowns, pumpkins and mushrooms, acorns by the
 * Oak - the card «Дуб восени», B2). The flowers it hides (none bloom in the autumn: ./index.ts) give back far more than
 * it takes; it keeps the spring's budget all the same.
 * - acorns in the grass round the Old Oak, off its path and its roots;
 * - heaps of fallen leaves and red mushrooms by turns where a drift of the winter lies;
 * - a pumpkin at every other place of the spring's snowdrops by the way in (`entryClumps`);
 * - once Shustrik's request «Жолуді» is done, his stash by his foot: boxes of ten acorns, stacked (what the request made).
 */
export const AUTUMN = { acorn: '#b47a3c', acornCap: '#7a5530', heap: ['#e4a52a', '#e06a1e', '#b8361e'], heapCore: '#9a4a1c', pumpkin: '#f08a24', pumpkinDark: '#d86a18', stem: '#6b8a2e', cap: '#d9412e', capDot: '#f4ece0', foot: '#efe3cc' } as const;
/** How many acorns round the Oak and from how near to how far of its middle (m; its trunk is OAK.trunkR round). */
export const ACORNS = { n: 30, at: [OAK.trunkR + 0.5, OAK.trunkR + 5] as const, path: 1.0 } as const;

/** An acorn lying on y = 0, `s` its size (1: 5 cm across): a nut drawn out and its cap, 64 triangles. */
export function acornGeometries(s = 1): { geo: THREE.BufferGeometry; color: string }[] {
  return [
    { geo: new THREE.SphereGeometry(0.025 * s, 6, 4).scale(1, 1.35, 1).translate(0, 0.034 * s, 0), color: AUTUMN.acorn },
    { geo: new THREE.SphereGeometry(0.028 * s, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.052 * s, 0), color: AUTUMN.acornCap },
  ];
}

/** The box of ten acorns (Shustrik's request «Жолуді», ./autumn-request.ts, and his stash): m across, deep, its walls' height and thickness, the acorns' pitch. */
export const BOX = { w: 0.5, d: 0.22, h: 0.08, wall: 0.025, pitch: 0.092, wood: '#e2bf82', rim: '#b98a4e' } as const;

/**
 * A box of ten acorns standing on y = 0 at `at`: an open box of light wood, two rows of five acorns standing in it, their
 * caps over its rim (about 700 triangles); the parts, coloured.
 */
export function acornBoxParts(at = new THREE.Matrix4()): THREE.BufferGeometry[] {
  const { w, d, h, wall } = BOX, out: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, color: string, m: THREE.Matrix4) => out.push(part(g, color, m.premultiply(at)));
  put(new THREE.BoxGeometry(w, 0.02, d), BOX.wood, m4(0, 0.01, 0));
  for (const side of [-1, 1]) {
    put(new THREE.BoxGeometry(w, h, wall), BOX.rim, m4(0, h / 2, side * (d - wall) / 2));
    put(new THREE.BoxGeometry(wall, h, d - 2 * wall), BOX.rim, m4(side * (w - wall) / 2, h / 2, 0));
  }
  for (let i = 0; i < 10; i++) {
    const x = ((i % 5) - 2) * BOX.pitch, z = (Math.floor(i / 5) - 0.5) * 0.09;
    for (const { geo, color } of acornGeometries(1.5)) put(geo, color, m4(x, 0.02, z, i * 1.3));
  }
  return out;
}

/** The box of ten as one geometry (the request's tens: ./autumn-request.ts). */
export function acornBoxGeometry(): THREE.BufferGeometry {
  const parts = acornBoxParts(), g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/** An acorn lying on its side, its cap away (+z), `s` its size: the request's ones (./autumn-request.ts). */
export function acornLyingGeometry(s = 2.6): THREE.BufferGeometry {
  const parts = acornGeometries(s).map(({ geo, color }) => part(geo, color, m4(0, 0.025 * s, -0.04 * s, 0, 1, 1, 1, Math.PI / 2)));
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/**
 * Shustrik's stash once «Жолуді» is done: closed boxes stacked by his foot - two below, one over them (u across, the
 * level, v along), two acorns on the top lid. Closed: the pack keeps within its 7000 triangles (the open box is 720).
 */
export const STASH = [[-0.27, 0, 0], [0.27, 0, 0.04], [0, 1, 0.02]] as const;

/** A closed box of acorns on y = 0 at `at`: its body and its lid a little over it. */
function closedBoxParts(out: THREE.BufferGeometry[], at: THREE.Matrix4) {
  const { w, d, h } = BOX;
  out.push(part(new THREE.BoxGeometry(w, h, d), BOX.wood, m4(0, h / 2, 0).premultiply(at)));
  out.push(part(new THREE.BoxGeometry(w + 0.02, 0.025, d + 0.02), BOX.rim, m4(0, h + 0.0125, 0).premultiply(at)));
}

/** A fallen leaf: a flat pointed diamond, 18 cm long, lying flat - 8 triangles. */
const leafGeo = (s = 1) => new THREE.OctahedronGeometry(0.09 * s, 0).scale(0.7, 0.16, 1.3);

/** A heap of fallen leaves at x, z, `r` round: a low brown mound under a dozen leaves of the three colours. */
function leafHeap(out: THREE.BufferGeometry[], rnd: () => number, x: number, y: number, z: number, r: number) {
  out.push(part(new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 1), AUTUMN.heapCore, m4(x, y - 0.02, z)));
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r * 0.9, lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d;
    const ly = y + r * 0.32 * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) + 0.01;
    out.push(part(leafGeo(1.4), AUTUMN.heap[i % 3], m4(lx, ly, lz, rnd() * Math.PI * 2, 1, 1, 1, (rnd() - 0.5) * 0.5)));
  }
}

/** Three red mushrooms, two white dots on each cap, at x, z. */
function mushrooms(out: THREE.BufferGeometry[], rnd: () => number, x0: number, y: number, z0: number) {
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2, d = 0.1 + rnd() * 0.25, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d, s = 0.8 + rnd() * 0.6;
    out.push(part(new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.16 * s, 6, 1, true).translate(0, 0.08 * s, 0), AUTUMN.foot, m4(x, y, z)));
    out.push(part(new THREE.SphereGeometry(0.11 * s, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.15 * s, 0), AUTUMN.cap, m4(x, y, z)));
    for (let k = 0; k < 2; k++) {
      const b = k * Math.PI + a;
      out.push(part(new THREE.OctahedronGeometry(0.018 * s, 0), AUTUMN.capDot, m4(x + Math.cos(b) * 0.06 * s, y + 0.2 * s, z + Math.sin(b) * 0.06 * s)));
    }
  }
}

/** A pumpkin at x, z: a ribbed ball, its stem. */
function pumpkin(out: THREE.BufferGeometry[], x: number, y: number, z: number, a: number, s = 1) {
  out.push(part(new THREE.SphereGeometry(0.22 * s, 10, 6).scale(1, 0.72, 1).translate(0, 0.15 * s, 0), AUTUMN.pumpkin, m4(x, y, z, a)));
  out.push(part(new THREE.TorusGeometry(0.15 * s, 0.05 * s, 3, 10).rotateX(Math.PI / 2).translate(0, 0.2 * s, 0), AUTUMN.pumpkinDark, m4(x, y, z, a)));
  out.push(part(new THREE.CylinderGeometry(0.02 * s, 0.03 * s, 0.1 * s, 5).translate(0, 0.33 * s, 0), AUTUMN.stem, m4(x, y, z, a, 1, 1, 1, 0.3)));
}

/** Where the acorns lie round the Oak: off its path and off what stands, deterministic. */
export function placeAcorns(): Place[] {
  const rnd = mulberry32(67), out: Place[] = [], ox = ZONES.oak.x, oz = ZONES.oak.z;
  for (let k = 0; out.length < ACORNS.n && k < ACORNS.n * 20; k++) {
    const a = rnd() * Math.PI * 2, d = ACORNS.at[0] + rnd() * (ACORNS.at[1] - ACORNS.at[0]), x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
    if (pathDist(x, z) < ACORNS.path || colliders.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.1)) continue;
    out.push({ x, z });
  }
  return out;
}

export interface AutumnPackPlaces {
  groundY(x: number, z: number): number;
  /** Round places no heap may lie on (the residents, the tasks' grounds, the finds). */
  clear: readonly { x: number; z: number; r: number }[];
  /** Shustrik's stash, once his request is done: where, turned to face `facing` (radians); none - not yet. */
  stash?: { x: number; z: number; facing: number } | null;
}

/** The parts of the autumn's pack. */
export function autumnParts(p: AutumnPackPlaces): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rnd = mulberry32(71);
  for (const { x, z } of placeAcorns()) {
    const y = p.groundY(x, z), a = rnd() * Math.PI * 2, tilt = 1.2 + rnd() * 0.3;
    for (const { geo, color } of acornGeometries(1.4)) out.push(part(geo, color, m4(x, y, z, a, 1, 1, 1, tilt)));
  }
  placeDrifts(p.clear).forEach(([x, z, r], i) => {
    const y = p.groundY(x, z);
    if (i % 2) mushrooms(out, rnd, x, y, z);
    else leafHeap(out, rnd, x, y, z, Math.min(0.8, r * 0.6));
  });
  // a pumpkin at every other place of the spring's clumps by the way in
  entryClumps().forEach((c, i) => { if (i % 2 === 0) pumpkin(out, c.x, p.groundY(c.x, c.z), c.z, rnd() * Math.PI * 2, 0.9 + rnd() * 0.4); });
  if (p.stash) {
    const { x, z, facing } = p.stash, y = p.groundY(x, z), c = Math.cos(facing), sn = Math.sin(facing);
    const lid = BOX.h + 0.025;
    const at = (u: number, v: number, up: number, turn = 0) => m4(x + c * u + sn * v, y + up, z - sn * u + c * v, facing + turn);
    for (const [u, level, v] of STASH) closedBoxParts(out, at(u, v, level * lid, level ? 0.1 : u < 0 ? -0.05 : 0.04));
    for (const u of [-0.08, 0.1]) for (const { geo, color } of acornGeometries(1.6)) out.push(part(geo, color, at(u, 0.02, 2 * lid, u * 9)));
  }
  return out;
}

/** The autumn's things of the forest as one mesh, `autumn-pack`. */
export const buildAutumnPack = (scene: THREE.Scene, p: AutumnPackPlaces): THREE.Mesh => buildSeasonPack(scene, autumnParts(p), 'autumn-pack');
