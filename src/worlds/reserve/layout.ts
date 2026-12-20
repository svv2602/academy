/**
 * The map of «Заповідник», the grey build (WORLD-12; docs/worlds/world-6.md «Карта»): flat ground, as the first
 * world's, about 100 × 100 m - the keeper's yard in the middle and five lands round it like petals. No three.js here.
 *
 *                                 [Степ - Шустрячка, the sapling]
 *          [Ліс - Бурмило, the tracks]                          [Морський берег - Лелека, the scales]
 *                                 [Двір - the keeper's house, the trail camera]
 *          [Полярний край - Ковзанчик, the rink]                [Пустеля - Бабця Повільна, the feeding clock]
 *                                 (the wicket «Додому» on the yard's south edge)
 *
 * x to the east, z to the south (the top of the drawing is -z, as in the first world). The lands are discs of their own
 * ground; between the yard and a land there is nothing to cross - the low fences with open gates of the document come
 * with the look (step 2), they close nothing.
 */

export interface Place { x: number; z: number }
/** A land of the reserve: its middle and its radius, m. */
export interface Land extends Place { r: number }

/** m: the radius of the reserve a walker keeps inside (round its middle, the yard). */
export const RADIUS = 52;
/** m: the yard's radius - the keeper's house, the pens, the trail camera's table. */
export const YARD_R = 12;

export const LANDS = {
  yard: { x: 0, z: 0, r: YARD_R },
  forest: { x: -30, z: -14, r: 15 },
  steppe: { x: 0, z: -34, r: 15 },
  shore: { x: 30, z: -14, r: 15 },
  desert: { x: 25, z: 26, r: 14 },
  polar: { x: -25, z: 26, r: 14 },
} as const satisfies Record<string, Land>;
export type LandId = keyof typeof LANDS;
export const LAND_IDS = Object.keys(LANDS) as LandId[];

/** The land a point stands in: the nearest middle within its radius (and a margin), else null - the way between lands. */
export function landOf(x: number, z: number, margin = 2): LandId | null {
  let best: LandId | null = null, bd = Infinity;
  for (const id of LAND_IDS) {
    const l = LANDS[id], d = Math.hypot(x - l.x, z - l.z);
    if (d < l.r + margin && d < bd) { best = id; bd = d; }
  }
  return best;
}

/** The wicket «Додому» (to «Моя галявина»): on the yard's south edge; she arrives in front of it, facing the house. */
export const HOME_WICKET = { x: 0, z: YARD_R - 1, to: 'glade' } as const;
export const SPAWN: Place = { x: 0, z: YARD_R - 3.5 };
/**
 * The wicket «До Дерева» (the customer 2026-12-20: the way from the hub too, src/worlds/hub/layout.ts RESERVE_WAY): on
 * the yard's south edge west of the wicket home, between it and the path to the polar land, facing out of the yard; she
 * arrives from the hub in front of it (FROM_TREE), facing the yard's middle.
 */
const TREE_A = 1.95;   // rad from +x round to +z: the wicket home is at pi / 2, the polar path at about 2.34
export const TREE_WICKET = { x: Math.cos(TREE_A) * (YARD_R - 1), z: Math.sin(TREE_A) * (YARD_R - 1), facing: Math.atan2(Math.cos(TREE_A), Math.sin(TREE_A)), to: 'hub' } as const;
export const FROM_TREE = { x: Math.cos(TREE_A) * (YARD_R - 3.5), z: Math.sin(TREE_A) * (YARD_R - 3.5), facing: Math.atan2(-Math.cos(TREE_A), -Math.sin(TREE_A)) } as const;
/** The keeper's house in the yard's north: its door faces south; on its roof the fan of the feathers (the finale). */
export const HOUSE = { x: 0, z: -5, w: 6, d: 4.5, h: 3.2 } as const;
/** Where the finale is started: in front of the house's door. */
export const FAN_SPOT: Place = { x: HOUSE.x, z: HOUSE.z + HOUSE.d / 2 + 1.8 };

/** The easel (PLAY-29, src/game/easel.ts): in the yard's east, south of the pen; its picture turned to the yard's middle. */
export const EASEL = { x: 6.5, z: 2.5, facing: Math.atan2(-6.5, -2.5) } as const;

/** The residents' places (docs/worlds/world-6.md «Персонажи»): Бурмило at the edge of the forest by the yard. */
export const HOMES: Record<string, Place & { heading: number }> = {
  burmylo: { x: LANDS.forest.x + 8, z: LANDS.forest.z + 5, heading: 2.0 },
  leleka: { x: LANDS.shore.x - 6, z: LANDS.shore.z + 3, heading: -1.6 },
  shustriachka: { x: LANDS.steppe.x + 3, z: LANDS.steppe.z + 6, heading: 0.3 },
  povilna: { x: LANDS.desert.x - 4, z: LANDS.desert.z - 4, heading: -2.4 },
  kovzanchyk: { x: LANDS.polar.x + 5, z: LANDS.polar.z - 4, heading: 2.5 },
};

/** Khovrashok, Shustriachka's little brother (the world's pet, PLAY-09): by the burrows of the steppe. */
export const KHOVRASHOK: Place = { x: LANDS.steppe.x - 1.6, z: LANDS.steppe.z + 3.4 };

/** Leleka's scales with the feed (WORLD-32) in the middle of the shore: she looks at them east, from the yard's side. */
export const SCALES_AT = { x: LANDS.shore.x, z: LANDS.shore.z - 1, facing: Math.PI / 2 } as const;

/** The feeding clock by the oasis (WORLD-33 later): feather 4 lies in it (WORLD-08). */
export const CLOCK: Place = { x: LANDS.desert.x + 3, z: LANDS.desert.z + 2 };
/** The rink in the polar land (WORLD-36 later): feather 5 lies on its far edge (WORLD-08). */
export const RINK: Place = { x: LANDS.polar.x - 2, z: LANDS.polar.z + 2 };
export const RINK_FAR: Place = { x: LANDS.polar.x - 8, z: LANDS.polar.z + 7 };

/** The route the measurements walk (tools/reserve-grey.mjs): from the spawn round the lands and back to the house. */
export const ROUTE: readonly LandId[] = ['yard', 'forest', 'steppe', 'shore', 'desert', 'polar', 'yard'];
/** The landmark of each land that should be seen from the one before it on the route (its name in the scene). */
export const LANDMARKS: Record<LandId, string> = {
  yard: 'reserve-house', forest: 'reserve-oak', steppe: 'reserve-mound', shore: 'reserve-dune', desert: 'reserve-palm', polar: 'reserve-berg',
};

/** Half the side of the rink's ice (m): the square round RINK where a skate glides and a foot leaves no print. */
export const RINK_HALF = 4;
/**
 * What a foot leaves a print in (src/game/hero-prints.ts): the snow of the polar land and the sand of the desert, by
 * the land she stands in (`landOf`, its margin too); not the rink's ice, not the other lands nor the ways between them.
 */
export function printAt(x: number, z: number): 'snow' | 'sand' | null {
  const land = landOf(x, z);
  if (land === 'desert') return 'sand';
  if (land !== 'polar') return null;
  return Math.abs(x - RINK.x) < RINK_HALF && Math.abs(z - RINK.z) < RINK_HALF ? null : 'snow';
}

/**
 * The places of the mysterious stars (PLAY-24, src/game/mystery.ts: five of these each day): on open ground, off the paths,
 * the sea, the yard, every place of a deed, secret, find and landmark, the arena of the run after the stork (./stork.ts) and
 * the forest's trees (mystery.test.ts); apart from each other by 8 m. The whole of the reserve is open, so none is hidden.
 */
export const MYSTERY_SHOW_R = 22;
export const MYSTERY_SPOTS: readonly Place[] = [
  [2.5, 42.5], [10, 19.5], [-6.5, 43.5], [-32, -8.5], [-22, -30.5], [-9.5, 23.5], [-40, -6.5], [6.5, -33], [11, 32], [38.5, 18],
  [-29.5, 15.5], [-8.5, -15.5], [-15, -37.5], [-22.5, 3], [-6, 32.5], [13, -12.5], [16, -40], [11, -23], [-8.5, 15.5], [-0.5, 23.5],
].map(([x, z]) => ({ x, z }));
