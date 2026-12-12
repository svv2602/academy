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
export const SEASON_SHAPES = [...WINTER_GIFTS] as const;
export type SeasonShape = (typeof SEASON_SHAPES)[number];

/** The gift of each cell of the map of the year, by its sticker's key `<world>:<season>` (src/game/year-map.ts). */
export const SEASON_GIFT: Readonly<Record<string, SeasonShape>> = {
  'fairy:winter': 'snowman', 'forest:winter': 'sled', 'sea:winter': 'icelamp', 'sweet:winter': 'sugarflake', 'sky:winter': 'birdtable',
};

/** The season of a gift (its family on the bar). */
export const SEASON_OF: Readonly<Record<SeasonShape, Season>> = Object.fromEntries(SEASON_SHAPES.map((s) => [s, 'winter'])) as Record<SeasonShape, Season>;

/**
 * What a gift does on the plot (./pieces.ts ROLE): the ice lantern stands as a lantern; the snowman and the sled stand
 * in her way as a bench; the others in nobody's way (`decor`: the sugar snowflake and the bird table on their posts).
 */
export const SEASON_ROLE: Readonly<Record<SeasonShape, string>> = {
  snowman: 'bench', sled: 'bench', icelamp: 'lamp', sugarflake: 'decor', birdtable: 'decor',
};

export const isSeasonShape = (s: string): s is SeasonShape => (SEASON_SHAPES as readonly string[]).includes(s);

/** The request a gift is for: its sticker's key `<world>:<season>` (the hint of a gift not given yet names it). */
export const requestOf = (kind: string): string | undefined => Object.keys(SEASON_GIFT).find((k) => SEASON_GIFT[k] === kind);

const P = PALETTE;
const LIGHT = '#ffd98a', SNOW = '#f4f7ff', SNOW_SHADE = '#dfe6f6', ICE = '#cfe9ff', ICE_DEEP = '#9fcbef', CARROT = '#ff8a3d', COAL = '#3a3040';
/** A round smoother than the bars' gems (a snowball): an icosahedron split once. */
const round = (r: number, x: number, y: number, z: number, colour: string, sy = 1) =>
  coloured(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), colour);
/** A thin bar from (x1, y1) to (x2, y2) in the plane z (a twig, an arm of a snowflake). */
function bar(x1: number, y1: number, x2: number, y2: number, z: number, t: number, colour: string): Part {
  const len = Math.hypot(x2 - x1, y2 - y1);
  return coloured(new THREE.BoxGeometry(len, t, t).rotateZ(Math.atan2(y2 - y1, x2 - x1)).translate((x1 + x2) / 2, (y1 + y2) / 2, z), colour);
}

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
      // light inside it warm through the glass; a little roof with snow on it and a ring on top to carry it by. Its light
      // is in its colour: the plot's glowing mesh is the plain lantern's, at a lantern's height (./render.ts LIT)
      const corners = [-0.15, 0.15].flatMap((x) => [-0.15, 0.15].map((z) => [x, z] as const));
      return { body: merge([
        coloured(new THREE.CylinderGeometry(0.34, 0.44, 0.12, 10).translate(0, 0.06, 0), SNOW_SHADE),
        coloured(new THREE.CylinderGeometry(0.24, 0.34, 0.1, 10).translate(0, 0.17, 0), SNOW),
        box(0.46, 0.05, 0.46, 0, 0.22, 0, ICE_DEEP),
        coloured(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 6).translate(0, 0.48, 0), LIGHT),
        ...corners.map(([x, z]) => box(0.07, 0.48, 0.07, x, 0.27, z, ICE_DEEP)),
        ...corners.map(([x, z]) => gem(0.045, x, 0.5, z, ICE)),
        box(0.42, 0.05, 0.42, 0, 0.27, 0, ICE_DEEP), box(0.44, 0.05, 0.44, 0, 0.73, 0, ICE_DEEP),
        coloured(new THREE.ConeGeometry(0.33, 0.18, 4).rotateY(Math.PI / 4).translate(0, 0.87, 0), ICE),
        coloured(new THREE.ConeGeometry(0.22, 0.1, 4).rotateY(Math.PI / 4).translate(0, 0.93, 0), SNOW),
        coloured(new THREE.TorusGeometry(0.07, 0.018, 4, 10).translate(0, 1.06, 0), ICE_DEEP),
      ]) };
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
  }
}
