/**
 * The summer of the Sweet Land (WORLD-31 step 6 and the summer details of 2026-12-12): the land's usual colours, the
 * sheaves of the harvest by the mill (and, once Kakao's ears are counted - its sticker in the save - a great stook of them
 * by him), strawberries, the ice-cream cart, the picnic, the cherries and the sticks of the pinwheels (./summer-things.ts).
 * One geometry of vertex colours under one material: one draw call.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sheafGeometry } from '../../game/worldtasks/harvest';
import { ZONES } from './layout';
import { paint, type Part } from './landmarks';
import { summerThings } from './summer-things';

type Spot = { readonly x: number; readonly z: number };
const by = (x: number, z: number): Spot => ({ x: ZONES.mill.x + x, z: ZONES.mill.z + z });

/** The sheaves standing by the mill. */
export const SHEAVES: readonly Spot[] = [by(-6, 4), by(-6.9, 4.4), by(-6.3, 5.1), by(4.5, -6.5), by(5.3, -6.1), by(-8, -3), by(-8.7, -3.6)];
/** His stook: by Kakao, at his side. */
export const STOOK = by(-6, -1);

export interface SweetSummerPlaces {
  groundY(x: number, z: number): number;
  /** Kakao's ears are counted: the stook is by him. */
  made: boolean;
  /** Where the pinwheels stand (./summer-things.ts): their sticks are of this mesh. */
  wheels?: readonly (Spot & { yaw: number })[];
}

/** The harvest's sheaves and the summer details of the Sweet Land as one mesh. */
export function buildSweetSummerPack(scene: THREE.Scene, p: SweetSummerPlaces): THREE.Mesh {
  const one = sheafGeometry(), parts: THREE.BufferGeometry[] = [];
  const stand = (x: number, z: number, scale: number, lift = 0) => parts.push(one.clone().scale(scale, scale, scale).rotateY(x * 7 + z).translate(x, p.groundY(x, z) + lift, z));
  for (const t of SHEAVES) stand(t.x, t.z, 1.2);
  if (p.made) {
    // a ring of five, one over them
    for (let i = 0; i < 5; i++) stand(STOOK.x + Math.cos(i * 1.2566) * 0.4, STOOK.z + Math.sin(i * 1.2566) * 0.4, 1.3);
    stand(STOOK.x, STOOK.z, 1.3, 0.55);
  }
  // the details are painted as the sheaves are (no uv, vertex colours), so the two merge
  const things: Part[] = summerThings(p.groundY, p.wheels ?? []);
  parts.push(paint(things));
  for (const [g] of things) g.dispose();
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  one.dispose();
  geo.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true });
  material.userData.noSnow = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'summer-pack';
  mesh.userData.noSnow = true;
  mesh.receiveShadow = true;     // casts none: a shadow would be a draw call more in the sun's pass
  scene.add(mesh);
  return mesh;
}
