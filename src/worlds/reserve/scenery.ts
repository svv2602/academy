import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/util';
import { CLOCK, HOUSE, LANDMARKS, LANDS, type LandId } from './layout';
import { Batch } from './look/batch';
import { plantOak, plantTrees, scatterFlora, type Flora } from './look/flora';
import { groundMesh } from './look/ground';
import { desert, featherTuft, forest, heap, palm, polar, shore, steppe } from './look/lands';
import { scatter, type Put } from './look/places';
import { createWater } from './look/water';
import { house, houseLights, yard } from './look/yard';

/**
 * The look of «Заповідник» (docs/worlds/world-6.md): the ground of the five lands and the yard (./look/ground.ts), the
 * water (./look/water.ts), each land's own shapes in one batch of its own (./look/lands.ts, ./look/yard.ts), the trees
 * and stones of the first world's kit (./look/flora.ts) and a landmark in each land (named for tools/reserve-grey.mjs:
 * LANDMARKS).
 */

export interface Scenery {
  /** The landmark of each land (LANDMARKS), by its land. */
  landmarks: Record<LandId, THREE.Object3D>;
  /** Where the fan of the feathers opens in the finale: over the house's roof. */
  fanTop: THREE.Vector3;
  update(time: number): void;
}

/** m: how far from the look across the forest (below) a tree stands at least. */
const OPEN = 3.2;
/** m from (x, z) to the line the camera looks along from the forest's middle to the steppe's mound, a little behind too. */
function toOutlook(x: number, z: number): number {
  const f = LANDS.forest, dx = LANDS.steppe.x - f.x, dz = LANDS.steppe.z - f.z, len = Math.hypot(dx, dz);
  const along = Math.min(12, Math.max(-9, ((x - f.x) * dx + (z - f.z) * dz) / len));
  return Math.hypot(x - f.x - (dx / len) * along, z - f.z - (dz / len) * along);
}

/**
 * The forest's trees: the same places every time (their trunks are obstacles), clear of the outlook to the next land's
 * landmark - a crown over the camera hides the whole picture.
 */
export function forestTrees(): Put[] {
  const rnd = mulberry32(6060), out: Put[] = [];
  while (out.length < 14) {
    const a = rnd() * Math.PI * 2, r = 4 + rnd() * 9, s = 0.85 + rnd() * 0.35, rot = rnd() * 6.28;
    const x = LANDS.forest.x + Math.cos(a) * r, z = LANDS.forest.z + Math.sin(a) * r;
    if (toOutlook(x, z) >= OPEN) out.push({ x, z, s, rot });
  }
  return out;
}

/** Builds the scenery into `scene`; `block` takes the round obstacles a walker keeps out of. */
export function buildScenery(scene: THREE.Scene, flora: Flora, block: (x: number, z: number, r: number) => void): Scenery {
  scene.add(groundMesh());
  const water = createWater();
  scene.add(water.mesh);
  const batch = (name: string, fill: (b: Batch) => void) => {
    const b = new Batch();
    fill(b);
    const m = b.mesh(name);
    scene.add(m);
    return m;
  };
  batch('reserve-yard', (b) => {
    yard(b, block);
    // the feather's clock by the oasis: a stone stand with a face of its hours
    const face = new THREE.CylinderGeometry(1.2, 1.2, 0.2, 24).rotateX(Math.PI / 2);
    b.add(face, '#f7f1e0', CLOCK.x, 1.6, CLOCK.z);
    b.add(new THREE.TorusGeometry(1.2, 0.13, 6, 24), '#bda27c', CLOCK.x, 1.6, CLOCK.z);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.add(new THREE.BoxGeometry(0.07, i % 3 ? 0.14 : 0.26, 0.04).rotateZ(-a), '#6b4a30', CLOCK.x + Math.sin(a) * 0.92, 1.6 + Math.cos(a) * 0.92, CLOCK.z - 0.11);
    }
    b.add(new THREE.CylinderGeometry(0.14, 0.24, 1.6, 8), '#bda27c', CLOCK.x, 0.8, CLOCK.z + 0.15);
    block(CLOCK.x, CLOCK.z, 0.4);
  });
  batch('reserve-forest', (b) => forest(b, block));
  batch('reserve-steppe', steppe);
  batch('reserve-shore', (b) => shore(b, block));
  batch('reserve-desert', (b) => desert(b, block));
  batch('reserve-polar', polar);

  const trees = forestTrees();
  for (const t of trees) block(t.x, t.z, 0.5);
  plantTrees(scene, flora, trees);
  scatterFlora(scene, flora);

  // the steppe's feather grass: one tuft, many places
  const tuft = mergeGeometries(featherTuft().map((g) => g.toNonIndexed()))!;
  tuft.computeVertexNormals();
  const tufts = scatter(81, 120, LANDS.steppe, 14.5, 1.5);
  const feather = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ color: '#cdb968', roughness: 0.9 }), tufts.length);
  feather.name = 'reserve-feather-grass';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  tufts.forEach((t, i) => feather.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, 0, t.z), q.setFromAxisAngle(up, t.rot), new THREE.Vector3(t.s * 0.8, t.s * 0.75, t.s * 0.8))));
  feather.receiveShadow = true;
  scene.add(feather);

  // the landmarks, named for the measurements
  const lm = (name: string, m: THREE.Mesh, x: number, y: number, z: number) => {
    m.position.set(x, y, z); m.name = name;
    scene.add(m);
    return m;
  };
  const keeper = lm(LANDMARKS.yard, house().mesh(''), HOUSE.x, 0, HOUSE.z);
  scene.add(houseLights());
  for (let i = -1; i <= 1; i++) block(HOUSE.x + i * 2, HOUSE.z, 1.9);
  const oakX = LANDS.forest.x - 2, oakZ = LANDS.forest.z - 3;
  const oak = plantOak(scene, flora, oakX, oakZ, LANDMARKS.forest);
  block(oakX, oakZ, 1);
  // (the mound's middle and radius are ./secrets.ts MOUND: the burrow of the chest is in its far side)
  const hill = new Batch();
  hill.add(new THREE.SphereGeometry(4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), '#c4b262', 0, 0, 0);
  hill.add(heap(2.2, 0.5, 1, 4), '#d6c374', 0.3, 2.12, 0.2);
  for (const [x, y, z] of [[1.6, 2.05, 1.6], [-1.9, 2.0, 1.2], [0.4, 2.5, 0.4], [-0.8, 2.35, -1.2], [2.4, 1.7, -0.6], [-2.7, 1.55, -0.4]] as const)
    for (const g of featherTuft()) hill.add(g, '#d8c574', x, y, z);
  const mound = lm(LANDMARKS.steppe, hill.mesh(''), LANDS.steppe.x - 2, 0, LANDS.steppe.z - 8);
  block(mound.position.x, mound.position.z, 3.6);
  const sand = new Batch();
  sand.add(heap(5, 2.5, 0.6, 12), '#e6d39c', 0, 0, 0);
  sand.add(heap(2.6, 1.3, 0.7, 13), '#efdfae', 2.6, 0, 0.6);
  for (const [x, y, z] of [[-0.6, 2.25, 0], [0.9, 2.2, 0.5], [-2.2, 1.75, 0.4], [2.8, 1.15, 0.8], [0.2, 2.35, -0.6]] as const)
    for (const g of featherTuft()) sand.add(g, '#a9bd5e', x, y, z);
  const duneBig = lm(LANDMARKS.shore, sand.mesh(''), LANDS.shore.x - 3, 0, LANDS.shore.z - 9);
  block(duneBig.position.x, duneBig.position.z, 3);
  const tall = new Batch();
  palm(tall, 0, 0, 7, 0.6, 1.6, 0.03);
  const palmX = LANDS.desert.x - 4, palmZ = LANDS.desert.z + 8;
  const big = lm(LANDMARKS.desert, tall.mesh(''), palmX, 0, palmZ);
  block(palmX, palmZ, 0.6);
  const ice = new Batch(), peaks = [[0, 0, 2.6, 7.2], [1.7, 0.8, 1.7, 4.4], [-1.8, 0.5, 1.5, 3.8], [0.5, -1.4, 1.6, 3.2]] as const;
  peaks.forEach(([x, z, r, h], i) => ice.add(new THREE.ConeGeometry(r, h, 5).rotateY(i * 1.3), ['#c9dfee', '#b6d2e6', '#d6e6f2', '#bdd6e8'][i], x, h / 2, z));
  ice.add(new THREE.CylinderGeometry(3.7, 3.9, 0.08, 14), '#8fc0da', 0, 0.02, 0);
  ice.add(new THREE.CylinderGeometry(3.1, 3.4, 0.35, 9), '#d0e2ee', 0, 0.18, 0);
  const bergX = LANDS.polar.x - 7, bergZ = LANDS.polar.z - 5;
  const berg = lm(LANDMARKS.polar, ice.mesh(''), bergX, 0, bergZ);
  block(bergX, bergZ, 2.6);

  return {
    landmarks: { yard: keeper, forest: oak, steppe: mound, shore: duneBig, desert: big, polar: berg },
    fanTop: new THREE.Vector3(HOUSE.x, HOUSE.h + 2.6, HOUSE.z),
    update: water.update,
  };
}
