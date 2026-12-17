import { laneAlong, type LaneDef } from '../../game/star-lanes';
import { COLLECT, DAILY_PLACES } from './collect';
import { JELLY, JELLY_AT } from './jelly';
import {
  CANDY_BOX, CAVE, COTTON_CLOUD, EASEL, FOUNTAIN, GUM_MACHINE, HOUSE_DOOR, MILLSTONE, MYSTERY_SPOTS, SCALES_AT, SPAWN, ZONES, pathBetween, type ZoneId,
} from './layout';

/** m: a star of a lane keeps this far from a find, a secret, a mysterious star, the easel. */
export const KEEP = 3.5;
/** m: a star keeps this far from the middle of a zone (a resident stands up to 4 m off it, a talk reaches 6; the tasks they ask are by them). */
export const TALK_AT = 10;

/** What the stars of the lanes keep clear of (./lanes.test.ts reads the same list). */
export const AVOID: readonly { x: number; z: number; r: number }[] = [
  ...COLLECT.items.map((i) => ({ x: i.x, z: i.z, r: KEEP })),
  ...DAILY_PLACES.map((p) => ({ ...p, r: KEEP })),
  ...MYSTERY_SPOTS.map((p) => ({ ...p, r: KEEP })),
  ...[CANDY_BOX, COTTON_CLOUD, GUM_MACHINE, HOUSE_DOOR, MILLSTONE, SCALES_AT, FOUNTAIN].map((p) => ({ x: p.x, z: p.z, r: KEEP })),
  { x: CAVE.x, z: CAVE.z, r: CAVE.r + KEEP },
  { x: EASEL.x, z: EASEL.z, r: KEEP },
  // the jelly trampoline and the sweets over it (./jelly.ts)
  { x: JELLY_AT.x, z: JELLY_AT.z, r: JELLY.r + KEEP },
  // the places of the residents and of the finale: every zone but the square, where she comes in
  ...(['palace', 'garden', 'town', 'market', 'mill'] as const).map((z) => ({ x: ZONES[z].x, z: ZONES[z].z, r: TALK_AT })),
];

const between = (id: string, a: ZoneId, b: ZoneId, o: { from?: number; max?: number; start?: boolean } = {}): LaneDef => {
  const path = pathBetween(a, b);
  if (!path) throw new Error(`the Sweet Land has no path from ${a} to ${b}`);
  return laneAlong(id, o.start ? [SPAWN, ...path] : path, { from: o.from, max: o.max, skip: AVOID })!;
};

/**
 * The lanes of yellow stars of the Sweet Land (A5a, src/game/star-lanes.ts): the first from the square, where she comes in and where Pastila
 * stands (a talk's reach off her), along the caramel path toward Imbir in the gingerbread town; then the ways to the garden, to the palace, to the market and to the mill. Along the
 * real paths, a talk's reach off every end; none over the river (no lane crosses it).
 */
export const LANES: readonly LaneDef[] = [
  between('town', 'square', 'town', { from: 9 }),
  between('garden', 'town', 'garden'),
  between('palace', 'square', 'palace', { from: 9 }),
  between('market', 'town', 'market', { max: 4 }),
  between('mill', 'square', 'mill', { from: 9 }),
];
