/**
 * The parts of the shapes of the building (./pieces.ts, ./season-gifts.ts): a box or a round of one colour, moved into
 * place; non-indexed, a colour a vertex, no uv - merged, a shape is one geometry its copies tint.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../core/style';

export type Part = THREE.BufferGeometry;
export const coloured = (g: THREE.BufferGeometry, colour: string): Part => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
};
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string, ry = 0) =>
  coloured(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), colour);
export const gem = (r: number, x: number, y: number, z: number, colour: string) => coloured(new THREE.OctahedronGeometry(r, 0).translate(x, y, z), colour);
export const post = (r: number, h: number, x: number, y: number, z: number, colour: string) => coloured(new THREE.CylinderGeometry(r, r, h, 6).translate(x, y + h / 2, z), colour);
export const merge = (parts: Part[]) => mergeGeometries(parts, false)!;
export const ball = (r: number, x: number, y: number, z: number, colour: string, sx = 1, sy = 1, sz = 1) =>
  coloured(new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z), colour);
/** A log along x (or z), its middle at x, y, z. */
export const log = (len: number, r: number, x: number, y: number, z: number, colour: string, alongZ = false) =>
  coloured(new THREE.CylinderGeometry(r, r, len, 5).rotateZ(Math.PI / 2).rotateY(alongZ ? Math.PI / 2 : 0).translate(x, y, z), colour);
/** The lantern's light: one place for every lantern, so the world's lanterns light in the lantern's glowing mesh (./render.ts). */
export const lampGlow = () => gem(0.09, 0, 1.44, 0, PALETTE.goldGlow);
