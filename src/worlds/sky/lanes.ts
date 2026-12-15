import { laneAlong, type LaneDef } from '../../game/star-lanes';
import { COLLECT, DAILY_PLACES } from './collect';
import { CASTLE, CLOCK, CLOCK_AT, EASEL, GANGWAY, MYSTERY_SPOTS, OBSERVATORY, POTION_NOOK, SHRINE, TREE_ARCH, WINDS_AT, ZONES, pathBetween, type ZoneId } from './layout';

/** m: a star of a lane keeps this far from a find, a secret, a mysterious star, the easel. */
export const KEEP = 3.5;
/** m: a star keeps this far from the middle of a zone of a resident (it stands up to 4 m off it, a talk reaches 6; the tasks it asks are by it). */
export const TALK_AT = 10;
/** m: the lanes of the sky are drawn only this near a star: the world has no call to spare (139 of 140 in mills → castle), so no lane is in sight from the bridge to the mills. */
export const SHOW_R = 11;

/** What the stars of the lanes keep clear of (./lanes.test.ts reads the same list). */
export const AVOID: readonly { x: number; z: number; r: number }[] = [
  ...COLLECT.items.map((i) => ({ x: i.x, z: i.z, r: KEEP })),
  ...DAILY_PLACES.map((p) => ({ ...p, r: KEEP })),
  ...MYSTERY_SPOTS.map((p) => ({ ...p, r: KEEP })),
  ...[CLOCK, CLOCK_AT, GANGWAY, WINDS_AT, TREE_ARCH, EASEL, SHRINE, POTION_NOOK].map((p) => ({ x: p.x, z: p.z, r: KEEP })),
  { x: CASTLE.x, z: CASTLE.z, r: CASTLE.r + KEEP },
  { x: OBSERVATORY.x, z: OBSERVATORY.z, r: OBSERVATORY.r + KEEP },
  // the places of the residents and of the finale: every island with one on it
  ...(['observatory', 'dragon', 'mills', 'pier'] as const).map((z) => ({ x: ZONES[z].x, z: ZONES[z].z, r: TALK_AT })),
];

const between = (id: string, a: ZoneId, b: ZoneId, o: { from?: number; max?: number } = {}): LaneDef => {
  const path = pathBetween(a, b);
  if (!path) throw new Error(`the sky has no path from ${a} to ${b}`);
  return laneAlong(id, path, { from: o.from, max: o.max ?? 5, skip: AVOID })!;
};

/**
 * The lanes of yellow stars of the sky (A5a, src/game/star-lanes.ts): only on the islands and on the decks of the bridges, along the line
 * from one island's middle to the other's - never over the void, and never in the gap of the bridge Lazur builds (src/worlds/sky/layout.ts
 * CLOUD_GAP: the lane toward the dragon island ends before it). The first from the castle island, where she comes in and where Lazur
 * stands (a talk's reach off him), out over the bridge to the observatory; then the bridges to the dragon island and to the pier, and
 * from the observatory and from the dragon island back toward the castle. None on the bridge to the mills.
 */
export const LANES: readonly LaneDef[] = [
  between('observatory', 'castle', 'observatory', { from: 12 }),
  between('dragon', 'castle', 'dragon', { from: 12 }),
  between('pier', 'castle', 'pier', { from: 12 }),
  between('from-observatory', 'observatory', 'castle', { from: 12 }),
  between('from-dragon', 'dragon', 'castle', { from: 12 }),
];
