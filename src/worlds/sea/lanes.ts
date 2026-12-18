import { laneAlong, type LaneDef } from '../../game/star-lanes';
import { COLLECT, DAILY_PLACES } from './collect';
import { CABIN, CORAL_NEST, EASEL, GROTTO, LIFT_ROCK, LOOKOUT, MYSTERY_SPOTS, SCHOOL, SQUARE_ARCH, TREE_ARCH, ZONES, pathBetween, type ZoneId } from './layout';

/** m: a star of a lane keeps this far from a find, a secret, a mysterious star, the easel. */
export const KEEP = 3.5;
/** m: a star keeps this far from the middle of a zone (a resident stands up to 4 m off it, a talk reaches 6; the tasks they ask are by them). */
export const TALK_AT = 10;

/** What the stars of the lanes keep clear of (./lanes.test.ts reads the same list). */
export const AVOID: readonly { x: number; z: number; r: number }[] = [
  ...COLLECT.items.map((i) => ({ x: i.x, z: i.z, r: KEEP })),
  ...DAILY_PLACES.map((p) => ({ ...p, r: KEEP })),
  ...MYSTERY_SPOTS.map((p) => ({ ...p, r: KEEP })),
  ...[CABIN, CORAL_NEST, SCHOOL, SQUARE_ARCH, TREE_ARCH].map((p) => ({ x: p.x, z: p.z, r: KEEP + 1.5 })),
  ...[LIFT_ROCK, LOOKOUT].map((p) => ({ x: p.x, z: p.z, r: p.r + KEEP })),
  { x: GROTTO.x, z: GROTTO.z, r: GROTTO.clear },
  { x: EASEL.x, z: EASEL.z, r: KEEP },
  // the places of the residents and of the finale: every zone but the square, where she comes in (the gate: the shell lock's task)
  ...(['ship', 'trench', 'reef', 'garden', 'grotto', 'gate', 'throne'] as const).map((z) => ({ x: ZONES[z].x, z: ZONES[z].z, r: TALK_AT })),
];

const between = (id: string, a: ZoneId, b: ZoneId, o: { from?: number; max?: number } = {}): LaneDef => {
  const path = pathBetween(a, b);
  if (!path) throw new Error(`the sea has no path from ${a} to ${b}`);
  return laneAlong(id, path, { from: o.from, max: o.max, skip: AVOID })!;
};

/**
 * The lanes of yellow stars of the sea (A5a, src/game/star-lanes.ts): the first from the square, where she comes in and where Khvylia
 * stands (a talk's reach off her), along the current toward the reef and Bulk; then the ways to the ship, from the reef to the trench,
 * to the grotto and from the grotto to the gate. Along the real paths, a talk's reach off every end. A star floats over the bottom as
 * she swims or walks it: it is taken by where she is, not by how high (src/game/star-lanes.ts).
 */
export const LANES: readonly LaneDef[] = [
  between('reef', 'square', 'reef', { from: 9 }),
  between('ship', 'square', 'ship', { from: 9 }),
  between('trench', 'reef', 'trench'),
  between('grotto', 'square', 'grotto', { from: 9 }),
  between('gate', 'grotto', 'gate', { max: 4 }),
];
