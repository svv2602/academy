/**
 * The things of a season of a place in one pack (WORLD-31, docs/worlds/seasons.md «Бюджет»: the things of a season - a
 * snowman, a sled, a basket, sheaves, pumpkins, heaps of leaves - in one pack a place, with no shadow: one draw call).
 * The world builds its parts of the shapes of three.js with `seasonPart` (a colour of its vertices a part) and gives them
 * to `buildSeasonPack` once, on its entry into the season: one geometry, one material, its colours its own (no snow of the
 * shader on it, ./snow.ts), received shadow, none cast (a shadow would be a call more in the sun's pass).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from '../core/style';

/** A shape of three.js placed by `at` and painted `color` all over (its own geometry is used up). */
export function seasonPart(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, at: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(at);
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.dispose();
  return g;
}

/** A place: at x, y, z, turned `ry` round the up and `rx` round the across, scaled sx, sy, sz. */
export const placeAt = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(sx, sy, sz));

/** The parts as one mesh named `name` in `scene` (the parts are used up). */
export function buildSeasonPack(scene: THREE.Object3D, parts: THREE.BufferGeometry[], name: string): THREE.Mesh {
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  const material = mat.own('cloth', '#ffffff');
  (material as THREE.MeshStandardMaterial).vertexColors = true;
  material.userData.noSnow = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.userData.noSnow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
