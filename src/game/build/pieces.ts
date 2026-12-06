/**
 * The pieces of the building (PLAY-64), shapes of our own in the look of the fairies' valley (the customer, 2026-12-06:
 * her favourite world is the first one, «more detailed and alive»): plaster between wooden beams, plank floors, a wooden
 * fence, stone paths, flowerbeds, a lantern. Each SHAPE is one geometry whose parts carry their colours by vertex - one
 * `InstancedMesh` a shape for the whole plot (./render.ts), however many pieces and colours; the colour of a kind
 * (`wall_rose`) is the tint of its copy (`setColorAt`), white for the plain one. What glows (the glass of a window, the
 * lantern's light) is a second geometry of the shape, drawn with the glowing material of the style.
 *
 * A piece stands in its cell of one metre, its foot at 0; `rot` turns it a quarter at a time round its middle.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../core/style';

export type Shape = 'floor' | 'wall' | 'window' | 'door' | 'fence' | 'path' | 'flowerbed' | 'lamp' | 'bed' | 'bench' | 'pethouse';
export const SHAPES: readonly Shape[] = ['floor', 'wall', 'window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed', 'bench', 'pethouse'];
/**
 * The pieces given for tasks (PLAY-65, the lead's word of 2026-12-06: «мебель, домики питомцам»): a bench and a little
 * house for a guest of the glade (the rabbit, the mouse, the tit, the snail - ./guests.ts). Not of the first version:
 * she gets them as rewards, so they are not on the bar of the plain kinds.
 */
export const REWARD_SHAPES = ['bench', 'pethouse'] as const;
/** The kinds of the first version, the plain ones (no count, always hers - the customer's answer 4 of 2026-12-06). */
export const PLAIN_KINDS = ['floor', 'wall', 'wall_window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed'] as const;
/** The walls of the first version in three colours (the customer's plan: three colours of walls): plain, rose, sky. */
export const WALL_KINDS = ['wall', 'wall_rose', 'wall_sky'] as const;
/** The kinds of a plot's bar: the plain ones of the first version, the walls in their three colours, the bed. */
export const PLOT_KINDS: readonly string[] = [...new Set([...PLAIN_KINDS.slice(0, 1), ...WALL_KINDS, ...PLAIN_KINDS.slice(2), 'bed'])];

/** The shape a kind is drawn with: by the start of its id. */
export function shapeOf(kind: string): Shape | null {
  if (kind === 'wall_window' || kind.startsWith('wall_window_')) return 'window';
  const base = kind.split('_')[0];
  return (SHAPES as readonly string[]).includes(base) ? (base as Shape) : null;
}

/** The tint of a kind's copy: the palette's colour after its shape's name (`wall_rose`), else white. */
export function tintOf(kind: string): THREE.Color {
  const name = kind.slice(kind.lastIndexOf('_') + 1);
  return new THREE.Color(kind.includes('_') && Object.hasOwn(PALETTE, name) ? PALETTE[name as keyof typeof PALETTE] : '#ffffff');
}

// ---- the parts: a box or a round of one colour, moved into place; non-indexed, a colour a vertex, no uv ----
type Part = THREE.BufferGeometry;
const coloured = (g: THREE.BufferGeometry, colour: string): Part => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string, ry = 0) =>
  coloured(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), colour);
const gem = (r: number, x: number, y: number, z: number, colour: string) => coloured(new THREE.OctahedronGeometry(r, 0).translate(x, y, z), colour);
const post = (r: number, h: number, x: number, y: number, z: number, colour: string) => coloured(new THREE.CylinderGeometry(r, r, h, 6).translate(x, y + h / 2, z), colour);
const merge = (parts: Part[]) => mergeGeometries(parts, false)!;
/** A board turned round z (a roof's slope), its middle at x, y, z. */
const slope = (w: number, h: number, d: number, x: number, y: number, z: number, rz: number, colour: string) =>
  coloured(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), colour);

const P = PALETTE;
/** The parts of a wall block: plaster between beams at its corners and along its top (the cottages of the valley). */
function wallParts(): Part[] {
  const beams = [-0.44, 0.44].flatMap((x) => [-0.44, 0.44].map((z) => box(0.12, 1, 0.12, x, 0, z, P.woodDark)));
  return [box(0.9, 0.96, 0.9, 0, 0, 0, P.plaster), ...beams, box(1, 0.08, 0.12, 0, 0.92, -0.44, P.woodDark), box(1, 0.08, 0.12, 0, 0.92, 0.44, P.woodDark),
    box(0.12, 0.08, 1, -0.44, 0.92, 0, P.woodDark), box(0.12, 0.08, 1, 0.44, 0.92, 0, P.woodDark)];
}

/** The geometries of a shape: `body` (vertex colours, tinted by the copy), `glow` (the glowing part), if any. */
export function shapeGeometry(shape: Shape): { body: THREE.BufferGeometry; glow?: THREE.BufferGeometry } {
  switch (shape) {
    case 'floor':
      return { body: merge([-0.33, 0, 0.33].map((x, i) => box(0.31, 0.15, 0.98, x, 0, 0, i % 2 ? P.wood : P.woodDark))) };
    case 'wall':
      return { body: merge(wallParts()) };
    case 'window':
      // the wall with a frame on both faces; the glass glows (warm, as the windows of the valley at dusk)
      return {
        body: merge([...wallParts(), ...[-0.47, 0.47].flatMap((z) => [box(0.5, 0.06, 0.04, 0, 0.3, z, P.wood), box(0.5, 0.06, 0.04, 0, 0.74, z, P.wood),
          box(0.06, 0.5, 0.04, -0.24, 0.3, z, P.wood), box(0.06, 0.5, 0.04, 0.24, 0.3, z, P.wood), box(0.04, 0.44, 0.04, 0, 0.33, z, P.wood)])]),
        glow: merge([-0.47, 0.47].map((z) => box(0.42, 0.42, 0.02, 0, 0.33, z, P.gold))),
      };
    case 'door':
      // two posts and a lintel, the door ajar in its frame: she walks through the cell
      return { body: merge([box(0.12, 1, 0.12, -0.44, 0, 0, P.woodDark), box(0.12, 1, 0.12, 0.44, 0, 0, P.woodDark), box(1, 0.14, 0.14, 0, 0.86, 0, P.woodDark),
        box(0.42, 0.84, 0.05, -0.18, 0, 0.22, P.door, Math.PI / 3), gem(0.03, 0.02, 0.42, 0.33, P.gold)]) };
    case 'fence':
      return { body: merge([box(0.1, 0.7, 0.1, -0.42, 0, 0, P.wood), box(0.1, 0.7, 0.1, 0.42, 0, 0, P.wood), box(1, 0.07, 0.05, 0, 0.22, 0, P.wood), box(1, 0.07, 0.05, 0, 0.5, 0, P.wood),
        box(0.12, 0.06, 0.12, -0.42, 0.7, 0, P.woodDark), box(0.12, 0.06, 0.12, 0.42, 0.7, 0, P.woodDark)]) };
    case 'path':
      return { body: merge([[-0.24, -0.22], [0.22, -0.26], [-0.2, 0.24], [0.26, 0.2], [0.02, 0]].map(([x, z], i) => box(0.34, 0.05, 0.3, x, 0, z, i % 2 ? P.stone : '#cfc3d8', i * 0.4))) };
    case 'flowerbed': {
      const flowers = [[-0.25, -0.2, P.rose], [0.22, -0.25, P.lilac], [-0.2, 0.22, P.gold], [0.25, 0.2, P.petal], [0, 0, P.rose]] as const;
      return { body: merge([box(0.9, 0.18, 0.9, 0, 0, 0, P.woodDark), box(0.8, 0.04, 0.8, 0, 0.18, 0, '#6b4a33'),
        ...flowers.flatMap(([x, z, c]) => [post(0.015, 0.2, x, 0.2, z, P.leaf), gem(0.07, x, 0.42, z, c), box(0.1, 0.02, 0.05, x + 0.05, 0.27, z, P.moss, 0.6)])]) };
    }
    case 'bed':
      // a garden bed: loose earth in a low wooden frame, its furrows; what grows there is the place's (./plants.ts)
      return { body: merge([box(0.96, 0.1, 0.08, 0, 0, -0.44, P.wood), box(0.96, 0.1, 0.08, 0, 0, 0.44, P.wood), box(0.08, 0.1, 0.8, -0.44, 0, 0, P.wood), box(0.08, 0.1, 0.8, 0.44, 0, 0, P.wood),
        box(0.8, 0.06, 0.8, 0, 0, 0, '#6b4a33'), ...[-0.24, 0, 0.24].map((z) => box(0.78, 0.03, 0.1, 0, 0.06, z, '#7d5a3f'))]) };
    case 'bench':
      // a garden bench of the valley, facing +z: a seat of two planks on four legs, a back of two planks between posts
      return { body: merge([box(0.9, 0.05, 0.16, 0, 0.4, 0.06, P.wood), box(0.9, 0.05, 0.16, 0, 0.4, -0.12, P.wood),
        ...[-0.38, 0.38].flatMap((x) => [box(0.07, 0.4, 0.07, x, 0, 0.1, P.woodDark), box(0.07, 0.84, 0.07, x, 0, -0.18, P.woodDark),
          box(0.07, 0.04, 0.34, x, 0.6, -0.02, P.woodDark)]),
        box(0.9, 0.12, 0.04, 0, 0.56, -0.19, P.wood), box(0.9, 0.12, 0.04, 0, 0.72, -0.19, P.wood)]) };
    case 'pethouse': {
      // a little house for a guest, door to +z: plank walls on a base, a gable roof of two slopes, a round dark way in
      // with a step and a heart over it
      const gable = coloured(new THREE.CylinderGeometry(0.4, 0.4, 0.6, 3).rotateX(-Math.PI / 2).translate(0, 0.66, 0), P.wood);
      return { body: merge([box(0.8, 0.05, 0.72, 0, 0, 0, P.woodDark), box(0.68, 0.46, 0.6, 0, 0.05, 0, P.wood),
        ...[-0.32, 0.32].map((x) => box(0.06, 0.46, 0.62, x, 0.05, 0, P.woodDark)), gable,
        slope(0.5, 0.05, 0.74, -0.18, 0.77, 0, Math.PI / 3, P.rose), slope(0.5, 0.05, 0.74, 0.18, 0.77, 0, -Math.PI / 3, P.rose),
        box(0.08, 0.05, 0.74, 0, 1.0, 0, P.woodDark),
        coloured(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 10).rotateX(Math.PI / 2).translate(0, 0.25, 0.305), '#3a2a22'),
        box(0.3, 0.04, 0.12, 0, 0.05, 0.36, P.woodDark), gem(0.04, 0, 0.45, 0.31, P.rose)]) };
    }
    case 'lamp':
      return { body: merge([post(0.05, 1.3, 0, 0, 0, P.woodDark), box(0.24, 0.04, 0.24, 0, 1.3, 0, P.woodDark), box(0.28, 0.06, 0.28, 0, 1.56, 0, P.woodDark),
        ...[-0.1, 0.1].flatMap((x) => [-0.1, 0.1].map((z) => box(0.03, 0.24, 0.03, x, 1.32, z, P.woodDark)))]),
        glow: gem(0.09, 0, 1.44, 0, P.goldGlow) };
  }
}
