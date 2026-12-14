/**
 * The house of her family on «Моя галявина» (the customer 2026-12-14: «разделить работу», «Дом семьи рядом»): a fixed
 * place west of the plots (./layout.ts FAMILY_HOUSE), our own shapes, all in one mesh of vertex colours and its shadow.
 * She builds her own house on the plot; this one is where mum and dad are at home: a door towards her, a porch roof,
 * two windows with flower boxes, a bench to sit on, a flower bed and a few stepping stones.
 */
import * as THREE from 'three';
import { PALETTE } from '../../core/style';
import { buildSeasonPack, placeAt as at, seasonPart as part } from '../../game/season-things';
import { FAMILY_HOUSE } from './layout';

/** The house's measures in its own frame (m): the door looks along +z, tall enough for a grown-up (./parents.ts). */
export const HOUSE = { w: 3.8, d: 2.8, wall: 2.45, ridge: 3.95 } as const;
/** The porch before the door: between its posts, and out from the wall. */
export const PORCH = { w: 1.8, d: 1.15 } as const;
/**
 * The places of its yard in its own frame: before the door, the bench, the flower bed (the scenes stand mum and dad there).
 * `door` is also where she comes in once there is a room inside.
 */
export const HOUSE_SPOTS = { door: { x: 0, z: 2.05 }, bench: { x: 1.75, z: 1.85 }, bed: { x: -1.75, z: 1.95 } } as const;
/** The middle of the fence beside the house, in its own frame. */
export const FENCE = { x: -2.6, z: 0.2 } as const;
/** The bench's seat above the ground, m. */
export const BENCH_SEAT = 0.41;
/** The round obstacles of the house and the bench, in its own frame: x, z, radius. */
export const HOUSE_BLOCKS: readonly (readonly [number, number, number])[] = [[-0.95, 0, 1.6], [0.95, 0, 1.6], [HOUSE_SPOTS.bench.x, HOUSE_SPOTS.bench.z, 0.45],
  [HOUSE_SPOTS.bed.x, HOUSE_SPOTS.bed.z, 0.45],
  [FENCE.x, FENCE.z - 0.45, 0.3], [FENCE.x, FENCE.z + 0.45, 0.3],
  [-PORCH.w / 2, HOUSE.d / 2 + PORCH.d - 0.1, 0.12], [PORCH.w / 2, HOUSE.d / 2 + PORCH.d - 0.1, 0.12]];

/** A point of the house's own frame in the world. */
export function houseAt(x: number, z: number): { x: number; z: number } {
  const c = Math.cos(FAMILY_HOUSE.facing), s = Math.sin(FAMILY_HOUSE.facing);
  return { x: FAMILY_HOUSE.x + x * c + z * s, z: FAMILY_HOUSE.z - x * s + z * c };
}

const ROOF = '#d9674f', ROOF_EDGE = '#b9503c', TRIM = PALETTE.woodDark, GLASS = '#a9dcff', LEAF = '#4f9a3c', BRICK = '#b8735a';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** The parts of the house in its own frame. */
export function houseParts(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], { w, d, wall, ridge } = HOUSE, front = d / 2;
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => out.push(part(rz ? g.rotateZ(rz) : g, color, at(x, y, z, ry, 1, 1, 1, rx)));

  // the stone footing, the walls, the wooden posts at the corners and the beam under the roof
  add(box(w + 0.25, 0.24, d + 0.25), PALETTE.stone, 0, 0.12, 0);
  add(box(w, wall - 0.2, d), PALETTE.plaster, 0, 0.2 + (wall - 0.2) / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(0.16, wall - 0.2, 0.16), TRIM, sx * w / 2, 0.2 + (wall - 0.2) / 2, sz * front);
  for (const sz of [-1, 1]) add(box(w + 0.16, 0.12, 0.12), TRIM, 0, wall, sz * front);
  for (const sx of [-1, 1]) add(box(0.12, 0.12, d + 0.16), TRIM, sx * w / 2, wall, 0);

  // the gables (a prism along x) and the two slopes of the roof over them
  const gable = new THREE.BufferGeometry();
  const h = ridge - wall, x = w / 2, z = front;
  const v = [[-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0], [-x, 0, -z], [x, 0, -z]];
  const tri = [0, 1, 2, 0, 2, 3, 5, 4, 3, 5, 3, 2, 4, 0, 3, 1, 5, 2];
  gable.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((i) => v[i]), 3));
  gable.computeVertexNormals();
  add(gable, PALETTE.plaster, 0, wall, 0);
  const run = front + 0.35, slope = Math.atan2(h, front), len = run / Math.cos(slope) + 0.05;
  for (const sz of [-1, 1]) {
    const cz = sz * run / 2, cy = ridge - (run / 2) * Math.tan(slope) + 0.08;
    add(box(w + 0.55, 0.12, len), ROOF, 0, cy, cz, 0, sz * slope);
    for (let row = 1; row < 4; row++) {
      const t = row / 4;
      add(box(w + 0.6, 0.05, 0.07), ROOF_EDGE, 0, ridge + 0.14 - t * run * Math.tan(slope), sz * t * run, 0, sz * slope);
    }
  }
  add(new THREE.CylinderGeometry(0.09, 0.09, w + 0.65, 8).rotateZ(Math.PI / 2), ROOF_EDGE, 0, ridge + 0.13, 0);
  add(box(0.42, 0.9, 0.42), BRICK, -0.95, ridge - 0.2, -0.5);
  add(box(0.52, 0.1, 0.52), PALETTE.stone, -0.95, ridge + 0.27, -0.5);

  // the door with its frame and its knob, the porch over it; a round window in each gable
  add(box(1.08, 2.12, 0.06), TRIM, 0, 1.27, front + 0.01);
  add(box(0.9, 2.02, 0.08), PALETTE.door, 0, 1.23, front + 0.03);
  add(new THREE.SphereGeometry(0.05, 8, 6), PALETTE.gold, 0.3, 1.1, front + 0.1);
    // the porch of the story's picture (the prologue): a deck, two posts, a gable roof of its own over the door, a lantern
  // and a basket of flowers on each post
  add(box(2.1, 0.12, PORCH.d), PALETTE.wood, 0, 0.07, front + PORCH.d / 2);
  const eave = 2.42, peak = 2.98, half = PORCH.w / 2 + 0.2, pitch = Math.atan2(peak - eave, half);
  for (const sx of [-1, 1]) {
    add(box(0.13, eave - 0.1, 0.13), TRIM, sx * PORCH.w / 2, (eave - 0.1) / 2 + 0.1, front + PORCH.d - 0.1);
    add(box(0.11, 0.11, PORCH.d), TRIM, sx * PORCH.w / 2, eave - 0.04, front + PORCH.d / 2);
    add(box(half / Math.cos(pitch), 0.09, PORCH.d + 0.3), ROOF, sx * half / 2, (eave + peak) / 2 + 0.05, front + PORCH.d / 2, 0, 0, -sx * pitch);
    add(new THREE.CylinderGeometry(0.15, 0.1, 0.18, 8), BRICK, sx * (PORCH.w / 2 + 0.2), 1.75, front + PORCH.d - 0.1);
    add(new THREE.IcosahedronGeometry(0.17, 0), LEAF, sx * (PORCH.w / 2 + 0.2), 1.9, front + PORCH.d - 0.1);
    add(new THREE.IcosahedronGeometry(0.08, 0), sx < 0 ? PALETTE.rose : PALETTE.gold, sx * (PORCH.w / 2 + 0.2), 2.02, front + PORCH.d);
    add(box(0.02, 0.34, 0.02), PALETTE.ink, sx * (PORCH.w / 2 + 0.2), 2.17, front + PORCH.d - 0.1);
  }
  add(box(PORCH.w + 0.2, 0.11, 0.11), TRIM, 0, eave - 0.04, front + PORCH.d - 0.1);
  add(box(0.09, peak - eave, 0.09), TRIM, 0, (eave + peak) / 2 - 0.04, front + PORCH.d - 0.1);
  add(box(0.04, 0.04, 0.16), PALETTE.ink, 0.66, 1.98, front + 0.08);
  add(box(0.13, 0.18, 0.13), PALETTE.gold, 0.66, 1.82, front + 0.14);
  add(new THREE.ConeGeometry(0.13, 0.1, 4).rotateY(Math.PI / 4), PALETTE.ink, 0.66, 1.96, front + 0.14);
  add(box(0.15, 0.03, 0.15), PALETTE.ink, 0.66, 1.72, front + 0.14);
  for (const sx of [-1, 1]) {
    add(new THREE.TorusGeometry(0.24, 0.05, 6, 16), TRIM, sx * (w / 2 + 0.02), wall + 0.5, 0, sx * Math.PI / 2);
    add(new THREE.CircleGeometry(0.23, 16), GLASS, sx * (w / 2 + 0.015), wall + 0.5, 0, sx * Math.PI / 2);
  }

  // the windows: two by the door, one in each side wall; a sill with flowers under the front ones
  const window = (x: number, y: number, z: number, ry: number) => {
    const n = { x: Math.sin(ry), z: Math.cos(ry) }, side = { x: Math.cos(ry), z: -Math.sin(ry) };
    add(box(0.72, 0.72, 0.06), TRIM, x, y, z, ry);
    add(box(0.58, 0.58, 0.08), GLASS, x, y, z, ry);
    add(box(0.05, 0.6, 0.1), TRIM, x, y, z, ry);
    add(box(0.6, 0.05, 0.1), TRIM, x, y, z, ry);
    for (const s of [-1, 1]) add(box(0.2, 0.72, 0.06), PALETTE.sky, x + side.x * s * 0.47, y, z + side.z * s * 0.47, ry);
    add(box(0.82, 0.16, 0.2), TRIM, x + n.x * 0.1, y - 0.45, z + n.z * 0.1, ry);
    for (let i = 0; i < 4; i++) {
      const k = -0.3 + i * 0.2;
      add(new THREE.IcosahedronGeometry(0.09, 0), LEAF, x + side.x * k + n.x * 0.12, y - 0.34, z + side.z * k + n.z * 0.12);
      add(new THREE.IcosahedronGeometry(0.055, 0), i % 2 ? PALETTE.rose : PALETTE.gold, x + side.x * k + n.x * 0.17, y - 0.27, z + side.z * k + n.z * 0.17);
    }
  };
  for (const sx of [-1, 1]) window(sx * 1.25, 1.4, front + 0.02, 0);
  for (const sx of [-1, 1]) window(sx * (w / 2 + 0.02), 1.4, 0, sx * Math.PI / 2);

  // the bench: a seat, a back, four legs
  const b = HOUSE_SPOTS.bench;
  add(box(1.1, 0.07, 0.42), PALETTE.wood, b.x, BENCH_SEAT - 0.035, b.z);
  add(box(1.1, 0.26, 0.06), PALETTE.wood, b.x, BENCH_SEAT + 0.33, b.z - 0.22, 0, -0.12);
  for (const sx of [-1, 1]) {
    add(box(0.07, BENCH_SEAT - 0.07, 0.36), TRIM, b.x + sx * 0.46, (BENCH_SEAT - 0.07) / 2, b.z);
    add(box(0.07, 0.45, 0.06), TRIM, b.x + sx * 0.46, BENCH_SEAT + 0.2, b.z - 0.21, 0, -0.12);
  }

  // the flower bed by the door: a wooden rim, earth, flowers
  const f = HOUSE_SPOTS.bed;
  add(box(1.05, 0.16, 0.62), TRIM, f.x, 0.08, f.z);
  add(box(0.93, 0.06, 0.5), '#6e4a34', f.x, 0.16, f.z);
  const petals = [PALETTE.rose, PALETTE.lilac, PALETTE.gold, PALETTE.sky];
  for (let i = 0; i < 8; i++) {
    const px = f.x - 0.36 + (i % 4) * 0.24, pz = f.z + (i < 4 ? -0.12 : 0.13), tall = 0.26 + (i % 3) * 0.06;
    add(new THREE.CylinderGeometry(0.012, 0.015, tall, 5), LEAF, px, 0.18 + tall / 2, pz);
    add(new THREE.IcosahedronGeometry(0.075, 0), petals[i % 4], px, 0.2 + tall, pz);
  }

  // a short run of fence by the side wall: dad mends it (./family.ts)
  for (let i = 0; i < 4; i++) add(box(0.08, 0.6 - (i % 2) * 0.04, 0.08), PALETTE.wood, FENCE.x, 0.3, FENCE.z - 0.6 + i * 0.4);
  for (const y of [0.22, 0.45]) add(box(0.04, 0.07, 1.36), TRIM, FENCE.x, y, FENCE.z);

  // stepping stones from the door out towards her
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.27, 0.3, 0.06, 9), PALETTE.stone, (i % 2 ? 0.12 : -0.1), 0.03, front + PORCH.d + 0.35 + i * 0.6);
  return out;
}

/** The house joins the scene at its place, its obstacles with the walker's. */
export function buildFamilyHouse(scene: THREE.Scene, height: (x: number, z: number) => number, block: (x: number, z: number, r: number) => void): THREE.Mesh {
  const mesh = buildSeasonPack(scene, houseParts(), 'family-house');
  mesh.position.set(FAMILY_HOUSE.x, height(FAMILY_HOUSE.x, FAMILY_HOUSE.z), FAMILY_HOUSE.z);
  mesh.rotation.y = FAMILY_HOUSE.facing;
  mesh.castShadow = true;
  for (const [x, z, r] of HOUSE_BLOCKS) { const p = houseAt(x, z); block(p.x, p.z, r); }
  return mesh;
}
