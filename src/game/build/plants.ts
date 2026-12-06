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
    case 'sprout': return spread(() => [stalk(0.012, 0.08, W), ...tuft(2, 0.12, 0.08, W)]);
    case 'bush': return spread(() => [stalk(0.015, 0.12, W), ...tuft(5, 0.2, 0.06, W), ...tuft(3, 0.14, 0.14, W)]);
    case 'carrot': return spread(() => [ball(0.05, 0, 0.02, 0, '#ff8c2e', 1.4), ...tuft(6, 0.22, 0.06, P.moss)]);
    case 'pumpkin': return spread(() => [ball(0.13, 0, 0.1, 0, '#ff9a3c', 0.75), stalk(0.015, 0.22, P.woodDark), ...tuft(3, 0.2, 0.02, P.leaf)]);
    case 'sunflower': return spread(() => [stalk(0.018, 0.55, P.leaf), ...tuft(2, 0.16, 0.25, P.leaf),
      coloured(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 8).rotateX(Math.PI / 2.4).translate(0, 0.58, 0.02), P.gold), ball(0.045, 0, 0.59, 0.04, P.woodDark, 0.5)]);
    case 'strawberry': return spread(() => [...tuft(5, 0.18, 0.03, P.leaf), ball(0.035, 0.05, 0.05, 0.04, '#ff4d6d'), ball(0.03, -0.05, 0.04, -0.03, '#ff4d6d'), ball(0.025, 0.02, 0.05, -0.06, '#ff8fa3')]);
  }
}
