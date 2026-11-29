/**
 * The garden by the Tree in the hub (part C3 of the cauldron, src/game/garden.ts): five beds in a row behind the Great
 * Tree (the one stretch of the glade the passages, the arrivals, the roots, the stump and the bushes leave clear,
 * ./garden-look.test.ts), a world's bed each, left to right in the worlds' order. A bed is a box of earth; on it a seed
 * mound, a sprout, or a ripe bush with its fruits not picked yet, of its fruit's colour, glowing a little (the `glow` of
 * the nests' material). A bed of a world not open is not there.
 *
 * Drawn in the nests' call (./arch-look.ts `buildNestLook`, as the cauldron and its call): each bed one geometry of a
 * fixed number of vertices - the parts it does not show now collapsed to a point under the ground - written again in
 * place (`paintBed`) as it grows or a fruit is picked: no call of its own.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GARDEN_BEDS, GARDEN_FRUITS, type BedStage } from '../../game/garden';
import { COLLECT_KINDS } from '../../game/collections';

/** Where the row stands (its middle) and how far apart the beds are; a bed's size. */
export const GARDEN = { z: -8.5, step: 1.4, w: 1.1, d: 0.8, h: 0.18 } as const;
/** A bed's middle, in the map's metres. */
export const bedAt = (i: number) => ({ x: (i - (GARDEN_BEDS.length - 1) / 2) * GARDEN.step, z: GARDEN.z });
/** The glow of a ripe bush's fruits. */
export const FRUIT_GLOW = 0.35;

const paint = (g: THREE.BufferGeometry, hex: string, glow = 0) => {
  const s = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = s.getAttribute('position').count;
  const col = new Float32Array(n * 3), gl = new Float32Array(n).fill(glow);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  s.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
  s.deleteAttribute('uv');
  if (s !== g) g.dispose();
  return s;
};
/** A part not shown: every vertex at one point under the ground (it draws nothing). */
const hide = (g: THREE.BufferGeometry) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setXYZ(i, 0, -1, 0); return g; };

/** What a bed shows: not there (its world not open), or its stage and the fruits left on a ripe bush. */
export interface BedLook { shown: boolean; stage: BedStage; fruits: number }

/** The geometry of bed `i` as `look` says, in the map's metres: position, normal, colour, glow; always as many vertices. */
export function bedGeometry(i: number, look: BedLook): THREE.BufferGeometry {
  const { h } = GARDEN, fruit = COLLECT_KINDS[GARDEN_BEDS[i].fruit].color;
  const earth = paint(new THREE.BoxGeometry(GARDEN.w, h, GARDEN.d).translate(0, h / 2, 0), '#6b4a2f');
  const seed = paint(new THREE.SphereGeometry(0.12, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0), '#5a3c22');
  const stalk = paint(new THREE.CylinderGeometry(0.025, 0.03, 0.3, 5).translate(0, h + 0.15, 0), '#6fbf4a');
  const leaves = [-1, 1].map((sd) => paint(new THREE.SphereGeometry(0.08, 5, 3).scale(1.6, 0.4, 0.8).translate(sd * 0.1, h + 0.27, 0), '#7fd35a'));
  const bush = paint(new THREE.IcosahedronGeometry(0.34, 1).scale(1.2, 0.85, 1).translate(0, h + 0.3, 0), '#4f9a3c');
  const fruits = Array.from({ length: GARDEN_FRUITS }, (_, k) => {
    const a = (k / GARDEN_FRUITS) * Math.PI * 2;
    return paint(new THREE.IcosahedronGeometry(0.075, 0).translate(Math.sin(a) * 0.33, h + 0.33 + (k % 2) * 0.12, Math.cos(a) * 0.28), fruit, FRUIT_GLOW);
  });
  const { shown, stage, fruits: left } = look;
  if (!shown) for (const p of [earth, seed, stalk, ...leaves, bush, ...fruits]) hide(p);
  else {
    if (stage !== 'seed') hide(seed);
    if (stage !== 'sprout') { hide(stalk); leaves.forEach(hide); }
    if (stage !== 'ripe') hide(bush);
    fruits.forEach((f, k) => { if (stage !== 'ripe' || k >= left) hide(f); });
  }
  const parts = [earth, seed, stalk, ...leaves, bush, ...fruits];
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  const at = bedAt(i);
  g.translate(at.x, 0, at.z);
  g.computeVertexNormals();
  return g;
}

/** Writes bed `i` as `look` says into `into` from vertex `start` (where `bedGeometry(i, …)` was merged). */
export function paintBed(into: THREE.BufferGeometry, start: number, i: number, look: BedLook): void {
  const g = bedGeometry(i, look);
  for (const name of ['position', 'normal', 'color', 'glow']) {
    const from = g.getAttribute(name), to = into.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!to) continue;
    (to.array as Float32Array).set(from.array as Float32Array, start * from.itemSize);
    to.needsUpdate = true;
  }
  g.dispose();
}
