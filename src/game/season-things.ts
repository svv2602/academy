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

const SUN_PETAL = '#f7c21a', SUN_PETAL_DARK = '#e9a514', SUN_DISK = '#6a4220', SUN_STEM = '#5a9a36', SUN_LEAF = '#4f8f32';
/** The wicker of a basket and its darker rim. */
export const WICKER = '#c98d4a', WICKER_DARK = '#9b6532';
/** The bilberries: blue-black with a bloom. */
export const BILBERRY = '#3a3f8a';

/**
 * A sunflower `h` tall at x, y, z (the summer of the first world and of the hub): a stem, two broad leaves, a brown disk
 * ringed by twelve yellow petals, its face to `facing`, tipped a little up to the sun (and to the camera over her).
 */
export function sunflowerParts(out: THREE.BufferGeometry[], x: number, y: number, z: number, h: number, facing: number) {
  out.push(seasonPart(new THREE.CylinderGeometry(0.022, 0.032, h, 6), SUN_STEM, placeAt(x, y + h / 2, z)));
  for (const [s, t] of [[-1, 0.4], [1, 0.62]] as const) {
    out.push(seasonPart(new THREE.SphereGeometry(0.1, 6, 4).scale(1, 0.18, 1.6), SUN_LEAF, placeAt(x + Math.cos(facing + s) * 0.12, y + h * t, z - Math.sin(facing + s) * 0.12, facing + s + Math.PI / 2, 1, 1, 1, 0.3)));
  }
  const head = new THREE.Group();
  head.position.set(x, y + h, z);
  head.rotation.set(0, facing, 0);
  head.updateMatrixWorld();
  const face = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.35);
  const at = (local: THREE.Matrix4) => new THREE.Matrix4().multiplyMatrices(head.matrixWorld, face).multiply(local);
  out.push(seasonPart(new THREE.CylinderGeometry(0.14, 0.15, 0.06, 12), SUN_DISK, at(new THREE.Matrix4())));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r = 0.2;
    const local = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, 1));
    out.push(seasonPart(new THREE.OctahedronGeometry(0.075, 0).scale(1, 0.15, 0.4), i % 2 ? SUN_PETAL : SUN_PETAL_DARK, at(local)));
  }
}

/** A wicker basket full of bilberries at x, y, z, its handle across `facing`. */
export function berryBasketParts(out: THREE.BufferGeometry[], x: number, y: number, z: number, facing: number) {
  out.push(seasonPart(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 14, 1, true), WICKER, placeAt(x, y + 0.12, z, facing)));
  out.push(seasonPart(new THREE.CircleGeometry(0.33, 14).rotateX(-Math.PI / 2), BILBERRY, placeAt(x, y + 0.2, z, facing)));
  out.push(seasonPart(new THREE.TorusGeometry(0.33, 0.025, 4, 12, Math.PI), WICKER_DARK, placeAt(x, y + 0.22, z, facing)));
  out.push(seasonPart(new THREE.TorusGeometry(0.34, 0.03, 4, 14), WICKER_DARK, placeAt(x, y + 0.24, z, 0, 1, 1, 1, Math.PI / 2)));
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996, r = 0.27 * Math.sqrt((i + 0.5) / 16);
    out.push(seasonPart(new THREE.OctahedronGeometry(0.045, 0), BILBERRY, placeAt(x + Math.cos(a) * r, y + 0.23 + (1 - r / 0.27) * 0.04, z + Math.sin(a) * r)));
  }
}
