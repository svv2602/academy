import { laneAlong, type LaneDef } from '../../game/star-lanes';
import { COLLECT, DAILY_PLACES } from './collect';
import { EASEL, MAZE_IN, MYSTERY_SPOTS, SECRET_CLEARINGS, SPAWN, ZONES, pathBetween, type ZoneId } from './layout';

/** m: a star of a lane keeps this far from a find, a secret, a mysterious star, the easel. */
export const KEEP = 3.5;
/** m: a star keeps this far from the middle of a zone of a resident (the friend stands up to 4 m off it, a talk reaches 6). */
export const TALK_AT = 10;

/** What the stars of the lanes keep clear of (./lanes.test.ts reads the same list): the finds, the secrets, the stars of the days, the easel. */
export const AVOID: readonly { x: number; z: number; r: number }[] = [
  ...COLLECT.items.map((i) => ({ x: i.x, z: i.z, r: KEEP })),
  ...DAILY_PLACES.map((p) => ({ ...p, r: KEEP })),
  ...MYSTERY_SPOTS.map((p) => ({ ...p, r: KEEP })),
  ...SECRET_CLEARINGS.map((c) => ({ x: c.x, z: c.z, r: c.clear })),
  { x: EASEL.x, z: EASEL.z, r: KEEP },
  // the places of the residents and of the finale (their talk's reach, and the tasks they ask are by them): every zone but the central glade, where she comes in
  ...(['village', 'owl', 'maze', 'grove', 'ash', 'oak'] as const).map((z) => ({ x: ZONES[z].x, z: ZONES[z].z, r: TALK_AT })),
  { x: MAZE_IN.x, z: MAZE_IN.z, r: TALK_AT },      // the hedgehog stands at the maze's door
];

/** A lane along the path of the map between two zones. */
const between = (id: string, a: ZoneId, b: ZoneId, o: { from?: number } = {}): LaneDef => {
  const path = pathBetween(a, b);
  if (!path) throw new Error(`the forest has no path from ${a} to ${b}`);
  return laneAlong(id, o.from === undefined ? path : [SPAWN, ...path], { from: o.from, skip: AVOID })!;
};

/**
 * The lanes of yellow stars of the forest (A5a, src/game/star-lanes.ts): the first from the central glade, where she comes in,
 * to the mushroom village and its first friend; then the ways on to the Owl glade and to the maze, from the stream to the Old Ash, and the one to the Oak.
 * Along the real paths, a talk's reach off every end (TALK_AT, the places of the residents). None over the stream: no one of them crosses it.
 */
export const LANES: readonly LaneDef[] = [
  between('village', 'center', 'village', { from: 2 }),
  between('owl', 'village', 'owl'),
  between('maze', 'village', 'maze'),
  between('ash', 'stream', 'ash'),
  between('oak', 'center', 'oak'),
];
