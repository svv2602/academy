/**
 * The talking tree, Old Ash (the review of the residents' looks, 2026-12-10; the customer's word of that day «если это
 * улучшает восприятие ребенком игры - однозначно да, и не только для королевы, но и для других персонажей»): a face a
 * child reads as a kind old one - eyes with pupils, brows of twigs, a smile, a beard of moss - two branches for arms and
 * an uneven crown. Not a face of bark with a hollow for a mouth, and it does not walk. One mesh painted by its vertices:
 * one draw call (and one in the shadow pass) where the trunk, the crown and the two eyes were four.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint } from '../../game/regalia';

/** The colours of its parts. */
export const ASH_COLOURS = {
  bark: '#7d6248', barkDark: '#4e3a29', mouth: '#3a2a1e', eye: '#fffbe8', pupil: '#2b2233', moss: '#6fa65a',
  crown: ['#5c8f5a', '#6b9e5f', '#4f8250', '#679c63'],
} as const;

/** Places a geometry: scale, then turn (x, y, z), then move. */
function put(g: THREE.BufferGeometry, [x, y, z]: readonly number[], rot: readonly number[] = [0, 0, 0], s: readonly number[] = [1, 1, 1]): THREE.BufferGeometry {
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])), new THREE.Vector3(s[0], s[1], s[2])));
}

/** Old Ash standing at the origin, its face to +z; 8.5 m of trunk, the crown up to about 15 m. */
export function ashGeometry(): THREE.BufferGeometry {
  const C = ASH_COLOURS, parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, colour: string) => parts.push(paint(g, colour));
  add(new THREE.CylinderGeometry(1.2, 1.5, 8.5, 9).translate(0, 4.25, 0), C.bark);
  // the crown: one big ball and three smaller ones beside it, each its own green
  add(new THREE.IcosahedronGeometry(4.4, 0).translate(0, 11, 0), C.crown[0]);
  add(new THREE.IcosahedronGeometry(2.8, 0).translate(-3.2, 10, 0.8), C.crown[1]);
  add(new THREE.IcosahedronGeometry(2.6, 0).translate(3.3, 10.6, -0.6), C.crown[2]);
  add(new THREE.IcosahedronGeometry(2.3, 0).translate(0.6, 14.4, 0.4), C.crown[3]);
  // two branches for arms, up and out, a tuft of leaves at the end of each
  for (const sx of [-1, 1]) {
    add(put(new THREE.CylinderGeometry(0.1, 0.22, 2.4, 6), [sx * 2.0, 5.6, 0.3], [0, 0, -sx * 0.95]), C.bark);
    add(new THREE.IcosahedronGeometry(0.7, 0).translate(sx * 3.0, 6.4, 0.3), C.crown[1]);
  }
  // the face, at the height of a child's look up: eyes with pupils and a spark, brows of twigs, a smile, a beard of moss
  for (const sx of [-1, 1]) {
    add(new THREE.SphereGeometry(0.27, 10, 8).translate(sx * 0.48, 3.45, 1.3), C.eye);
    add(new THREE.SphereGeometry(0.15, 8, 6).translate(sx * 0.46, 3.42, 1.5), C.pupil);
    add(new THREE.SphereGeometry(0.045, 6, 4).translate(sx * 0.46 + 0.05, 3.49, 1.63), C.eye);
    add(put(new THREE.BoxGeometry(0.6, 0.13, 0.16), [sx * 0.5, 3.86, 1.36], [0, 0, -sx * 0.22]), C.barkDark);
  }
  add(put(new THREE.TorusGeometry(0.34, 0.065, 5, 12, Math.PI), [0, 3.08, 1.38], [0, 0, Math.PI]), C.mouth);
  // the beard: three locks of moss from under the smile, the middle one the longest
  for (const [x, len, tilt] of [[0, 1.5, 0], [-0.32, 1.1, -0.22], [0.32, 1.1, 0.22]] as const) {
    add(put(new THREE.ConeGeometry(0.3, len, 6), [x, 2.62 - len / 2, 1.3], [Math.PI, 0, tilt], [1, 1, 0.55]), C.moss);
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
