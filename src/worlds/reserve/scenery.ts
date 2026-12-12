import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLOCK, HOUSE, LANDMARKS, LANDS, LAND_IDS, RADIUS, RINK, RINK_FAR, type LandId } from './layout';

/**
 * The look of «Заповідник» in its grey build (WORLD-12, step 1): the five lands and the yard as discs of their own
 * ground, a landmark in each (named for tools/reserve-grey.mjs: LANDMARKS) and a few simple things of each land -
 * the forest's trees, the steppe's mound, the shore's dune and water, the desert's dunes and palms by the oasis, the
 * polar land's ice and berg. Shapes only, no file: everything that does not move is merged into one mesh of vertex
 * colours (one draw call), the landmarks stay apart (the measurements look for them by name). The look of each land
 * (step 2) replaces this.
 */

/**
 * The ground colour of each land, and of the grass round them. The polar land's snow and ice are a cool grey-blue, not
 * white: lit near-white blurs under the bloom (src/core/renderer.ts) and drowned its northern lights.
 */
export const GROUND: Record<LandId | 'grass', string> = {
  grass: '#9cc77a', yard: '#c9b48a', forest: '#5f9a4f', steppe: '#d8c77a', shore: '#ecdcaa', desert: '#f0cf8a', polar: '#d6e3ec',
};

/** The parts of one merged mesh: each geometry painted in one colour (its vertices), moved into place. */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rotY = 0): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.rotateY(rotY); g.translate(x, y, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.parts.push(g);
  }
  /** The parts merged into one geometry (the caller's mesh and material). */
  geometry(): THREE.BufferGeometry { return mergeGeometries(this.parts, false)!; }
  mesh(name: string): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.parts, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

/** A small random of its own, so that the grey build stands the same every time. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export interface Scenery {
  /** The landmark of each land (LANDMARKS), by its land. */
  landmarks: Record<LandId, THREE.Object3D>;
  /** Where the fan of the feathers opens in the finale: over the house's roof. */
  fanTop: THREE.Vector3;
}

/**
 * Builds the scenery into `scene`; `block` takes the round obstacles a walker keeps out of (the house, the trunks,
 * the palms, the berg). The ground is a disc of grass of the reserve's radius with the lands' discs over it.
 */
export function buildScenery(scene: THREE.Scene, block: (x: number, z: number, r: number) => void): Scenery {
  const ground = new Batch(), things = new Batch(), rand = rng(6060);
  const flat = (r: number, seg = 40) => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2);
  ground.add(flat(RADIUS + 30, 64), GROUND.grass, 0, 0, 0);
  for (const id of LAND_IDS) ground.add(flat(LANDS[id].r, 36), GROUND[id], LANDS[id].x, 0.01, LANDS[id].z);
  // the shore's sea along its far edge, the rink's ice
  ground.add(flat(9, 28), '#7fc4e0', LANDS.shore.x + 9, 0.02, LANDS.shore.z - 6);
  ground.add(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), '#bfd9e8', RINK.x, 0.02, RINK.z);
  ground.add(flat(3, 20), '#7fc4e0', LANDS.desert.x - 6, 0.02, LANDS.desert.z + 5);   // the oasis's pool

  // the forest: oaks and firs round its middle, a stump-feeder
  const trunk = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6), crown = new THREE.IcosahedronGeometry(1.6, 0), fir = new THREE.ConeGeometry(1.3, 3.6, 6);
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2, r = 4 + rand() * 9, x = LANDS.forest.x + Math.cos(a) * r, z = LANDS.forest.z + Math.sin(a) * r;
    things.add(trunk, '#7a5534', x, 1.2, z);
    if (i % 2) things.add(crown, '#4f8a3c', x, 3.2, z); else things.add(fir, '#3f7a4a', x, 3.6, z);
    block(x, z, 0.5);
  }
  // the steppe: feather grass tufts, burrows, sunflowers at the edge
  const tuft = new THREE.ConeGeometry(0.25, 0.8, 4), hole = new THREE.CylinderGeometry(0.35, 0.35, 0.05, 8), sun = new THREE.CylinderGeometry(0.06, 0.06, 1.6, 4), head = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 8).rotateX(Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 13;
    things.add(tuft, '#e6d89a', LANDS.steppe.x + Math.cos(a) * r, 0.4, LANDS.steppe.z + Math.sin(a) * r, rand() * 6);
  }
  for (let i = 0; i < 6; i++) things.add(hole, '#5a4632', LANDS.steppe.x - 6 + i * 2.2, 0.03, LANDS.steppe.z + 2 + (i % 2) * 1.5);
  for (let i = 0; i < 5; i++) { const x = LANDS.steppe.x + 8 + i * 1.1, z = LANDS.steppe.z - 6 + i * 0.7; things.add(sun, '#5d8a3a', x, 0.8, z); things.add(head, '#f2c230', x, 1.65, z); }
  // the shore: stones with the gulls' white tops
  const stone = new THREE.DodecahedronGeometry(0.7, 0);
  for (let i = 0; i < 6; i++) { const x = LANDS.shore.x - 4 + i * 1.6, z = LANDS.shore.z + 7 - (i % 3); things.add(stone, '#9a9a94', x, 0.4, z); block(x, z, 0.6); }
  // the desert: dunes (low half-spheres), palms by the oasis, a stone
  const dune = new THREE.SphereGeometry(3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 0.6);
  for (let i = 0; i < 4; i++) things.add(dune, '#e8c27a', LANDS.desert.x + 5 - i * 3, 0, LANDS.desert.z - 6 + i * 3.5, i);
  const palmTrunk = new THREE.CylinderGeometry(0.18, 0.28, 3.6, 6), palmTop = new THREE.ConeGeometry(1.6, 0.6, 6);
  for (let i = 0; i < 3; i++) { const x = LANDS.desert.x - 8 + i * 1.8, z = LANDS.desert.z + 3 + (i % 2) * 2.4; things.add(palmTrunk, '#9a7748', x, 1.8, z); things.add(palmTop, '#5f9a4f', x, 3.7, z); block(x, z, 0.4); }
  // the polar land: hummocks of ice round the rink
  const hummock = new THREE.TetrahedronGeometry(0.9, 0);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = RINK.x + Math.cos(a) * 6.5, z = RINK.z + Math.sin(a) * 6.5; things.add(hummock, '#c9dce8', x, 0.5, z, i); }
  // the yard: two pens (low rails) west and east of the house, the trail camera's table south-west
  const rail = new THREE.BoxGeometry(4, 0.1, 0.1), post = new THREE.CylinderGeometry(0.07, 0.07, 0.9, 5);
  for (const sx of [-1, 1]) {
    const cx = sx * 7, cz = -2;
    for (const dz of [-2, 2]) for (const y of [0.4, 0.8]) things.add(rail, '#a07a50', cx, y, cz + dz);
    for (const dx of [-2, 2]) for (const dz of [-2, 2]) { things.add(post, '#8a6440', cx + dx, 0.45, cz + dz); block(cx + dx, cz + dz, 0.15); }
  }
  things.add(new THREE.BoxGeometry(1.4, 0.8, 0.8), '#a07a50', -5, 0.4, 5);
  // the feeding clock's stand by the oasis, the far edge of the rink
  things.add(new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16).rotateX(Math.PI / 2), '#f7f1e0', CLOCK.x, 1.6, CLOCK.z);
  things.add(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 6), '#8a6440', CLOCK.x, 0.8, CLOCK.z + 0.15);
  block(CLOCK.x, CLOCK.z, 0.4);
  things.add(new THREE.CylinderGeometry(0.6, 0.8, 0.4, 8), '#ffffff', RINK_FAR.x, 0.2, RINK_FAR.z);

  scene.add(ground.mesh('reserve-ground'), things.mesh('reserve-things'));
  (scene.getObjectByName('reserve-ground') as THREE.Mesh).castShadow = false;

  // the landmarks, one mesh each (named for the measurements)
  const lm = (name: string, geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }));
    m.position.set(x, y, z); m.name = name; m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  // the keeper's house: walls and a roof in one geometry
  const walls = new THREE.BoxGeometry(HOUSE.w, HOUSE.h, HOUSE.d).translate(0, HOUSE.h / 2, 0).toNonIndexed();
  const roof = new THREE.ConeGeometry(HOUSE.w * 0.75, 2, 4).rotateY(Math.PI / 4).scale(1, 1, HOUSE.d / HOUSE.w).translate(0, HOUSE.h + 1, 0).toNonIndexed();
  const house = lm(LANDMARKS.yard, mergeGeometries([walls, roof], false)!, '#b98a5a', HOUSE.x, 0, HOUSE.z);
  for (let i = -1; i <= 1; i++) block(HOUSE.x + i * 2, HOUSE.z, 1.9);
  const oakX = LANDS.forest.x - 2, oakZ = LANDS.forest.z - 3;
  const oak = lm(LANDMARKS.forest, mergeGeometries([new THREE.CylinderGeometry(0.6, 0.9, 5, 7).translate(0, 2.5, 0).toNonIndexed(), new THREE.IcosahedronGeometry(3.4, 0).translate(0, 6.5, 0)], false)!, '#4a7f3a', oakX, 0, oakZ);
  block(oakX, oakZ, 1);
  // (its middle and radius are ./secrets.ts MOUND: the burrow of the chest is in its far side)
  const mound = lm(LANDMARKS.steppe, new THREE.SphereGeometry(4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), '#c9b56a', LANDS.steppe.x - 2, 0, LANDS.steppe.z - 8);
  block(mound.position.x, mound.position.z, 3.6);
  const duneBig = lm(LANDMARKS.shore, new THREE.SphereGeometry(5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 0.6), '#e6d39c', LANDS.shore.x - 3, 0, LANDS.shore.z - 9);
  block(duneBig.position.x, duneBig.position.z, 3);
  const palmX = LANDS.desert.x - 4, palmZ = LANDS.desert.z + 8;
  const palm = lm(LANDMARKS.desert, mergeGeometries([new THREE.CylinderGeometry(0.3, 0.45, 7, 6).translate(0, 3.5, 0).toNonIndexed(), new THREE.ConeGeometry(2.6, 1, 7).translate(0, 7.2, 0).toNonIndexed()], false)!, '#6aa050', palmX, 0, palmZ);
  block(palmX, palmZ, 0.6);
  const bergX = LANDS.polar.x - 7, bergZ = LANDS.polar.z - 5;
  const berg = lm(LANDMARKS.polar, new THREE.OctahedronGeometry(3, 0).scale(1, 1.6, 1), '#cfe0ec', bergX, 2.5, bergZ);
  block(bergX, bergZ, 2.6);

  return {
    landmarks: { yard: house, forest: oak, steppe: mound, shore: duneBig, desert: palm, polar: berg },
    fanTop: new THREE.Vector3(HOUSE.x, HOUSE.h + 2.6, HOUSE.z),
  };
}
