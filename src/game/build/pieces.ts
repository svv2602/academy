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
import { PALETTE } from '../../core/style';
import { MODEL_SHAPES, isModelShape, modelGeometry, type ModelShape } from './yard';
import { ball, box, coloured, gem, lampGlow, log, merge, post, type Part } from './parts';
import { SEASON_ROLE, SEASON_SHAPES, isSeasonShape, seasonGeometry } from './season-gifts';
import { RESERVE_ROLE, RESERVE_SHAPES, isReserveShape, reserveGeometry } from './reserve-gifts';
import { DOMINO, dominoGeometry } from './domino';

export type BaseShape = 'floor' | 'wall' | 'window' | 'door' | 'fence' | 'path' | 'flowerbed' | 'lamp' | 'bed' | 'bench' | 'pethouse';
/** The shapes of the first version and the rewards: one `InstancedMesh` each (./render.ts). */
export const SHAPES: readonly BaseShape[] = ['floor', 'wall', 'window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed', 'bench', 'pethouse'];
/**
 * The worlds' own shapes (the customer's «да, делаем после публикации», 2026-12-07: the building with each world's own
 * pieces): two a world, given by its residents (src/game/gifts.ts GIFTS) - the first world's arch of roses and bell
 * lantern, the forest's log wall and stump stool, the sea's fence of shells and coral bed, the Sweet Land's gingerbread
 * wall and candy lantern, the sky's cloud step and weathervane. Their ids have no «_» (a colour after it would be read).
 * All of them are drawn by one `BatchedMesh` (./render.ts): one draw call and its shadow, however many kinds.
 */
export const WORLD_SHAPES = ['rosearch', 'belllamp', 'logwall', 'stump', 'shellfence', 'coralbed', 'gingerwall', 'candylamp', 'cloudstep', 'vane'] as const;
export type WorldShape = (typeof WORLD_SHAPES)[number];
/**
 * The shapes of a home (the customer's «да, так» of 2026-12-07 on the lead's plan): the feeder, the gate of a yard
 * (its leaf swings open as she comes near: `gateLeafGeometry`, ./collide.ts lets her through then), a bed to sleep in
 * (`cot`: the garden's is `bed`) and a table - «здесь я сплю» in her house, and her wardrobe (`closet`, step 1в of the
 * wardrobe: «👗 Переодягтися» at it, src/worlds/glade/closet.ts) and her dressing table with a mirror (`vanity`, step 2:
 * «💄 Причепуритися») (./render.ts draws them
 * in the worlds' batch too). Plain kinds, always hers (PLOT_KINDS); their roles in ROLE.
 */
export const HOME_SHAPES = ['feeder', 'gate', 'cot', 'table', 'closet', 'vanity'] as const;
export type HomeShape = (typeof HOME_SHAPES)[number];
/**
 * The rare pieces of a home (the customer's «Окно, часы, люстра» of 2026-12-11): one each for a run of days at the magic
 * board (src/game/homework.ts, STREAK_STEPS 3, 5 and 7 days) - a window with a star of glass (a wall on an edge, as the log
 * wall), a little standing clock (in her way, as a bench) and a chandelier of crystals that hangs from the top of its cell
 * (in nobody's way). Each comes once and stays hers.
 */
export const RARE_SHAPES = ['starwindow', 'clock', 'chandelier'] as const;
export type RareShape = (typeof RARE_SHAPES)[number];
/**
 * The pen for the babies saved in «Заповідник» (PLAY-69, docs/worlds/world-6.md; src/game/rescued.ts): given with the
 * first of them; up to three of them live in it on «Моя галявина» (src/worlds/glade/babies.ts). In her way, as a bench.
 */
export const PEN_SHAPES = ['pen'] as const;
/** The domino of «Ланцюжок доміно» (./domino.ts): given as a set, stood in a chain, pushed - in nobody's way, as decor. */
export const DOMINO_SHAPES = [DOMINO] as const;
/** The shapes the one `BatchedMesh` of ./render.ts draws: the worlds' own, the home's, the rare ones and the pen. */
export const BATCH_SHAPES = [...WORLD_SHAPES, ...HOME_SHAPES, ...RARE_SHAPES, ...PEN_SHAPES, ...SEASON_SHAPES, ...DOMINO_SHAPES, ...RESERVE_SHAPES] as const;
export type BatchShape = (typeof BATCH_SHAPES)[number];
/** Every shape: of our own (one mesh each, or the batch of the worlds') and the model's of the yard (./yard.ts, a batch of its own). */
export type Shape = BaseShape | BatchShape | ModelShape;
/** The world's own shapes of each world, in the order its residents give them. */
export const WORLD_FORMS: Readonly<Record<string, readonly [WorldShape, WorldShape]>> = {
  fairy: ['rosearch', 'belllamp'], forest: ['logwall', 'stump'], sea: ['shellfence', 'coralbed'], sweet: ['gingerwall', 'candylamp'], sky: ['cloudstep', 'vane'],
};
/**
 * What a world's shape does on the plot - the shape of the first version it stands for: a wall (a house of it gets a
 * roof, she does not walk through), a fence, a lantern, a bench (in her way); its own word - in nobody's way (the arch
 * she walks under, the coral bed, the cloud step she walks over).
 */
export const ROLE: Readonly<Record<BatchShape, string>> = {
  feeder: 'bench', gate: 'gate', cot: 'bench', table: 'bench', closet: 'bench', vanity: 'bench',
  rosearch: 'rosearch', belllamp: 'lamp', logwall: 'wall', stump: 'bench', shellfence: 'fence', coralbed: 'coralbed',
  gingerwall: 'wall', candylamp: 'lamp', cloudstep: 'cloudstep', vane: 'lamp',
  starwindow: 'wall', clock: 'bench', chandelier: 'chandelier',
  pen: 'bench',
  domino: 'domino',
  ...SEASON_ROLE,
  ...RESERVE_ROLE,
};
/**
 * The role of a piece of the model of the yard (./yard.ts): in her way as a bench, but the bridge and the pier, which she
 * walks over as the cloud step.
 */
export const MODEL_ROLE: Readonly<Record<ModelShape, string>> = {
  wheelbarrow: 'bench', waterbarrel: 'bench', haystack: 'bench', scarecrow: 'bench', well: 'bench', beehive: 'bench', coop: 'bench', windmill: 'bench',
  bridge: 'cloudstep', stumphouse: 'bench', pier: 'cloudstep', eclairbench: 'bench', cloudswing: 'bench',
};
/** The role of a kind on the plot: its world shape's role, else the start of its id (`wall_rose` - a wall). */
export function roleOf(kind: string): string {
  const base = kind.split('_')[0];
  return (ROLE as Record<string, string>)[base] ?? (MODEL_ROLE as Record<string, string>)[base] ?? base;
}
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
export const PLOT_KINDS: readonly string[] = [...new Set([...PLAIN_KINDS.slice(0, 1), ...WALL_KINDS, ...PLAIN_KINDS.slice(2), 'bed', ...HOME_SHAPES])];

/** The shape a kind is drawn with: by the start of its id. */
export function shapeOf(kind: string): Shape | null {
  if (kind === 'wall_window' || kind.startsWith('wall_window_')) return 'window';
  const base = kind.split('_')[0];
  return (SHAPES as readonly string[]).includes(base) || (BATCH_SHAPES as readonly string[]).includes(base) || (MODEL_SHAPES as readonly string[]).includes(base) ? (base as Shape) : null;
}

/** The tint of a kind's copy: the palette's colour after its shape's name (`wall_rose`), else white. */
export function tintOf(kind: string): THREE.Color {
  const name = kind.slice(kind.lastIndexOf('_') + 1);
  return new THREE.Color(kind.includes('_') && Object.hasOwn(PALETTE, name) ? PALETTE[name as keyof typeof PALETTE] : '#ffffff');
}

// ---- the parts: ./parts.ts (shared with the gifts of the seasons, ./season-gifts.ts) ----
export { lampGlow } from './parts';
/** A flat star of five points (`outer` and `inner` radius), facing +z, `depth` thick, its middle at 0. */
function starGeometry(outer: number, inner: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer, a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}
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
        glow: lampGlow() };
    default:
      return isModelShape(shape) ? { body: modelGeometry(shape) } : worldShape(shape);
  }
}

/**
 * Half a span of a fence, from its cell's middle towards +x: a post in the middle with its cap, two rails to the cell's
 * edge. ./render.ts draws a fence by these, one towards each fence or gate beside it, so that the sections join by
 * themselves (the customer 2026-12-09: «делаем сразу все пункты по максимуму» - the report's fence round the beds with
 * a way in); `shapeGeometry('fence')` - one whole span - stays the piece's own picture and ghost.
 */
export function fenceHalfGeometry(): THREE.BufferGeometry {
  return merge([box(0.1, 0.7, 0.1, 0, 0, 0, P.wood), box(0.12, 0.06, 0.12, 0, 0.7, 0, P.woodDark),
    box(0.5, 0.07, 0.05, 0.25, 0.22, 0, P.wood), box(0.5, 0.07, 0.05, 0.25, 0.5, 0, P.wood)]);
}

/**
 * Half a span of the sea's fence of shells, from its cell's middle towards +x: its rail of sand stone and cap to the cell's
 * edge, two scallop shells on it, a pearl over the middle - joined to its neighbours as the fence is (`fenceHalfGeometry`).
 */
export function shellfenceHalfGeometry(): THREE.BufferGeometry {
  const shell = (x: number, colour: string) => coloured(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 7, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 0.33, 0), colour);
  return merge([box(0.5, 0.3, 0.16, 0.25, 0, 0, '#e9dcc8'), box(0.5, 0.04, 0.2, 0.25, 0.3, 0, '#d8c7ad'),
    shell(0.14, '#ffd6c2'), shell(0.38, '#fff0dc'), ball(0.045, 0, 0.38, 0, P.white)]);
}

/** m: where a gate's leaf turns, from its cell's middle (its left post). */
export const GATE_HINGE = -0.38;
/** The leaf of a gate, shut, its hinge at x GATE_HINGE: a frame of boards and a cross brace (vertex colours). */
export function gateLeafGeometry(): THREE.BufferGeometry {
  return merge([box(0.74, 0.08, 0.05, 0.01, 0.15, 0, P.wood), box(0.74, 0.08, 0.05, 0.01, 0.6, 0, P.wood),
    ...[-0.3, -0.15, 0, 0.15, 0.3].map((x) => box(0.07, 0.62, 0.04, x, 0.08, 0, P.wood)), gem(0.035, 0.3, 0.42, 0.04, P.gold)]);
}

/** The worlds' own shapes (`WORLD_SHAPES`) and the home's (`HOME_SHAPES`): their light, if any, is the lantern's (`lampGlow`). */
function worldShape(shape: BatchShape): { body: THREE.BufferGeometry; glow?: THREE.BufferGeometry } {
  if (isSeasonShape(shape)) return seasonGeometry(shape);
  if (isReserveShape(shape)) return reserveGeometry(shape);
  switch (shape) {
    case 'domino':
      return { body: dominoGeometry() };
    case 'cot': {
      // a bed for her in the house, its head to -z: a wooden frame on four legs, a mattress, a pillow, a quilt folded back
      return { body: merge([...[-0.38, 0.38].flatMap((x) => [-0.4, 0.4].map((z) => box(0.07, 0.2, 0.07, x, 0, z, P.woodDark))),
        box(0.84, 0.08, 0.9, 0, 0.2, 0, P.wood), box(0.84, 0.36, 0.07, 0, 0.2, -0.44, P.woodDark), box(0.84, 0.18, 0.07, 0, 0.2, 0.44, P.woodDark),
        box(0.78, 0.09, 0.82, 0, 0.28, 0, P.plaster), box(0.42, 0.08, 0.2, 0, 0.37, -0.3, P.white),
        box(0.8, 0.06, 0.52, 0, 0.37, 0.14, P.rose), box(0.8, 0.07, 0.12, 0, 0.38, -0.08, P.petal), gem(0.04, 0.18, 0.44, 0.2, P.gold)]) };
    }
    case 'pen': {
      // a pen of the reserve's keeper: a floor of straw, a low fence of two rails round its cell on six posts, a little
      // gate of a lighter wood at the front (+z), a trough of water at the back
      const posts = [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44], [-0.44, 0], [0.44, 0]];
      return { body: merge([box(0.9, 0.04, 0.9, 0, 0, 0, '#e8d28a'), ...posts.map(([x, z]) => post(0.035, 0.42, x, 0, z, P.woodDark)),
        ...[0.16, 0.32].flatMap((y) => [box(0.92, 0.04, 0.04, 0, y, -0.44, P.wood), box(0.04, 0.04, 0.92, -0.44, y, 0, P.wood), box(0.04, 0.04, 0.92, 0.44, y, 0, P.wood),
          box(0.3, 0.04, 0.04, -0.29, y, 0.44, P.wood), box(0.3, 0.04, 0.04, 0.29, y, 0.44, P.wood), box(0.28, 0.04, 0.03, 0, y, 0.45, P.plaster)]),
        box(0.36, 0.1, 0.14, 0, 0.04, -0.32, P.woodDark), box(0.3, 0.02, 0.09, 0, 0.13, -0.32, P.sky)]) };
    }
    case 'closet': {
      // her wardrobe, its doors to +z: a painted cabinet on short legs, two doors with a gap, round knobs, a crown with
      // a gem, a drawer below; it stands at the back of its cell, under the roof of a house (TALL in ./roof.ts)
      return { body: merge([...[-0.34, 0.34].flatMap((x) => [-0.12, 0.12].map((z) => box(0.07, 0.08, 0.07, x, 0, z - 0.1, P.woodDark))),
        box(0.8, 0.74, 0.42, 0, 0.08, -0.1, P.wood), box(0.84, 0.05, 0.46, 0, 0.82, -0.1, P.woodDark),
        box(0.36, 0.5, 0.03, -0.185, 0.29, 0.12, P.petal), box(0.36, 0.5, 0.03, 0.185, 0.29, 0.12, P.petal),
        box(0.74, 0.15, 0.03, 0, 0.11, 0.12, P.lilac), box(0.12, 0.03, 0.02, 0, 0.17, 0.14, P.gold),
        post(0.025, 0.03, -0.05, 0.54, 0.14, P.gold), post(0.025, 0.03, 0.05, 0.54, 0.14, P.gold),
        box(0.5, 0.05, 0.06, 0, 0.87, 0.08, P.lilac), gem(0.05, 0, 0.96, 0.06, P.rose)]) };
    }
    case 'vanity': {
      // her dressing table, its front to +z: a low painted table on four legs with a drawer, a round mirror in a golden
      // frame standing at its back, a flask of perfume, a box of powder and a lipstick on the top
      return { body: merge([...[-0.3, 0.3].flatMap((x) => [-0.25, 0.05].map((z) => box(0.06, 0.4, 0.06, x, 0, z, P.woodDark))),
        box(0.76, 0.12, 0.44, 0, 0.38, -0.1, P.petal), box(0.8, 0.04, 0.48, 0, 0.5, -0.1, P.wood),
        box(0.34, 0.07, 0.02, 0, 0.4, 0.13, P.lilac), ball(0.02, 0, 0.44, 0.15, P.gold),
        box(0.1, 0.08, 0.04, 0, 0.54, -0.28, P.gold),
        coloured(new THREE.TorusGeometry(0.23, 0.035, 4, 14).translate(0, 0.84, -0.28), P.gold),
        coloured(new THREE.CircleGeometry(0.22, 14).translate(0, 0.84, -0.275), P.sky),
        coloured(new THREE.CircleGeometry(0.22, 14).rotateY(Math.PI).translate(0, 0.84, -0.285), P.lilac), gem(0.045, 0, 1.11, -0.28, P.rose),
        ball(0.055, -0.23, 0.59, -0.04, P.rose), post(0.018, 0.05, -0.23, 0.63, -0.04, P.gold),
        post(0.075, 0.05, 0.2, 0.54, -0.02, P.lilac), ball(0.035, 0.2, 0.61, -0.02, P.white),
        post(0.022, 0.08, 0.02, 0.54, 0.04, P.gold), post(0.016, 0.05, 0.02, 0.62, 0.04, P.rose)]) };
    }
    case 'starwindow': {
      // a wall of the valley with a round window in it, a star of glass in the window, a golden frame and a gem on both faces
      // (on an edge it is squeezed across as every wall is: ./render.ts edgeMatrix)
      const ring = (z: number) => coloured(new THREE.TorusGeometry(0.25, 0.035, 4, 10).translate(0, 0.52, z), P.gold);
      const star = (z: number) => coloured(starGeometry(0.2, 0.09, 0.02).translate(0, 0.52, z), P.goldGlow);
      const sky = (z: number) => coloured(new THREE.CircleGeometry(0.23, 12).rotateY(z < 0 ? Math.PI : 0).translate(0, 0.52, z), P.sky);
      return { body: merge([...wallParts(), ...[-0.455, 0.455].flatMap((z) => [ring(z), sky(z), star(z + Math.sign(z) * 0.01),
        gem(0.04, 0, 0.82, z, P.rose)])]) };
    }
    case 'clock': {
      // a little standing clock, its face to +z: a lilac case on a foot, a round face with two hands, a pendulum behind
      // glass, a crown with a gem; it stands at the back of its cell
      return { body: merge([box(0.42, 0.08, 0.3, 0, 0, -0.1, P.woodDark), box(0.32, 0.58, 0.24, 0, 0.08, -0.1, P.lilac),
        box(0.22, 0.4, 0.02, 0, 0.14, 0.03, P.sky), post(0.012, 0.26, 0, 0.24, 0.045, P.gold), ball(0.045, 0, 0.24, 0.05, P.gold),
        box(0.4, 0.3, 0.28, 0, 0.66, -0.1, P.lilac), coloured(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12).rotateX(Math.PI / 2).translate(0, 0.81, 0.05), P.plaster),
        coloured(new THREE.TorusGeometry(0.125, 0.018, 3, 12).translate(0, 0.81, 0.06), P.gold),
        box(0.015, 0.09, 0.012, 0, 0.81, 0.07, P.woodDark), box(0.065, 0.015, 0.012, 0.03, 0.81, 0.072, P.woodDark),
        box(0.44, 0.05, 0.32, 0, 0.96, -0.1, P.woodDark), gem(0.05, 0, 1.06, -0.1, P.rose)]) };
    }
    case 'chandelier': {
      // a chandelier of crystals that hangs from the top of its cell: a chain, a golden ring, five candles and drops of
      // crystal under the ring; nothing of it lower than 0.5 m, so she walks under it
      const arms = [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2);
      return { body: merge([post(0.012, 0.22, 0, 0.78, 0, P.gold), coloured(new THREE.TorusGeometry(0.24, 0.025, 4, 14).rotateX(Math.PI / 2).translate(0, 0.74, 0), P.gold),
        ball(0.06, 0, 0.74, 0, P.gold), ...arms.flatMap((a) => [post(0.022, 0.08, Math.cos(a) * 0.24, 0.76, Math.sin(a) * 0.24, P.white),
          gem(0.025, Math.cos(a) * 0.24, 0.87, Math.sin(a) * 0.24, P.goldGlow), gem(0.04, Math.cos(a + 0.6) * 0.2, 0.62, Math.sin(a + 0.6) * 0.2, P.sky)]),
        gem(0.07, 0, 0.58, 0, P.sky), gem(0.03, 0, 0.98, 0, P.lilac)]) };
    }
    case 'table': {
      // a round-cornered table of the valley with a cloth, a cup and a little vase on it
      return { body: merge([...[-0.34, 0.34].flatMap((x) => [-0.34, 0.34].map((z) => post(0.035, 0.66, x, 0, z, P.woodDark))),
        box(0.84, 0.06, 0.84, 0, 0.66, 0, P.wood), box(0.6, 0.015, 0.6, 0, 0.72, 0, P.petal), box(0.86, 0.12, 0.02, 0, 0.62, 0.41, P.petal),
        post(0.045, 0.08, 0.15, 0.735, 0.1, P.white), post(0.035, 0.12, -0.16, 0.735, -0.12, P.sky), gem(0.05, -0.16, 0.89, -0.12, P.rose)]) };
    }
    case 'gate':
      // the posts of a gate in a fence, its arch over them; the leaf is its own (`gateLeafGeometry`): it swings
      return { body: merge([box(0.12, 0.85, 0.12, -0.44, 0, 0, P.woodDark), box(0.12, 0.85, 0.12, 0.44, 0, 0, P.woodDark),
        box(1, 0.06, 0.1, 0, 0.85, 0, P.woodDark), gem(0.05, -0.44, 0.9, 0, P.rose), gem(0.05, 0.44, 0.9, 0, P.rose)]) };
    case 'feeder': {
      // a feeder for the guests and the pets: a post, a tray with a rim on it, a little roof over it; grain in the tray
      const grain = [[-0.12, -0.08, P.gold], [0.1, -0.1, '#e8c79a'], [0.0, 0.08, P.gold], [-0.14, 0.1, '#ff8c2e'], [0.14, 0.06, P.leaf]] as const;
      return { body: merge([post(0.05, 0.62, 0, 0, 0, P.woodDark), box(0.24, 0.05, 0.24, 0, 0, 0, P.woodDark),
        box(0.6, 0.05, 0.46, 0, 0.62, 0, P.wood), ...[-0.28, 0.28].map((x) => box(0.04, 0.07, 0.46, x, 0.67, 0, P.woodDark)), ...[-0.21, 0.21].map((z) => box(0.6, 0.07, 0.04, 0, 0.67, z, P.woodDark)),
        ...grain.map(([x, z, c]) => gem(0.04, x, 0.7, z, c)),
        ...[-0.25, 0.25].map((x) => box(0.04, 0.42, 0.04, x, 0.67, -0.2, P.woodDark)),
        slope(0.42, 0.04, 0.56, -0.16, 1.15, -0.05, 0.6, P.rose), slope(0.42, 0.04, 0.56, 0.16, 1.15, -0.05, -0.6, P.rose)]) };
    }
    case 'rosearch': {
      // two green posts and a half ring of leaves over the path, roses along it: she walks under it
      const ring = coloured(new THREE.TorusGeometry(0.4, 0.05, 4, 10, Math.PI).translate(0, 1.0, 0), P.leaf);
      const roses = [0.2, 0.6, 1, 1.4, 1.8, 2.2, 2.6, 2.94].map((a, i) => gem(0.065, Math.cos(a) * 0.4, 1.0 + Math.sin(a) * 0.4, 0, i % 2 ? P.rose : P.petal));
      return { body: merge([post(0.05, 1.0, -0.4, 0, 0, P.leaf), post(0.05, 1.0, 0.4, 0, 0, P.leaf), ring, ...roses,
        box(0.16, 0.05, 0.16, -0.4, 0, 0, P.woodDark), box(0.16, 0.05, 0.16, 0.4, 0, 0, P.woodDark)]) };
    }
    case 'belllamp':
      // a lantern of the valley: a curved post and a lilac bell over the light
      return { body: merge([post(0.045, 1.25, 0, 0, 0, P.woodDark), box(0.2, 0.05, 0.2, 0, 0, 0, P.woodDark), box(0.04, 0.04, 0.2, 0, 1.6, 0.05, P.woodDark),
        coloured(new THREE.CylinderGeometry(0.05, 0.17, 0.22, 8).translate(0, 1.52, 0), P.lilac), gem(0.035, 0, 1.68, 0, P.lilac),
        coloured(new THREE.TorusGeometry(0.16, 0.02, 3, 8).rotateX(Math.PI / 2).translate(0, 1.41, 0), P.gold)]), glow: lampGlow() };
    case 'logwall': {
      // a block of the forest's logs: lying along each face, crossing at the corners
      const logs: Part[] = [];
      for (let i = 0; i < 4; i++) {
        const y = 0.11 + i * 0.22;
        logs.push(log(1, 0.11, 0, y, -0.38, i % 2 ? P.wood : P.woodDark), log(1, 0.11, 0, y, 0.38, i % 2 ? P.wood : P.woodDark));
        logs.push(log(0.76, 0.1, -0.38, y + 0.11, 0, i % 2 ? P.woodDark : P.wood, true), log(0.76, 0.1, 0.38, y + 0.11, 0, i % 2 ? P.woodDark : P.wood, true));
      }
      return { body: merge([box(0.7, 0.96, 0.7, 0, 0, 0, '#a0714d'), ...logs]) };
    }
    case 'stump':
      // a stump to sit on: rings on its cut, three roots
      return { body: merge([coloured(new THREE.CylinderGeometry(0.26, 0.31, 0.42, 9).translate(0, 0.21, 0), P.woodDark),
        coloured(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 9).translate(0, 0.42, 0), '#e8c79a'),
        coloured(new THREE.TorusGeometry(0.14, 0.012, 3, 9).rotateX(Math.PI / 2).translate(0, 0.445, 0), P.wood),
        ...[0, 2.1, 4.2].map((a) => box(0.1, 0.08, 0.2, Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3, P.woodDark, a)), gem(0.05, 0.12, 0.47, 0.05, P.moss)]) };
    case 'shellfence': {
      // a low fence of the sea: a rail of sand stone, scallop shells standing on it, a pearl between
      const shell = (x: number, colour: string) => coloured(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 7, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 0.33, 0), colour);
      return { body: merge([box(1, 0.3, 0.16, 0, 0, 0, '#e9dcc8'), box(1, 0.04, 0.2, 0, 0.3, 0, '#d8c7ad'),
        shell(-0.33, '#ffd6c2'), shell(0, P.petal), shell(0.33, '#fff0dc'), ...[-0.165, 0.165].map((x) => ball(0.04, x, 0.38, 0, P.white))]) };
    }
    case 'coralbed': {
      // a bed of the sea: sand in a frame of blue stones, corals branching up, a starfish
      const coral = (x: number, z: number, colour: string, h: number) => [post(0.025, h, x, 0.16, z, colour), post(0.02, h * 0.6, x + 0.06, 0.16 + h * 0.4, z, colour),
        gem(0.035, x, 0.16 + h, z, colour), gem(0.025, x + 0.06, 0.16 + h, z, colour)];
      return { body: merge([box(0.9, 0.14, 0.9, 0, 0, 0, P.sky), box(0.8, 0.04, 0.8, 0, 0.14, 0, '#f3e2b5'),
        ...coral(-0.22, -0.2, '#ff7f6e', 0.36), ...coral(0.2, -0.15, P.rose, 0.3), ...coral(-0.1, 0.22, P.lilac, 0.26), ...coral(0.24, 0.24, '#ff9a5c', 0.22),
        ...[0, 1.26, 2.51, 3.77, 5.03].map((a) => box(0.04, 0.02, 0.12, 0.02 + Math.sin(a) * 0.05, 0.18, 0.02 + Math.cos(a) * 0.05, P.gold, a))]) };
    }
    case 'gingerwall': {
      // a block of gingerbread: icing along its top edges and in a zigzag on its faces, sweets stuck on
      const icing = [-0.46, 0.46].flatMap((z) => [box(0.96, 0.06, 0.04, 0, 0.88, z, P.white), ...[-0.3, 0, 0.3].map((x, i) => coloured(new THREE.BoxGeometry(0.04, 0.22, 0.04).rotateZ(i % 2 ? 0.5 : -0.5).translate(x, 0.66, z), P.white))]);
      const sweets = [-0.46, 0.46].flatMap((z) => [gem(0.04, -0.25, 0.35, z, P.rose), gem(0.04, 0.25, 0.35, z, P.sky), gem(0.04, 0, 0.2, z, P.gold)]);
      return { body: merge([box(0.94, 0.96, 0.94, 0, 0, 0, '#c8834a'), ...[-0.46, 0.46].map((x) => box(0.04, 0.06, 0.96, x, 0.88, 0, P.white)), ...icing, ...sweets]) };
    }
    case 'candylamp':
      // a lantern of candy: a striped stick, a cage of rose sticks round the light, a sweet on its top
      return { body: merge([...Array.from({ length: 6 }, (_, i) => post(0.05, 0.215, 0, i * 0.215, 0, i % 2 ? P.rose : P.white)),
        box(0.24, 0.04, 0.24, 0, 1.3, 0, P.rose), box(0.28, 0.06, 0.28, 0, 1.56, 0, P.petal),
        ...[-0.1, 0.1].flatMap((x) => [-0.1, 0.1].map((z) => box(0.03, 0.24, 0.03, x, 1.32, z, P.rose))), ball(0.07, 0, 1.68, 0, P.sky)]), glow: lampGlow() };
    case 'cloudstep':
      // a step of cloud to walk over: puffs, flat on top
      return { body: merge([[-0.22, -0.2, 0.26], [0.2, -0.22, 0.24], [-0.2, 0.22, 0.25], [0.22, 0.2, 0.27], [0, 0, 0.3]].map(([x, z, r], i) =>
        ball(r, x, 0.15, z, i % 2 ? '#eef6ff' : P.white, 1, 0.55, 1))) };
    case 'vane':
      // a weathervane: a post, the four arms of the winds, a golden arrow with a tail on its top
      return { body: merge([post(0.035, 1.2, 0, 0, 0, P.woodDark), box(0.18, 0.06, 0.18, 0, 0, 0, P.woodDark),
        box(0.5, 0.025, 0.025, 0, 1.0, 0, P.woodDark), box(0.025, 0.025, 0.5, 0, 1.0, 0, P.woodDark), ...[[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].map(([x, z]) => gem(0.03, x, 1.01, z, P.gold)),
        box(0.7, 0.03, 0.03, 0, 1.25, 0, P.gold), gem(0.07, 0.36, 1.265, 0, P.gold), box(0.16, 0.14, 0.02, -0.3, 1.2, 0, P.gold), ball(0.05, 0, 1.3, 0, P.gold)]) };
  }
}
