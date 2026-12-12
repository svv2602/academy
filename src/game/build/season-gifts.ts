/**
 * The gifts of the seasons for the building (WORLD-31, docs/worlds/seasons.md «Награда»; the customer, 2026-12-12: «4-5 -
 * по твоим советам»): a piece of «Моя галявина» for every request of a season done - one a cell of the map of the year,
 * shapes of our own. A gift is the cell's for ever: given once its sticker is in the save (`paySeasonGifts`, ../gifts.ts),
 * whenever the request was done; it never melts nor wilts. On the bar they are the tab «Рік», a family a season
 * (./mode.ts). The ids have no «_» (a colour after it would be read, ./pieces.ts `tintOf`).
 */
import * as THREE from 'three';
import { PALETTE } from '../../core/style';
import type { Season } from '../season';
import { ball, box, coloured, gem, merge, post, type Part } from './parts';

/** The gifts of the winter, by the worlds' order: the first world, the forest, the sea, the Sweet Land, the sky. */
export const WINTER_GIFTS = ['snowman', 'sled', 'icelamp', 'sugarflake', 'birdtable'] as const;
export const SPRING_GIFTS = ['wateringcan', 'snowdrops', 'pond', 'lollyflowers', 'starlinghouse'] as const;
export const SUMMER_GIFTS = ['wreath', 'berrybasket', 'bigshell', 'sheaf', 'kite'] as const;
export const AUTUMN_GIFTS = ['leafpile', 'bigacorn', 'anchor', 'fairscales', 'storknest'] as const;
export const SEASON_SHAPES = [...WINTER_GIFTS, ...SPRING_GIFTS, ...SUMMER_GIFTS, ...AUTUMN_GIFTS] as const;
export type SeasonShape = (typeof SEASON_SHAPES)[number];

/** The gift of each cell of the map of the year, by its sticker's key `<world>:<season>` (src/game/year-map.ts). */
export const SEASON_GIFT: Readonly<Record<string, SeasonShape>> = {
  'fairy:winter': 'snowman', 'forest:winter': 'sled', 'sea:winter': 'icelamp', 'sweet:winter': 'sugarflake', 'sky:winter': 'birdtable',
  'fairy:spring': 'wateringcan', 'forest:spring': 'snowdrops', 'sea:spring': 'pond', 'sweet:spring': 'lollyflowers', 'sky:spring': 'starlinghouse',
  'fairy:summer': 'wreath', 'forest:summer': 'berrybasket', 'sea:summer': 'bigshell', 'sweet:summer': 'sheaf', 'sky:summer': 'kite',
  'fairy:autumn': 'leafpile', 'forest:autumn': 'bigacorn', 'sea:autumn': 'anchor', 'sweet:autumn': 'fairscales', 'sky:autumn': 'storknest',
};

/** The season of a gift (its family on the bar). */
export const SEASON_OF: Readonly<Record<SeasonShape, Season>> = Object.fromEntries([
  ...WINTER_GIFTS.map((s) => [s, 'winter']), ...SPRING_GIFTS.map((s) => [s, 'spring']),
  ...SUMMER_GIFTS.map((s) => [s, 'summer']), ...AUTUMN_GIFTS.map((s) => [s, 'autumn']),
]) as Record<SeasonShape, Season>;

/**
 * What a gift does on the plot (./pieces.ts ROLE): the ice lantern stands as a lantern; the big and solid ones stand in
 * her way as a bench (the snowman, the sled, the watering can, the shell, the sheaf, the acorn, the anchor, the scales); the
 * others in nobody's way (`decor`: low, or up on their posts).
 */
export const SEASON_ROLE: Readonly<Record<SeasonShape, string>> = {
  snowman: 'bench', sled: 'bench', icelamp: 'lamp', sugarflake: 'decor', birdtable: 'decor',
  wateringcan: 'bench', snowdrops: 'decor', pond: 'decor', lollyflowers: 'decor', starlinghouse: 'decor',
  wreath: 'decor', berrybasket: 'decor', bigshell: 'bench', sheaf: 'bench', kite: 'decor',
  leafpile: 'decor', bigacorn: 'bench', anchor: 'bench', fairscales: 'bench', storknest: 'decor',
};

/**
 * The gifts that light at night with a glow of their own, not at the plain lantern's height (./render.ts: a mesh of its
 * glow each, drawn only while one stands on the plot - a draw call then, none before; the lead's word of 2026-12-12).
 */
export const SEASON_LIT: readonly SeasonShape[] = ['icelamp'];

export const isSeasonShape = (s: string): s is SeasonShape => (SEASON_SHAPES as readonly string[]).includes(s);

/** The request a gift is for: its sticker's key `<world>:<season>` (the hint of a gift not given yet names it). */
export const requestOf = (kind: string): string | undefined => Object.keys(SEASON_GIFT).find((k) => SEASON_GIFT[k] === kind);

const P = PALETTE;
const STEM = '#4f9a48', WATER = '#6cb8ea', IRON = '#5b6a7d', STRAW = '#e8c46a', ACORN = '#b8763e', ACORN_CAP = '#7a5234', STRAW_BAND = '#c9a24e';
const LIGHT = '#ffd98a', SNOW = '#f4f7ff', SNOW_SHADE = '#dfe6f6', ICE = '#cfe9ff', ICE_DEEP = '#9fcbef', CARROT = '#ff8a3d', COAL = '#3a3040';
/** A round smoother than the bars' gems (a snowball): an icosahedron split once. */
const round = (r: number, x: number, y: number, z: number, colour: string, sy = 1) =>
  coloured(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), colour);
/** A thin bar from (x1, y1) to (x2, y2) in the plane z (a twig, an arm of a snowflake). */
function bar(x1: number, y1: number, x2: number, y2: number, z: number, t: number, colour: string): Part {
  const len = Math.hypot(x2 - x1, y2 - y1);
  return coloured(new THREE.BoxGeometry(len, t, t).rotateZ(Math.atan2(y2 - y1, x2 - x1)).translate((x1 + x2) / 2, (y1 + y2) / 2, z), colour);
}

/** A ring lying flat (round the y axis) at height y: a band of an egg, the rim of a basket or a pond. */
const ring = (r: number, t: number, y: number, colour: string, seg = 12) =>
  coloured(new THREE.TorusGeometry(r, t, 3, seg).rotateX(Math.PI / 2).translate(0, y, 0), colour);
/** A flower bell hanging from (x, y, z): a cone upside down. */
const bell = (x: number, y: number, z: number, r: number, colour: string) =>
  coloured(new THREE.ConeGeometry(r, r * 1.6, 6).rotateX(Math.PI).translate(x, y - r * 0.8, z), colour);

/** The geometries of a gift's shape, as ./pieces.ts `shapeGeometry` gives them: its foot at 0 in its cell of a metre, facing +z. */
export function seasonGeometry(shape: SeasonShape): { body: THREE.BufferGeometry; glow?: THREE.BufferGeometry } {
  switch (shape) {
    case 'snowman': {
      // three balls of snow, the largest below; coal eyes and buttons, a carrot nose, twig arms, a bucket on its head
      return { body: merge([round(0.3, 0, 0.27, 0, SNOW, 0.9), round(0.22, 0, 0.68, 0, SNOW), round(0.16, 0, 1.0, 0, SNOW),
        coloured(new THREE.CylinderGeometry(0.31, 0.33, 0.03, 12).translate(0, 0.015, 0), SNOW_SHADE),
        gem(0.025, -0.06, 1.05, 0.14, COAL), gem(0.025, 0.06, 1.05, 0.14, COAL),
        coloured(new THREE.ConeGeometry(0.035, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0.99, 0.22), CARROT),
        ...[0.58, 0.7, 0.82].map((y) => gem(0.03, 0, y, 0.21, COAL)),
        bar(-0.18, 0.72, -0.42, 0.9, 0, 0.025, P.woodDark), bar(-0.36, 0.86, -0.44, 0.98, 0, 0.02, P.woodDark),
        bar(0.18, 0.72, 0.42, 0.9, 0, 0.025, P.woodDark), bar(0.36, 0.86, 0.47, 0.82, 0, 0.02, P.woodDark),
        coloured(new THREE.CylinderGeometry(0.1, 0.13, 0.14, 10).rotateZ(0.15).translate(0.02, 1.18, 0), '#e0565b'),
        coloured(new THREE.CylinderGeometry(0.135, 0.135, 0.025, 10).rotateZ(0.15).translate(0.01, 1.11, 0), '#b8434a'),
        box(0.3, 0.05, 0.05, 0, 0.84, 0.05, P.rose)]) };
    }
    case 'sled': {
      // a wooden sled: two runners curling up at the front, three slats on short legs, a red rope to pull it by
      const runner = (x: number) => [box(0.05, 0.05, 0.86, x, 0, -0.04, P.woodDark),
        coloured(new THREE.BoxGeometry(0.05, 0.05, 0.2).rotateX(-0.9).translate(x, 0.095, 0.43), P.woodDark),
        coloured(new THREE.BoxGeometry(0.05, 0.05, 0.12).rotateX(-2.2).translate(x, 0.17, 0.44), P.woodDark),
        ...[-0.3, 0.05, 0.3].map((z) => box(0.04, 0.16, 0.04, x, 0.05, z, P.wood))];
      return { body: merge([...runner(-0.22), ...runner(0.22),
        ...[-0.28, -0.06, 0.16].map((z, i) => box(0.56, 0.04, 0.18, 0, 0.21, z, i % 2 ? P.wood : '#c9946b')),
        box(0.5, 0.05, 0.04, 0, 0.2, 0.32, P.woodDark),
        coloured(new THREE.TorusGeometry(0.16, 0.014, 4, 12, Math.PI).rotateX(-Math.PI / 2 - 0.4).translate(0, 0.2, 0.42), '#e0565b')]) };
    }
    case 'icelamp': {
      // a lantern of ice on a mound of snow: low and wide - a square lantern of ice, its corners and rims of deep ice, the
      // light inside it warm between them; a little roof with snow on it and a ring on top to carry it by. The light is
      // its own glow (`SEASON_LIT`, ./render.ts): it shines at night as a lantern does, at its own height
      const corners = [-0.15, 0.15].flatMap((x) => [-0.15, 0.15].map((z) => [x, z] as const));
      return { body: merge([
        coloured(new THREE.CylinderGeometry(0.34, 0.44, 0.12, 10).translate(0, 0.06, 0), SNOW_SHADE),
        coloured(new THREE.CylinderGeometry(0.24, 0.34, 0.1, 10).translate(0, 0.17, 0), SNOW),
        box(0.46, 0.05, 0.46, 0, 0.22, 0, ICE_DEEP),
        ...corners.map(([x, z]) => box(0.07, 0.48, 0.07, x, 0.27, z, ICE_DEEP)),
        ...corners.map(([x, z]) => gem(0.045, x, 0.5, z, ICE)),
        box(0.42, 0.05, 0.42, 0, 0.27, 0, ICE_DEEP), box(0.44, 0.05, 0.44, 0, 0.73, 0, ICE_DEEP),
        coloured(new THREE.ConeGeometry(0.33, 0.18, 4).rotateY(Math.PI / 4).translate(0, 0.87, 0), ICE),
        coloured(new THREE.ConeGeometry(0.22, 0.1, 4).rotateY(Math.PI / 4).translate(0, 0.93, 0), SNOW),
        coloured(new THREE.TorusGeometry(0.07, 0.018, 4, 10).translate(0, 1.06, 0), ICE_DEEP),
      ]), glow: coloured(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 6).translate(0, 0.48, 0), LIGHT) };
    }
    case 'sugarflake': {
      // a big snowflake of sugar on a striped candy stick: six arms, two twigs on each, a sweet in the middle
      const y = 0.95, z = 0, arms: Part[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 2, ex = Math.cos(a) * 0.36, ey = y + Math.sin(a) * 0.36;
        arms.push(bar(0, y, ex, ey, z, 0.045, P.white));
        for (const t of [0.45, 0.72]) {
          const mx = Math.cos(a) * 0.36 * t, my = y + Math.sin(a) * 0.36 * t, l = 0.1 * (1.2 - t);
          for (const s of [-1, 1]) arms.push(bar(mx, my, mx + Math.cos(a + s * 0.8) * l, my + Math.sin(a + s * 0.8) * l, z, 0.035, i % 2 ? '#e8f2ff' : P.white));
        }
        arms.push(gem(0.035, ex, ey, z, P.sky));
      }
      return { body: merge([...Array.from({ length: 4 }, (_, i) => post(0.035, 0.15, 0, i * 0.15, -0.02, i % 2 ? P.rose : P.white)),
        coloured(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 10).translate(0, 0.025, 0), P.petal), ...arms, ball(0.07, 0, y, 0.02, P.rose, 1, 1, 0.6)]) };
    }
    case 'birdtable': {
      // a bird table on a post: a tray of seeds under a little roof, a blue tit pecking at the seeds
      return { body: merge([post(0.035, 0.9, 0, 0, 0, P.woodDark), box(0.2, 0.05, 0.2, 0, 0, 0, P.woodDark),
        box(0.5, 0.04, 0.4, 0, 0.9, 0, P.wood), ...[-0.24, 0.24].map((x) => box(0.03, 0.05, 0.4, x, 0.94, 0, P.woodDark)),
        ...[-0.2, 0.2].flatMap((x) => [-0.16, 0.16].map((z) => post(0.015, 0.28, x, 0.94, z, P.woodDark))),
        coloured(new THREE.BoxGeometry(0.58, 0.03, 0.3).rotateX(0.5).translate(0, 1.29, 0.11), '#e0565b'),
        coloured(new THREE.BoxGeometry(0.58, 0.03, 0.3).rotateX(-0.5).translate(0, 1.29, -0.11), '#c44b51'),
        ...[[-0.14, -0.08], [-0.06, 0.1], [0.04, -0.05], [0.12, 0.08], [-0.02, 0.02], [0.16, -0.1]].map(([x, z]) => gem(0.018, x, 0.95, z, P.gold)),
        ball(0.06, 0.1, 1.0, 0.04, '#6aa8e8', 1.2, 0.9, 1), ball(0.04, 0.16, 1.06, 0.05, '#ffe066'), gem(0.015, 0.2, 1.06, 0.05, COAL),
        box(0.08, 0.015, 0.03, 0.02, 1.01, 0.04, '#4f84c4')]) };
    }
    // ---- the spring ----
    case 'wateringcan': {
      // a big watering can of the spring by a crate of seedlings: a round can with its spout and a handle over it, the
      // crate of wood beside it with little green sprouts in its earth
      const sprouts: Part[] = [];
      for (let i = 0; i < 6; i++) { const x = 0.06 + (i % 3) * 0.11, z = -0.26 + Math.floor(i / 3) * 0.14; sprouts.push(post(0.012, 0.1, x, 0.16, z, STEM), ball(0.04, x, 0.27, z, i % 2 ? P.moss : P.leaf, 1.6, 0.5, 0.9)); }
      return { body: merge([
        coloured(new THREE.CylinderGeometry(0.17, 0.2, 0.42, 10).translate(-0.12, 0.21, 0.02), P.sky),
        ring(0.17, 0.025, 0.42, '#6aa8e8', 10).translate(-0.12, 0, 0.02),
        coloured(new THREE.CylinderGeometry(0.03, 0.045, 0.4, 6).rotateX(-0.9).translate(-0.12, 0.38, 0.3), P.sky),
        coloured(new THREE.CylinderGeometry(0.06, 0.03, 0.05, 8).rotateX(-0.9).translate(-0.12, 0.52, 0.44), '#6aa8e8'),
        coloured(new THREE.TorusGeometry(0.13, 0.025, 3, 8, Math.PI).translate(-0.12, 0.42, 0.02), '#6aa8e8'),
        box(0.4, 0.14, 0.3, 0.17, 0, -0.19, P.wood), box(0.36, 0.03, 0.26, 0.17, 0.12, -0.19, '#7a5234'), ...sprouts]) };
    }
    case 'snowdrops': {
      // a clump of snowdrops in the last of the snow: green stems bent at the top, white bells hanging, long leaves
      const at = [[0, 0.05], [-0.14, -0.06], [0.13, -0.08], [-0.06, 0.16], [0.1, 0.14]] as const;
      return { body: merge([coloured(new THREE.CylinderGeometry(0.28, 0.36, 0.06, 10).translate(0, 0.03, 0), SNOW),
        ball(0.2, 0, 0.06, 0, P.moss, 1.2, 0.35, 1.2),
        ...at.flatMap(([x, z], i) => { const h = 0.42 + (i % 3) * 0.08; return [post(0.012, h, x, 0.05, z, STEM),
          bar(x, 0.05 + h, x + 0.06, 0.02 + h, z, 0.02, STEM), bell(x + 0.07, 0.02 + h, z, 0.045, P.white),
          box(0.03, h * 0.7, 0.01, x - 0.03, 0.05, z + 0.02, P.leaf, 0.4)]; })]) };
    }
    case 'pond': {
      // a little pond of the spring: water in a ring of stones, the fry of fish in it, a tuft of reeds at the back
      const stones: Part[] = [];
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; stones.push(ball(0.07, Math.sin(a) * 0.4, 0.04, Math.cos(a) * 0.4, i % 2 ? P.stone : '#a090b4', 1.2, 0.7, 1)); }
      return { body: merge([coloured(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 14).translate(0, 0.025, 0), WATER), ...stones,
        ...[[0.1, 0.05], [-0.12, -0.08], [0.02, -0.18], [-0.18, 0.12]].map(([x, z], i) => ball(0.03, x, 0.055, z, P.goldGlow, i % 2 ? 1 : 1.8, 0.6, i % 2 ? 1.8 : 1)),
        ...[-0.08, 0, 0.08].map((x, i) => post(0.012, 0.36 + i * 0.06, x - 0.18, 0.04, -0.3, STEM)),
        ...[-0.08, 0.08].map((x) => post(0.025, 0.08, x - 0.18, 0.34, -0.3, P.woodDark))]) };
    }
    case 'lollyflowers': {
      // flowers of lollipops in a candy pot: three round lollies on white sticks, each with its swirl, two leaves of jelly
      const fl = [[-0.14, 0.72, 0, P.rose], [0.14, 0.64, 0.02, P.lilac], [0, 0.9, -0.04, P.gold]] as const;
      return { body: merge([coloured(new THREE.CylinderGeometry(0.2, 0.15, 0.24, 10).translate(0, 0.12, 0), P.petal),
        ring(0.2, 0.03, 0.24, P.white, 12),
        ...fl.flatMap(([x, y, z, c]) => [post(0.016, y - 0.2, x * 0.4, 0.22, z, P.white),
          coloured(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12).rotateX(Math.PI / 2).translate(x, y, z), c),
          coloured(new THREE.TorusGeometry(0.07, 0.014, 3, 10).translate(x, y, z + 0.022), P.white)]),
        ball(0.06, -0.08, 0.36, 0.06, P.leaf, 1.6, 0.5, 0.8), ball(0.06, 0.1, 0.4, 0.05, P.moss, 1.6, 0.5, 0.8)]) };
    }
    case 'starlinghouse': {
      // a starling house on a pole: a box with a gable roof, its round door and a perch, a starling on the roof
      return { body: merge([post(0.035, 0.85, 0, 0, 0, P.woodDark), box(0.2, 0.05, 0.2, 0, 0, 0, P.woodDark),
        box(0.3, 0.36, 0.28, 0, 0.85, 0, P.wood),
        coloured(new THREE.BoxGeometry(0.36, 0.03, 0.24).rotateZ(0.6).translate(-0.09, 1.28, 0), '#5aa06a'),
        coloured(new THREE.BoxGeometry(0.36, 0.03, 0.24).rotateZ(-0.6).translate(0.09, 1.28, 0), '#4e8e5e'),
        coloured(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10).rotateX(Math.PI / 2).translate(0, 1.06, 0.145), P.ink),
        box(0.02, 0.02, 0.1, 0, 0.94, 0.19, P.woodDark),
        ball(0.07, 0.02, 1.42, 0, '#3d3550', 1.3, 0.9, 0.9), ball(0.045, 0.1, 1.47, 0, '#4a4060'), coloured(new THREE.ConeGeometry(0.018, 0.07, 4).rotateZ(-Math.PI / 2).translate(0.17, 1.47, 0), P.gold),
        gem(0.012, 0.13, 1.49, 0.03, P.white)]) };
    }
    // ---- the summer ----
    case 'wreath': {
      // a little wreath of field flowers on a post: green leaves round, flowers of every colour on it, ribbons hanging below
      const cy = 0.95, fl: Part[] = [];
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; fl.push(ball(0.05, Math.cos(a) * 0.26, cy + Math.sin(a) * 0.26, 0.05, [P.rose, P.gold, P.lilac, P.white, P.sky][i % 5], 1, 1, 0.6)); }
      return { body: merge([post(0.03, cy - 0.26, 0, 0, -0.04, P.woodDark), box(0.18, 0.04, 0.18, 0, 0, -0.04, P.woodDark),
        coloured(new THREE.TorusGeometry(0.26, 0.055, 5, 14).translate(0, cy, 0), P.leaf), ...fl,
        ...[[-0.06, P.rose], [0, P.sky], [0.06, P.gold]].map(([x, c]) => box(0.035, 0.4, 0.01, x as number, cy - 0.66, 0.03, c as string))]) };
    }
    case 'berrybasket': {
      // a basket of berries: wicker with its bands, a handle over it, full of strawberries, blueberries and raspberries
      const berries: Part[] = [];
      for (let i = 0; i < 12; i++) { const a = i * 2.4, rr = 0.06 + (i % 3) * 0.06; berries.push(ball(0.05, Math.cos(a) * rr, 0.36 + (i % 2) * 0.03, Math.sin(a) * rr, ['#e0404f', '#4a5bbf', '#e86a8a'][i % 3])); }
      return { body: merge([coloured(new THREE.CylinderGeometry(0.26, 0.2, 0.34, 10).translate(0, 0.17, 0), P.wood),
        ...[0.08, 0.2, 0.32].map((y) => ring(0.2 + y * 0.18, 0.014, y, P.woodDark, 10)), ...berries,
        coloured(new THREE.TorusGeometry(0.24, 0.02, 4, 12, Math.PI).translate(0, 0.36, 0), P.woodDark),
        ...[[-0.1, 0.4], [0.12, 0.39]].map(([x, y]) => ball(0.04, x, y, 0.12, P.leaf, 1.4, 0.4, 0.8))]) };
    }
    case 'bigshell': {
      // a big scallop shell of the sea standing on its hinge: a fan of ribs over a half disk, a pearl before it
      const r = 0.46, y0 = 0.06, ribs: Part[] = [];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; ribs.push(bar(0, y0, Math.cos(a) * r * 0.96, y0 + Math.sin(a) * r * 0.96, 0.04, 0.035, i % 2 ? P.rose : P.white)); }
      return { body: merge([coloured(new THREE.CylinderGeometry(r, r, 0.06, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, y0, 0), P.petal),
        ...ribs, box(0.18, 0.08, 0.1, 0, 0, 0, P.rose), ball(0.07, 0, 0.07, 0.14, P.white), ball(0.12, 0.22, 0.04, 0.12, '#f0e0c0', 1.4, 0.4, 1)]) };
    }
    case 'sheaf': {
      // a sheaf of the harvest: straws bound in the middle with a twist of straw, the ears on top
      const ears: Part[] = [];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = i % 2 ? 0.18 : 0.1; ears.push(ball(0.04, Math.cos(a) * rr, 0.98 + (i % 3) * 0.03, Math.sin(a) * rr, P.gold, 0.8, 1.8, 0.8)); }
      return { body: merge([coloured(new THREE.CylinderGeometry(0.17, 0.12, 0.46, 10).translate(0, 0.69, 0), STRAW),
        coloured(new THREE.CylinderGeometry(0.12, 0.2, 0.46, 10).translate(0, 0.23, 0), STRAW),
        ring(0.125, 0.04, 0.46, STRAW_BAND, 12), ring(0.13, 0.03, 0.5, STRAW_BAND, 12), ...ears]) };
    }
    case 'kite': {
      // a kite on a stick stuck in the ground, as if it had just come down: a diamond of four colours, its sticks, a tail of bows
      const cy = 1.25, k = 0.3;
      const tri = (a: number, c: string) => coloured(new THREE.CylinderGeometry(k, k, 0.02, 1, 1, false, a, Math.PI / 2).rotateX(Math.PI / 2).translate(0, cy, 0), c);
      return { body: merge([post(0.02, 1.0, 0, 0, -0.03, P.woodDark), box(0.14, 0.04, 0.14, 0, 0, -0.03, P.woodDark),
        tri(0, P.rose), tri(Math.PI / 2, P.gold), tri(Math.PI, P.sky), tri(Math.PI * 1.5, P.lilac),
        box(0.015, k * 2, 0.015, 0, cy - k, 0.015, P.woodDark), box(k * 2, 0.015, 0.015, 0, cy, 0.015, P.woodDark),
        ...[0, 1, 2, 3].flatMap((i) => [bar(0.03 * (i % 2 ? 1 : -1), cy - k - 0.14 * i, 0.03 * (i % 2 ? -1 : 1), cy - k - 0.14 * (i + 1), 0.02, 0.012, P.ink),
          gem(0.035, 0, cy - k - 0.14 * (i + 1), 0.02, [P.rose, P.gold, P.sky, P.lilac][i])])]) };
    }
    // ---- the autumn ----
    case 'leafpile': {
      // a heap of autumn leaves: mounds of red, orange and gold, leaves fallen round it, a little rake leaning on it
      const leaves: Part[] = [];
      for (let i = 0; i < 10; i++) { const a = i * 2.2, rr = 0.25 + (i % 3) * 0.08; leaves.push(box(0.09, 0.012, 0.06, Math.cos(a) * rr, 0.01 + (i % 2) * 0.02, Math.sin(a) * rr, ['#e0603a', '#f0a030', '#d84a4a', P.gold][i % 4], a)); }
      return { body: merge([ball(0.3, 0, 0.165, 0, '#e8802e', 1.1, 0.55, 1.1), ball(0.2, -0.1, 0.27, 0.05, '#d8503a', 1, 0.7, 1),
        ball(0.16, 0.12, 0.29, -0.04, P.gold, 1, 0.7, 1), ball(0.1, 0.02, 0.41, 0.02, '#f0a030'), ...leaves,
        bar(0.3, 0.02, 0.18, 0.62, 0.2, 0.025, P.wood), box(0.2, 0.03, 0.03, 0.18, 0.62, 0.2, P.woodDark)]) };
    }
    case 'bigacorn': {
      // a big acorn of the forest: a shining brown nut with its point down, a cap of scales and a stalk, an oak leaf by it
      const scales: Part[] = [];
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; scales.push(gem(0.04, Math.cos(a) * 0.25, 0.68, Math.sin(a) * 0.25, ACORN_CAP)); }
      return { body: merge([round(0.27, 0, 0.42, 0, ACORN, 1.35), coloured(new THREE.ConeGeometry(0.06, 0.12, 6).rotateX(Math.PI).translate(0, 0.08, 0), ACORN),
        coloured(new THREE.SphereGeometry(0.29, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.62, 0), ACORN_CAP), ...scales,
        post(0.03, 0.14, 0, 0.88, 0, P.woodDark), ball(0.12, 0.26, 0.03, 0.18, '#d8a040', 1.4, 0.15, 0.9)]) };
    }
    case 'anchor': {
      // an anchor after the storm standing in a mound of sand: its shank, the stock across, the ring on top with a rope, arms
      return { body: merge([ball(0.32, 0, 0.11, 0, '#f0dca8', 1.2, 0.35, 1.1), box(0.08, 0.9, 0.08, 0, 0.1, 0, IRON),
        box(0.5, 0.06, 0.06, 0, 0.82, 0, IRON), coloured(new THREE.TorusGeometry(0.08, 0.025, 4, 10).translate(0, 1.08, 0), IRON),
        coloured(new THREE.TorusGeometry(0.3, 0.04, 4, 12, Math.PI).rotateZ(Math.PI).translate(0, 0.42, 0), IRON),
        ...[-1, 1].map((sx) => coloured(new THREE.ConeGeometry(0.07, 0.16, 4).rotateZ(sx * 0.5).translate(sx * 0.31, 0.5, 0), IRON)),
        coloured(new THREE.TorusGeometry(0.1, 0.022, 4, 10).rotateY(0.6).translate(0.08, 1.02, 0.04), STRAW),
        bar(0.1, 0.94, 0.16, 0.2, 0.06, 0.03, STRAW)]) };
    }
    case 'fairscales': {
      // the scales of the fair: a post on a stand, a beam across, two pans hanging on cords, a pear and a sweet on them
      const pan = (x: number, y: number) => [coloured(new THREE.CylinderGeometry(0.15, 0.1, 0.05, 10).translate(x, y, 0), P.gold),
        ...[-1, 1].map((s) => bar(x + s * 0.12, y + 0.02, x, y + 0.36, 0, 0.012, P.woodDark))];
      return { body: merge([box(0.5, 0.08, 0.26, 0, 0, 0, P.wood), post(0.04, 1.1, 0, 0.08, 0, P.woodDark),
        box(0.84, 0.05, 0.06, 0, 1.12, 0, P.woodDark), coloured(new THREE.ConeGeometry(0.05, 0.14, 4).translate(0, 1.28, 0), P.gold),
        ...pan(-0.38, 0.72), ...pan(0.38, 0.72),
        ball(0.07, -0.38, 0.8, 0, '#9ccf4a', 1, 1.2, 1), ball(0.06, 0.36, 0.78, 0, P.rose), ball(0.05, 0.42, 0.78, 0.04, P.lilac)]) };
    }
    case 'storknest': {
      // a stork's nest on a tall pole: a ring of twigs on a cartwheel, a white stork standing in it, its red beak and legs
      const twigs: Part[] = [];
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; twigs.push(coloured(new THREE.BoxGeometry(0.34, 0.03, 0.03).rotateY(a + 0.6).translate(Math.cos(a) * 0.2, 1.1, Math.sin(a) * 0.2), P.woodDark)); }
      return { body: merge([post(0.04, 1.0, 0, 0, 0, P.wood), box(0.22, 0.05, 0.22, 0, 0, 0, P.woodDark),
        coloured(new THREE.CylinderGeometry(0.32, 0.26, 0.12, 12).translate(0, 1.06, 0), '#a7804e'), ...twigs,
        ball(0.12, 0, 1.3, 0, P.white, 1.5, 0.9, 1), ball(0.06, 0.08, 1.3, 0.09, P.ink, 2, 0.5, 0.6), ball(0.06, 0.08, 1.3, -0.09, P.ink, 2, 0.5, 0.6),
        bar(0.12, 1.34, 0.2, 1.56, 0, 0.035, P.white), ball(0.05, 0.21, 1.6, 0, P.white),
        coloured(new THREE.ConeGeometry(0.022, 0.18, 4).rotateZ(-Math.PI / 2).translate(0.33, 1.58, 0), '#e0404f'),
        gem(0.012, 0.23, 1.62, 0.04, P.ink), ...[-0.04, 0.04].map((z) => post(0.01, 0.14, -0.02, 1.1, z, '#e0404f'))]) };
    }
  }
}
