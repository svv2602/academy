/**
 * The Sweet Land in its winter (WORLD-31 step 4, docs/worlds/seasons.md «Облик по местам»: powdered sugar in place of
 * snow): the snow of the shaders on what faces the sky (src/game/snow.ts, no draw call), a cooler light; the ground
 * takes its powder by its own colours (./terrain.ts), the specks round her fall as flakes (./life.ts), the grass is
 * under the powder, the candy flowers in a frost. Indoors, the river, the figurine and everyone living stay as they are.
 */
import * as THREE from 'three';
import { FLOWER_FROST, coverScene } from '../../game/snow';
import { LIFE_MESHES } from './life';
import { inRoom } from './terrain';

/** The lights' colours in the winter: a paler sun, a lilac-blue sky, the powder's own light from below. */
export const SWEET_WINTER_LIGHT = { sun: '#fff1ee', sky: '#eee8ff', ground: '#eceef8' } as const;

/**
 * How much of the powder the land's things take: a cap on top, their own colours under it (at 1 the domes, the cakes and
 * the roofs went white and merged with the ground; the customer chose the softer look, 2026-12-14). The hills of cream
 * take all of it: their caps are what reads as winter.
 */
export const THING_FROST = 0.6;

/** What of the scene takes no powder by its name (the river flows as chocolate, the figurine and its picture stay). */
const BARE = new Set(['chocolate-river', 'pastila-figure', 'pastila-half', 'sweet-clouds']);

/**
 * Gives the things indoors materials of their own, bare of powder. A material is shared through the land (the painted
 * shapes' - and the magic's copy of it, ./magic.ts, which the room wears too), and a thing left bare keeps its material
 * bare everywhere (src/game/snow.ts `coverScene`): without a copy the whole land would lose its powder with the room.
 */
function bareIndoors(scene: THREE.Scene) {
  const copies = new Map<THREE.Material, THREE.Material>(), p = new THREE.Vector3();
  const copy = (m: THREE.Material) => {
    let c = copies.get(m);
    if (!c) {
      c = m.clone();
      c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;   // clone() leaves them
      c.userData.noSnow = true;
      copies.set(m, c);
    }
    return c;
  };
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // where its shape is, not where the mesh stands: the room is one mesh at the origin, its shape in the land's metres
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox!.getCenter(p).applyMatrix4(mesh.matrixWorld);
    if (inRoom(p.x, p.z)) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
  });
}

/**
 * Lays the winter on the land once everything stands; `skip` names the heroine, the cat and the characters. Returns how
 * many materials took the powder.
 */
export function dressSweetWinter(scene: THREE.Scene, sun: THREE.DirectionalLight, skip: (o: THREE.Object3D) => boolean): number {
  sun.color.set(SWEET_WINTER_LIGHT.sun);
  scene.traverse((o) => {
    if (o instanceof THREE.HemisphereLight) { o.color.set(SWEET_WINTER_LIGHT.sky); o.groundColor.set(SWEET_WINTER_LIGHT.ground); }
  });
  scene.updateMatrixWorld(true);
  bareIndoors(scene);
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (o.name === LIFE_MESHES[0] || o.name === LIFE_MESHES[1]) o.userData.snowK = FLOWER_FROST;
    if (o.name === LIFE_MESHES[2]) o.visible = false;
    // the creatures and the critters are instanced meshes of the name `sweet-<kind>`: everyone living stays as they are
    const living = (o as THREE.InstancedMesh).isInstancedMesh && o.name.startsWith('sweet-') && !(LIFE_MESHES as readonly string[]).includes(o.name);
    if (living || o.name === 'sweet-ground' || BARE.has(o.name)) o.userData.noSnow = true;
    else if (o.userData.snowK === undefined && !/^cream-/.test(o.name)) o.userData.snowK = THING_FROST;
  });
  return coverScene(scene, skip);
}
