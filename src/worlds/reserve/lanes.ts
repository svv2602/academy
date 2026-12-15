import { laneAlong, type LaneDef } from '../../game/star-lanes';
import { COLLECT, DAILY_PLACES, SUPPORTS } from './collect';
import { CLOCK, EASEL, MYSTERY_SPOTS, FAN_SPOT, HOME_WICKET, HOMES, HOUSE, KHOVRASHOK, LANDS, RINK, RINK_HALF, SCALES_AT, YARD_R, type LandId } from './layout';
import { STORK_AT } from './stork';
import { CHEST, DUNE, MIRAGE_AT, NEST, NEST_CAM } from './secrets';

/** m: a star of a lane keeps this far from a find, a secret, a mysterious star, the easel. */
export const KEEP = 3.5;
/** m: a star keeps this far from the home of a resident (it stands there, a talk reaches 6, the tasks it asks are by it). */
export const TALK_AT = 7;

/**
 * The run for the stork (the stream of the motion work: src/worlds/reserve/stork.ts STORK_COURSE): a strip 14 m by 14 m round
 * (-35, 5), turned 5.5 rad; no star of a lane lies in its reach.
 */
export const STORK_ARENA = { x: STORK_AT.x, z: STORK_AT.z, r: 7 * Math.SQRT2 + 2 } as const;

/** What the stars of the lanes keep clear of (./lanes.test.ts reads the same list). */
export const AVOID: readonly { x: number; z: number; r: number }[] = [
  ...COLLECT.items.map((i) => ({ x: i.x, z: i.z, r: KEEP })),
  ...DAILY_PLACES.map((p) => ({ ...p, r: KEEP })),
  ...MYSTERY_SPOTS.map((p) => ({ x: p.x, z: p.z, r: 4 })),
  ...SUPPORTS.map((s) => ({ x: s.x, z: s.z, r: s.r + KEEP })),
  ...[CHEST, NEST, NEST_CAM, MIRAGE_AT, DUNE, EASEL, SCALES_AT, CLOCK, FAN_SPOT, KHOVRASHOK, HOME_WICKET].map((p) => ({ x: p.x, z: p.z, r: KEEP })),
  { x: HOUSE.x, z: HOUSE.z, r: HOUSE.w / 2 + KEEP },
  // not across the rink: the ice, and the way the skate runs off it
  { x: RINK.x, z: RINK.z, r: RINK_HALF * Math.SQRT2 + KEEP },
  { x: STORK_ARENA.x, z: STORK_ARENA.z, r: STORK_ARENA.r },
  ...Object.values(HOMES).map((h) => ({ x: h.x, z: h.z, r: TALK_AT })),
];

/** The way from the middle of the yard to the middle of a land is a straight line (look/ground.ts toPath): a lane runs along it from the yard's edge. */
const way = (id: Exclude<LandId, 'yard'>, o: { from?: number; to?: number; max?: number } = {}): LaneDef =>
  laneAlong(id, [{ x: 0, z: 0 }, { x: LANDS[id].x, z: LANDS[id].z }], { from: o.from ?? YARD_R - 3, to: o.to ?? 0, max: o.max, skip: AVOID })!;

/**
 * The lanes of yellow stars of the reserve (A5a, src/game/star-lanes.ts): along the trodden paths from the yard to each land, from the
 * yard's edge outward - the first toward the forest, where Burmylo is the first friend. The rink is not crossed; the reserve has no ways
 * between the lands, so no lane runs from land to land.
 */
export const LANES: readonly LaneDef[] = [way('forest', { from: 8 }), way('steppe'), way('shore'), way('desert'), way('polar')];
