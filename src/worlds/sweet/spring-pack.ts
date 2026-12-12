/**
 * The things of the spring of the Sweet Land (WORLD-31 step 5, docs/worlds/seasons.md: candy trees in blossom - one pack
 * a place): candy trees in flower at the square and in the candy garden, lollipops in corollas of petals by the way in, clumps of tulips, and once Polosatik's flowers
 * are planted (their sticker in the save) the flower bed by him. One geometry of vertex colours under one material: one
 * draw call, built once on the entry into the spring. No shader of a season on it (src/game/snow.ts).
 */
import * as THREE from 'three';
import { paint, type Part } from './landmarks';
import { ZONES } from './layout';

type Spot = { readonly x: number; readonly z: number };
const by = (zone: 'square' | 'garden', x: number, z: number): Spot => ({ x: ZONES[zone].x + x, z: ZONES[zone].z + z });

/** The candy trees in blossom: three at the square, three in the candy garden. */
export const TREES: readonly Spot[] = [
  by('square', 7, -8), by('square', 9.5, 7), by('square', -8, -4.5),
  by('garden', 6.5, -7), by('garden', -6.5, 0.5), by('garden', 9, 7),
];
/** The candy lollipops in a corolla of petals: by the way in and round the fountain, where the spring is seen first. */
export const LOLLIES: readonly Spot[] = [
  by('square', -3.5, 2), by('square', 4, 3.5), by('square', -6.5, 2), by('square', -9.5, 3),
  by('square', -2, -4), by('square', 4.5, -6), by('square', -9.5, 7),
];
/** The clumps of tulips. */
export const TULIPS: readonly Spot[] = [
  by('square', -2.5, 4), by('square', 4, 11.5), by('square', 3.5, -8.5), by('square', -5, 2), by('square', -4, -7),
  by('square', 1.5, 12.5), by('square', -5, -4.5), by('square', -4.5, 12),
  by('garden', -1.5, -6.5), by('garden', 8, -2), by('garden', 3.5, 10), by('garden', 2.5, -7), by('garden', -3.5, -5.5),
  by('garden', 6.5, -4.5), by('garden', 6, 8), by('garden', 8, 5),
];
/** The bed made of her flowers: by Polosatik (garden's x - 2, z - 1.5), at his side. */
export const BED = by('garden', 1, -4.5);

const TRUNK = '#8a5230', LEAF = '#6fbf6a', CREAM = '#fff4ea', SOIL = '#6b4226', HEART = '#ffd35c';
const BLOOMS = ['#f48fb8', '#a8dcb4', '#c9a2ee', '#ffc59a', '#f9b4cc'];
const TULIP = ['#e8547c', '#f08a3c', '#b56ee0', '#f27cae'];

/** A blossom of five petals round a heart, facing `dir` out of the crown, at the radius `r` from (0, y, 0). */
function blossom(dir: THREE.Vector3, y: number, r: number, color: string): Part[] {
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const put = (g: THREE.BufferGeometry, c: string): Part => [g.applyQuaternion(turn).translate(dir.x * r, y + dir.y * r, dir.z * r), c];
  const out: Part[] = [put(new THREE.OctahedronGeometry(0.07).translate(0, 0, 0.05), HEART)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    out.push(put(new THREE.OctahedronGeometry(0.11).scale(1, 1, 0.45).translate(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0), color));
  }
  return out;
}

/** A candy tree in blossom at the origin: a caramel trunk, a crown of balls, flowers all over it. */
function tree(kind: number): Part[] {
  const out: Part[] = [[new THREE.CylinderGeometry(0.12, 0.2, 1.6, 7).translate(0, 0.8, 0), TRUNK]];
  const y = 2.1, crown = BLOOMS[kind % BLOOMS.length];
  out.push([new THREE.IcosahedronGeometry(0.75, 1).translate(0, y, 0), crown]);
  const n = 11;
  for (let i = 0; i < n; i++) {
    // spread over the crown, none under it
    const up = 1 - (1.4 * (i + 0.5)) / n, side = Math.sqrt(1 - up * up), a = i * 2.399;
    out.push(...blossom(new THREE.Vector3(Math.cos(a) * side, up, Math.sin(a) * side), y, 0.76, BLOOMS[(kind + 1 + (i % 3)) % BLOOMS.length]));
  }
  return out;
}

const PASTEL = ['#ff9ec4', '#8fd4ff', '#ffd36b', '#c9a2ff'];

/** A candy lollipop in blossom at the origin: a white stick, a round candy with a swirl ring, petals all round its rim. */
function lolly(kind: number): Part[] {
  const color = PASTEL[kind % PASTEL.length], y = 2.6;
  const out: Part[] = [
    [new THREE.CylinderGeometry(0.07, 0.09, y, 6).translate(0, y / 2, 0), CREAM],
    [new THREE.CylinderGeometry(0.62, 0.62, 0.26, 16).rotateX(Math.PI / 2).translate(0, y, 0), color],
  ];
  // the swirl and the heart, on both faces
  for (const side of [-1, 1]) {
    out.push([new THREE.TorusGeometry(0.34, 0.06, 5, 16).translate(0, y, side * 0.14), CREAM]);
    out.push([new THREE.OctahedronGeometry(0.13).scale(1, 1, 0.6).translate(0, y, side * 0.15), HEART]);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    out.push([new THREE.OctahedronGeometry(0.24).scale(1, 0.68, 0.5).rotateZ(a).translate(Math.cos(a) * 0.76, y + Math.sin(a) * 0.76, 0), i % 2 ? '#ffffff' : '#ffc6dd']);
  }
  return out;
}

/** A tulip at (x, z) of its clump: a stem, a leaf, a cup of three points. */
function tulip(x: number, z: number, h: number, color: string): Part[] {
  const out: Part[] = [
    [new THREE.CylinderGeometry(0.018, 0.022, h, 3).translate(x, h / 2, z), LEAF],
    [new THREE.OctahedronGeometry(0.11).scale(0.35, 1.3, 0.15).rotateZ(-0.5).translate(x + 0.06, 0.13, z), LEAF],
    [new THREE.CylinderGeometry(0.09, 0.05, 0.13, 5).translate(x, h + 0.05, z), color],
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    out.push([new THREE.ConeGeometry(0.045, 0.1, 4).translate(x + Math.cos(a) * 0.055, h + 0.16, z + Math.sin(a) * 0.055), color]);
  }
  return out;
}

const clump = (k: number): Part[] => [
  ...tulip(0, 0, 0.42, TULIP[k % TULIP.length]), ...tulip(0.22, 0.1, 0.32, TULIP[(k + 1) % TULIP.length]), ...tulip(-0.16, 0.2, 0.28, TULIP[(k + 2) % TULIP.length]),
];

/** The bed she planted: a ring of white icing, soil, candy flowers of two kinds in two halves. */
function bed(): Part[] {
  const out: Part[] = [
    [new THREE.TorusGeometry(0.75, 0.11, 6, 20).rotateX(Math.PI / 2).translate(0, 0.1, 0), CREAM],
    [new THREE.CylinderGeometry(0.75, 0.75, 0.08, 20).translate(0, 0.06, 0), SOIL],
  ];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399, d = 0.6 * Math.sqrt((i + 0.5) / 11), x = Math.cos(a) * d, z = Math.sin(a) * d, round = i % 2 === 0;
    out.push([new THREE.CylinderGeometry(0.018, 0.018, 0.4, 5).translate(x, 0.3, z), LEAF]);
    out.push([new THREE.CylinderGeometry(0.13, 0.13, 0.06, round ? 14 : 3).rotateX(0.9).translate(x, 0.55, z), x < 0 ? '#ff5a6e' : '#ffd54f']);
  }
  return out;
}

/** The parts stood at x, z on the ground y. */
const stand = (parts: Part[], x: number, y: number, z: number): Part[] => parts.map(([g, c]) => [g.translate(x, y, z), c]);

export interface SweetSpringPlaces {
  groundY(x: number, z: number): number;
  /** Polosatik's flowers are planted: their bed is by him. */
  made: boolean;
}

/** The spring's things of the Sweet Land as one mesh. */
export function buildSweetSpringPack(scene: THREE.Scene, p: SweetSpringPlaces): THREE.Mesh {
  const parts: Part[] = [];
  TREES.forEach((t, i) => parts.push(...stand(tree(i), t.x, p.groundY(t.x, t.z), t.z)));
  LOLLIES.forEach((t, i) => parts.push(...stand(lolly(i), t.x, p.groundY(t.x, t.z), t.z)));
  TULIPS.forEach((t, i) => parts.push(...stand(clump(i), t.x, p.groundY(t.x, t.z), t.z)));
  if (p.made) parts.push(...stand(bed(), BED.x, p.groundY(BED.x, BED.z), BED.z));
  const geo = paint(parts);
  for (const [g] of parts) g.dispose();
  geo.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true });
  material.userData.noSnow = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'spring-pack';
  mesh.userData.noSnow = true;
  mesh.receiveShadow = true;     // casts none: a shadow would be a draw call more in the sun's pass
  scene.add(mesh);
  return mesh;
}
