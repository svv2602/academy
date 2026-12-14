import * as THREE from 'three';
import { facets } from '../../../core/style';
import { mulberry32 } from '../../../core/util';
import { SUPPORTS } from '../collect';
import { LANDS, RINK, RINK_FAR, RINK_HALF, SCALES_AT } from '../layout';
import type { Batch } from './batch';
import { POOL, SEA } from './ground';
import { scatter } from './places';

/**
 * The shapes of the five lands (our own, no file): each land's things that do not move go into one batch of its own, so
 * a land out of the picture costs nothing. The trees, bushes and stones of the first world's kit are ./flora.ts.
 */

export type Block = (x: number, z: number, r: number) => void;

const UP = new THREE.Vector3(0, 1, 0);
/** A thin round bar from `a` to `b`. */
export function bar(a: [number, number, number], b: [number, number, number], r0: number, r1 = r0, seg = 5): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
}
/** A round heap: half a ball of `r` flattened to the height `h`, `deep` of r across, its surface a little uneven. */
export function heap(r: number, h: number, deep = 1, seed = 1, seg = 14): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2), p = g.getAttribute('position'), rnd = mulberry32(seed);
  const wob = Array.from({ length: seg }, () => 0.88 + rnd() * 0.24);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), top = y > r * 0.98;
    const w = top || y < 1e-4 ? 1 : wob[Math.floor(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * seg) % seg];
    p.setXYZ(i, x * w, y * (h / r), z * w * deep);
  }
  g.computeVertexNormals();
  return g;
}

/** The forest: a stump-feeder, fallen logs and a brook along its far side. */
export function forest(b: Batch, block: Block): void {
  const f = LANDS.forest;
  const sx = f.x + 4, sz = f.z + 2;
  b.add(new THREE.CylinderGeometry(0.55, 0.7, 0.55, 9), '#7a5534', sx, 0.27, sz);
  b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 9), '#c9a06a', sx, 0.57, sz);
  b.add(new THREE.TorusGeometry(0.28, 0.025, 4, 12).rotateX(Math.PI / 2), '#a9804f', sx, 0.605, sz);
  const acorn = new THREE.SphereGeometry(0.08, 6, 5).scale(1, 1.3, 1);
  for (let i = 0; i < 5; i++) b.add(acorn, i % 2 ? '#b8782f' : '#c9502f', sx + Math.cos(i * 2.4) * 0.2, 0.68, sz + Math.sin(i * 2.4) * 0.2);
  for (const [x, z, a] of [[f.x - 6, f.z + 8, 0.5], [f.x + 1, f.z - 11, 2.2]] as const) {
    const dx = Math.cos(a) * 1.5, dz = Math.sin(a) * 1.5;
    b.add(bar([-dx, 0.28, -dz], [dx, 0.28, dz], 0.3, 0.26, 8), '#6f4c30', x, 0, z);
    b.add(bar([dx * 0.99, 0.28, dz * 0.99], [dx * 1.02, 0.28, dz * 1.02], 0.27, 0.27, 8), '#c9a06a', x, 0, z);
    block(x, z, 0.5);
  }
  // the brook: flat pieces of water along an arc of the forest's south-west side, stones beside it; it ends before
  // the places where Burmylo's trail may bring the cards of its task (../tracks.ts trailOf)
  const rnd = mulberry32(31), stone = new THREE.DodecahedronGeometry(0.22, 0);
  const at = (i: number): [number, number] => {
    const a = 1.6 + i * 0.1, r = 11.5 + Math.sin(i * 0.9) * 0.8;
    return [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r];
  };
  for (let i = 0; i < 11; i++) {
    const [x, z] = at(i), [x2, z2] = at(i + 1), len = Math.hypot(x2 - x, z2 - z);
    b.add(new THREE.BoxGeometry(len + 0.3, 0.02, 0.9), i % 3 ? '#7fc4e0' : '#8fd0ea', (x + x2) / 2, 0.015 + (i % 2) * 0.002, (z + z2) / 2, -Math.atan2(z2 - z, x2 - x));
    for (const side of [-1, 1]) if (rnd() > 0.45) b.add(stone, rnd() > 0.5 ? '#9a9a90' : '#b0ac9c', x + side * (0.55 + rnd() * 0.2) * Math.cos(1.6 + i * 0.1), 0.08, z + side * (0.55 + rnd() * 0.2) * Math.sin(1.6 + i * 0.1), rnd() * 6);
  }
}

/** A tuft of feather grass: pale blades leaning out from one root (the steppe's, one instanced mesh). */
export function featherTuft(): THREE.BufferGeometry[] {
  const rnd = mulberry32(5), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd(), lean = 0.12 + rnd() * 0.28, h = 0.45 + rnd() * 0.4;
    const x = Math.cos(a) * lean, z = Math.sin(a) * lean;
    out.push(bar([0, 0, 0], [x * 0.5, h, z * 0.5], 0.022, 0.006, 3));
    out.push(bar([x * 0.5, h, z * 0.5], [x * 1.3, h + 0.1, z * 1.3], 0.03, 0.004, 3));
  }
  return out;
}

/** The steppe: burrows with their little banks and sunflowers at the edge (the mound is its landmark, ../scenery.ts). */
export function steppe(b: Batch): void {
  const s = LANDS.steppe;
  // the flat stone an eggshell lies on: she jumps up onto it (../collect.ts SUPPORTS, its collider with the world's)
  for (const p of SUPPORTS) if (p.kind === 'stone') b.add(new THREE.CylinderGeometry(p.r, p.r * 1.12, p.top, 9), '#a9a594', p.x, p.top / 2, p.z);
  for (let i = 0; i < 6; i++) {
    const x = s.x - 6 + i * 2.2, z = s.z + 2 + (i % 2) * 1.5;
    b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), '#4a3826', x, 0.025, z);
    b.add(new THREE.TorusGeometry(0.38, 0.12, 4, 10).rotateX(Math.PI / 2).scale(1, 0.7, 1), '#b59a62', x, 0.03, z);
  }
  const petal = new THREE.ConeGeometry(0.09, 0.3, 4).scale(1, 1, 0.3), leaf = new THREE.SphereGeometry(0.17, 6, 4).scale(1.5, 0.25, 0.8);
  for (let i = 0; i < 9; i++) {
    const x = s.x + 7.5 + (i % 5) * 1.15 + (i > 4 ? 0.5 : 0), z = s.z - 6.5 + (i % 5) * 0.7 + (i > 4 ? 1.3 : 0), h = 1.35 + ((i * 7) % 5) * 0.12;
    b.add(bar([0, 0, 0], [0, h, 0.04], 0.05, 0.035), '#5d8a3a', x, 0, z);
    b.add(leaf, '#6a9c40', x + 0.2, h * 0.45, z);
    b.add(leaf, '#6a9c40', x - 0.2, h * 0.62, z);
    b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10).rotateX(Math.PI / 2), '#6b4220', x, h + 0.05, z + 0.08);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      b.add(petal.clone().rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0), '#f7c52e', x, h + 0.05, z + 0.07);
    }
  }
}

/** The shore: the gulls' stones, shells, a starfish, driftwood and reeds by the sea. */
export function shore(b: Batch, block: Block): void {
  const s = LANDS.shore, rnd = mulberry32(17);
  const stone = new THREE.DodecahedronGeometry(0.7, 0);
  for (let i = 0; i < 6; i++) {
    const x = s.x - 4 + i * 1.6, z = s.z + 7 - (i % 3);
    b.add(stone, i % 2 ? '#9a9a94' : '#8b8d8c', x, 0.4, z, i * 1.7);
    b.add(new THREE.SphereGeometry(0.28, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.3, 1), '#e8e6da', x, 0.95, z);
    block(x, z, 0.6);
  }
  const shell = new THREE.SphereGeometry(0.16, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1.2);
  for (const p of scatter(41, 14, s, 12, 3)) b.add(shell, ['#f4b9a4', '#e8d9c0', '#d8a0c0'][Math.floor(p.rot) % 3], p.x, 0.01, p.z, p.rot);
  for (const p of scatter(43, 3, s, 11, 4, 0.6)) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + p.rot;
      b.add(bar([0, 0.05, 0], [Math.cos(a) * 0.32, 0.03, Math.sin(a) * 0.32], 0.09, 0.02, 4), '#e8784a', p.x, 0, p.z);
    }
  }
  for (const p of scatter(47, 4, s, 13, 6, 1)) {
    const dx = Math.cos(p.rot), dz = Math.sin(p.rot);
    b.add(bar([-dx, 0.14, -dz], [dx, 0.14, dz], 0.16, 0.09, 6), '#b9a48a', p.x, 0, p.z);
    b.add(bar([dx * 0.2, 0.18, dz * 0.2], [dx * 0.5 - dz * 0.5, 0.5, dz * 0.5 + dx * 0.5], 0.08, 0.03), '#b9a48a', p.x, 0, p.z);
  }
  // reeds with their brown heads round the sea's near edge
  for (let i = 0; i < 34; i++) {
    const a = 0.9 + (i / 34) * 3.0, r = SEA.r + 0.5 + rnd() * 1.1, x = SEA.x + Math.cos(a) * r, z = SEA.z + Math.sin(a) * r;
    if (i % 11 > 6) continue;   // gaps: she comes to the water between the reeds
    if (Math.hypot(x - SCALES_AT.x, z - SCALES_AT.z) < 4.6) continue;   // none on the place of Leleka's scales
    const h = 0.8 + rnd() * 0.7, lx = (rnd() - 0.5) * 0.2;
    b.add(bar([0, 0, 0], [lx, h, 0], 0.028, 0.016, 4), '#7a9a48', x, 0, z);
    b.add(bar([0.1, 0, 0.05], [0.28, h * 0.7, 0.1], 0.024, 0.006, 3), '#8fae55', x, 0, z);
    if (rnd() > 0.4) b.add(bar([lx * 0.9, h * 0.86, 0], [lx * 1.08, h * 1.12, 0], 0.06, 0.06, 6), '#8a5a34', x, 0, z);
  }
}

/** A palm: a trunk in rings bending one way, long drooping leaves and nuts; `lean` is where it bends. */
export function palm(b: Batch, x: number, z: number, h: number, lean: number, size = 1, bend = 0.22): void {
  const dx = Math.cos(lean), dz = Math.sin(lean), N = 7;
  const at = (k: number): [number, number, number] => [dx * k * k * h * bend, k * h, dz * k * k * h * bend];
  for (let i = 0; i < N; i++) b.add(bar(at(i / N), at((i + 1) / N), (0.3 - i * 0.02) * size, (0.23 - i * 0.02) * size, 7), i % 2 ? '#a9854f' : '#96713f', x, 0, z);
  const [tx, ty, tz] = at(1);
  const leaf = (len: number, w: number) => new THREE.ConeGeometry(w, len, 4).scale(1, 1, 0.16).translate(0, len / 2, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + lean, up = 1.9 * size, out = 1.3 * size;
    const first = leaf(up, 0.34 * size).rotateZ(-1.15).rotateY(-a), tip: [number, number] = [Math.cos(1.57 - 1.15) * up, Math.sin(1.57 - 1.15) * up];
    b.add(first, i % 2 ? '#4f9a46' : '#62ad50', x + tx, ty, z + tz);
    b.add(leaf(out, 0.22 * size).rotateZ(-2.15).rotateY(-a), i % 2 ? '#4a8f42' : '#5aa04a', x + tx + Math.cos(a) * tip[0] * 0.92, ty + tip[1] * 0.92, z + tz + Math.sin(a) * tip[0] * 0.92);
  }
  const nut = new THREE.SphereGeometry(0.17 * size, 7, 5);
  for (let i = 0; i < 3; i++) b.add(nut, '#7a5530', x + tx + Math.cos(i * 2.1) * 0.22, ty - 0.18, z + tz + Math.sin(i * 2.1) * 0.22);
}

/** The desert: dunes, the palms by the oasis and flat stones round its pool. */
export function desert(b: Batch, block: Block): void {
  const d = LANDS.desert, rnd = mulberry32(23);
  for (let i = 0; i < 4; i++) {
    const x = d.x + 5 - i * 3, z = d.z - 6 + i * 3.5;
    // the last one lies under the clock's place: kept low
    b.add(heap(3, i === 2 ? 0.5 : 1.05, 0.55, 60 + i).rotateY(i * 0.8), i % 2 ? '#e8c27a' : '#edca84', x, 0, z);
  }
  for (let i = 0; i < 3; i++) {
    const x = d.x - 8 + i * 1.8, z = d.z + 3 + (i % 2) * 2.4;
    palm(b, x, z, 3.6 + i * 0.35, 2.2 + i * 1.1);
    block(x, z, 0.4);
  }
  const flat = new THREE.DodecahedronGeometry(0.34, 0).scale(1, 0.45, 1);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    if (i % 5 === 2) continue;
    b.add(flat, i % 2 ? '#bda27c' : '#a98e6a', POOL.x + Math.cos(a) * (POOL.r + 0.15 + rnd() * 0.3), 0.08, POOL.z + Math.sin(a) * (POOL.r + 0.15), rnd() * 6);
  }
}

/** A hummock of the pack ice: a few broken slabs leaning on each other. */
function hummock(b: Batch, x: number, z: number, seed: number, size = 1): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 4; i++) {
    const w = (0.5 + rnd() * 0.8) * size, h = (0.5 + rnd() * 0.9) * size, a = rnd() * Math.PI * 2;
    const slab = new THREE.CylinderGeometry(w * 0.18, w * 0.62, h, 4 + (i % 2)).scale(1, 1, 0.55).rotateZ((rnd() - 0.5) * 0.9).rotateX((rnd() - 0.5) * 0.7);
    b.add(slab, ['#c4d9e8', '#b3cde0', '#d0e0ec'][i % 3], x + Math.cos(a) * 0.45 * size, h * 0.36, z + Math.sin(a) * 0.45 * size, a);
  }
}

/** The polar land: hummocks round the rink, drifts of snow, a flag on the snow hill at the rink's far edge. */
export function polar(b: Batch): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    hummock(b, RINK.x + Math.cos(a) * 6.8, RINK.z + Math.sin(a) * 6.8, 80 + i, i % 2 ? 0.8 : 1.1);
  }
  for (const p of scatter(53, 12, LANDS.polar, 13, 4, 1.2)) b.add(heap(1.1 * p.s, 0.3 * p.s, 0.7, Math.floor(p.x * 7), 10).rotateY(p.rot), '#d3e1ec', p.x, 0, p.z);
  // the rink's low banks of snow, open at the corners
  const rnd = mulberry32(57);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) * 0.72, at = RINK_HALF + 0.3;
      if (rnd() > 0.15) b.add(heap(0.36 + rnd() * 0.18, 0.14 + rnd() * 0.1, 0.8, 90 + i, 8), '#e0ebf4', RINK.x + t, 0, RINK.z + s * at);
      if (rnd() > 0.15) b.add(heap(0.36 + rnd() * 0.18, 0.14 + rnd() * 0.1, 0.8, 95 + i, 8).rotateY(Math.PI / 2), '#d8e6f1', RINK.x + s * at, 0, RINK.z + t);
    }
  }
  b.add(heap(0.9, 0.4, 1, 9, facets(1.8)), '#e2ecf4', RINK_FAR.x, 0, RINK_FAR.z);
  b.add(bar([0, 0, 0], [0, 1.5, 0], 0.035), '#8a6440', RINK_FAR.x - 0.75, 0, RINK_FAR.z + 0.4);
  b.add(new THREE.BoxGeometry(0.5, 0.3, 0.03).translate(0.27, 0, 0), '#e4664a', RINK_FAR.x - 0.75, 1.33, RINK_FAR.z + 0.4);
}
