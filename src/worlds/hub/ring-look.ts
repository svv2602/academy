import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { staticGeo } from '../../core/assets';
import { propMaterial } from '../../core/materials';
import { mulberry32 } from '../../core/util';
import { RADIUS } from './layout';

/**
 * The ring of the forest that closes the edge of the hub's glade (WORLD-10; the customer's word of 2026-12-07, «да, 1-4
 * делаем после публикации», the first of the four): the first world's far ring - the kit's leafy trees simplified
 * (`_far`) and its spruce, of different sizes, turns and shades - with the kit's rocks among them, where the grey build had
 * cones on cylinders and dodecahedra. The models are the first world's, in the installation (R31): nothing of its own.
 *
 * The budget (the hub is at its 80 draw calls on the fourth stage, docs/perf.md): the ring casts no shadow and is baked,
 * colours in the vertices, into RING_SECTORS static meshes of one material - a twelfth of the ring each, so the frame
 * draws only the ones it sees (a whole ring, or a quarter, whose bounding sphere reaches behind the camera, would draw
 * all its triangles in every frame). The grey ring drew three instanced meshes, each twice with its shadow. Measured
 * at q2 (2026-12-07, the fourth stage, the budget's arrival): 75 draw calls as before, 173k -> 198k triangles.
 */

/**
 * The trees of the ring: the model, its height (m), how many of the trees it is in (the spruce fewest: 1911 triangles)
 * and its shade (lightness added): out of the haze, 22-32 m off, the kit's greens are light - the ring is a wall of the
 * forest, darker than the glade, the spruce darkest.
 */
export const RING_TREES: readonly (readonly [string, number, number, number])[] = [
  ['nature_pack/CommonTree_3_far', 6.5, 3, -0.06], ['nature_pack/CommonTree_4_far', 6.5, 3, -0.06], ['nature_pack/PineTree_1', 8.5, 1, -0.16],
];
/** The scale of a tree of the ring and of a rock: the least and how much more at most (big: the gaps close). */
const TREE_S = [1, 0.55] as const, ROCK_S = [0.8, 0.6] as const;
/** The rocks of the ring: the kit's, in a grey of their own (the kit's are textured: the ring has one material). */
export const RING_ROCKS: readonly string[] = ['nature2/RockMedium1', 'nature2/RockMedium2', 'nature2/RockMedium3'];
const ROCK_H = 1.4, ROCK_GREY = '#9a968e';
/** The two rows: the radius of each (m, from the middle) and how many places it has; every fifth place is a rock. */
export const RING_ROWS: readonly (readonly [number, number])[] = [[RADIUS + 2.5, 34], [RADIUS + 7, 40]];
/** The pieces of the ring, each its own mesh. */
export const RING_SECTORS = 12;
/** The triangles of the whole ring (the test counts them with the models' real sizes). */
export const RING_BUDGET = { triangles: 62_000 } as const;

/** One thing of the ring: where, its scale and turn, which model (`rock`: of RING_ROCKS, else of RING_TREES), its shade. */
export interface RingItem { x: number; z: number; s: number; rot: number; kind: number; rock: boolean; hue: number; light: number }

/** Where the ring puts what. Pure and deterministic: the same ring at every run. */
export function placeRing(rnd: () => number = mulberry32(7)): RingItem[] {
  const weights = RING_TREES.map((t) => t[2]), sum = weights.reduce((a, b) => a + b, 0), out: RingItem[] = [];
  for (const [r, n] of RING_ROWS) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.12, rr = r + rnd() * 2.5, k = rnd();
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr, rot = rnd() * Math.PI * 2, hue = (rnd() - 0.5) * 0.04, light = (rnd() - 0.5) * 0.12;
      if (i % 5 === 2) { out.push({ x, z, s: ROCK_S[0] + k * ROCK_S[1], rot, kind: Math.floor(rnd() * RING_ROCKS.length), rock: true, hue, light }); continue; }
      let pick = rnd() * sum, kind = 0;
      while ((pick -= weights[kind]) > 0) kind++;
      out.push({ x, z, s: TREE_S[0] + k * TREE_S[1], rot, kind, rock: false, hue, light: light + RING_TREES[kind][3] });
    }
  }
  return out;
}

/** The piece of the ring a thing at (x, z) is in. */
export const sectorOf = (x: number, z: number) => Math.floor(((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / RING_SECTORS)) % RING_SECTORS;

export interface RingLoads { trees: THREE.BufferGeometry[]; rocks: THREE.BufferGeometry[] }
/** The models of the ring, colours in their vertices (`staticGeo`). */
export async function loadRingLook(): Promise<RingLoads> {
  const [trees, rocks] = await Promise.all([
    Promise.all(RING_TREES.map(([p, h]) => staticGeo(p, h))),
    Promise.all(RING_ROCKS.map((p) => staticGeo(p, ROCK_H, { Rocks: ROCK_GREY }))),
  ]);
  return { trees, rocks };
}

/** One thing baked where it stands, its shade in its colours. */
function bake(geo: THREE.BufferGeometry, it: RingItem, m: THREE.Matrix4, c: THREE.Color): THREE.BufferGeometry {
  const g = geo.clone();
  g.applyMatrix4(m.makeRotationY(it.rot).scale(new THREE.Vector3(it.s, it.s, it.s)).setPosition(it.x, 0, it.z));
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < col.count; i++) {
    c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).offsetHSL(it.hue, 0, it.light);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}

/** The ring as the hub draws it: RING_SECTORS meshes, no shadow cast. Returns them (the test counts their triangles). */
export function buildRingLook(scene: THREE.Scene, loads: RingLoads, items: readonly RingItem[] = placeRing()): THREE.Mesh[] {
  const parts: THREE.BufferGeometry[][] = Array.from({ length: RING_SECTORS }, () => []);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (const it of items) parts[sectorOf(it.x, it.z)].push(bake((it.rock ? loads.rocks : loads.trees)[it.kind], it, m, c));
  const material = propMaterial();
  return parts.map((list, k) => {
    const geo = mergeGeometries(list, false)!;
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = `hub-ring-${k}`;
    mesh.castShadow = false; mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });
}
