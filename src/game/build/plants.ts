/**
 * What grows in the garden beds (PLAY-68; the customer's «грядки - да», 2026-12-06): four plants of the first version, in
 * three steps - a sprout, a bush, ripe - shapes of our own on the style's colours. The place keeps what grows where and how
 * far (`worlds.<id>.beds`, the place's part) and tells the view (./render.ts `plants`).
 *
 * The sprout and the bush are one shape each for every plant, tinted by its copy (the plant's leaf colour); the ripe step
 * is each plant's own. Six shapes, no shadows: six draw calls more on a plot of beds, however many.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../core/style';

export const PLANTS = ['carrot', 'pumpkin', 'sunflower', 'strawberry'] as const;
export type Plant = (typeof PLANTS)[number];
export type Stage = 0 | 1 | 2;
/** The shape a plant at a step is drawn with: `sprout` and `bush` shared, the ripe step its own. */
export type PlantShape = 'sprout' | 'bush' | Plant;
export const PLANT_SHAPES: readonly PlantShape[] = ['sprout', 'bush', ...PLANTS];
export const plantShape = (plant: Plant, stage: Stage): PlantShape => (stage === 0 ? 'sprout' : stage === 1 ? 'bush' : plant);

/** The tint of a plant's sprout and bush: its leaves. */
const LEAF: Record<Plant, string> = { carrot: '#7cc46a', pumpkin: '#5fa84e', sunflower: '#6fbf5a', strawberry: '#4fae54' };
export const leafOf = (plant: Plant) => new THREE.Color(LEAF[plant]);

const coloured = (g: THREE.BufferGeometry, colour: string) => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
};
const W = '#ffffff';
/** A leaf: a flat diamond, tilted out from the middle at `a`. */
const leaf = (len: number, a: number, y: number, colour: string) =>
  coloured(new THREE.OctahedronGeometry(1, 0).scale(len * 0.22, len * 0.06, len * 0.5).translate(0, 0, len * 0.45).rotateX(-0.5).rotateY(a).translate(0, y, 0), colour);
const ball = (r: number, x: number, y: number, z: number, colour: string, sy = 1) => coloured(new THREE.IcosahedronGeometry(r, 0).scale(1, sy, 1).translate(x, y, z), colour);
const stalk = (r: number, h: number, colour: string) => coloured(new THREE.CylinderGeometry(r * 0.8, r, h, 5).translate(0, h / 2, 0), colour);
const tuft = (n: number, len: number, y: number, colour: string) => Array.from({ length: n }, (_, i) => leaf(len, (i / n) * Math.PI * 2, y, colour));
/** Three tufts over a bed of one metre: where its plants stand. */
const SPOTS = [[-0.24, -0.2], [0.22, -0.04], [-0.06, 0.24]] as const;
const spread = (make: () => THREE.BufferGeometry[]) => mergeGeometries(SPOTS.flatMap(([x, z]) => make().map((g) => g.clone().translate(x, 0.1, z))), false)!;

/** The geometry of a shape: coloured by vertex; the sprout and the bush white-green, tinted by the copy. */
export function plantGeometry(shape: PlantShape): THREE.BufferGeometry {
  const P = PALETTE;
  switch (shape) {
    // a sprout: three small tufts; a bush: three leafy mounds twice as tall and wide
    case 'sprout': return spread(() => [stalk(0.015, 0.1, W), ...tuft(3, 0.14, 0.08, W)]);
    case 'bush': return spread(() => [stalk(0.02, 0.16, W), ...tuft(6, 0.26, 0.05, W), ...tuft(4, 0.2, 0.16, W), ball(0.08, 0, 0.18, 0, W)]);
    // ripe - read at a glance from above (the lead's word on the frames of 2026-12-06): a pumpkin of half a cell, a
    // sunflower well over a bush, big red berries, the orange tops of the carrots out of the earth
    case 'carrot': return spread(() => [ball(0.075, 0, 0.04, 0, '#ff8c2e', 1.2), ...tuft(7, 0.3, 0.1, P.moss), ...tuft(4, 0.22, 0.2, P.leaf)]);
    case 'pumpkin': return mergeGeometries([
      ball(0.24, 0, 0.18, 0, '#ff9a3c', 0.7), ball(0.17, -0.12, 0.17, 0.06, '#ff8a2a', 0.75), ball(0.17, 0.12, 0.17, -0.05, '#ffa64d', 0.75),
      stalk(0.03, 0.14, P.woodDark).translate(0, 0.32, 0), ...tuft(5, 0.34, 0.1, P.leaf).map((g) => g.translate(0, 0, 0)),
    ].map((g) => g.translate(0, 0.08, 0)), false)!;
    case 'sunflower': return spread(() => [stalk(0.025, 0.85, P.leaf), ...tuft(3, 0.22, 0.3, P.leaf), ...tuft(3, 0.2, 0.55, P.leaf),
      coloured(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 10).rotateX(Math.PI / 2.4).translate(0, 0.9, 0.03), P.gold), ball(0.075, 0, 0.91, 0.06, P.woodDark, 0.5)]);
    case 'strawberry': return spread(() => [...tuft(6, 0.24, 0.04, P.leaf), ball(0.065, 0.08, 0.1, 0.05, '#ff3355', 1.2), ball(0.06, -0.08, 0.09, -0.04, '#ff3355', 1.2),
      ball(0.055, 0.02, 0.12, -0.09, '#ff4d6d', 1.2), ball(0.05, -0.04, 0.11, 0.09, '#ff3355', 1.2)]);
  }
}
