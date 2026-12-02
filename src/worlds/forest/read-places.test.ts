// @vitest-environment happy-dom
/**
 * The places of reading in the forest (./read-places.ts, LEARN-40): by the rule of the signpost, from the post between
 * the glade and the stream three places of other names in its ring; each on the forest's ground, off the residents,
 * the secrets, the maze, the finds and the trunks; the post itself in the open.
 */
import { describe, expect, it } from 'vitest';
import { inSignRing, readPlacesProblems, signpostProblems } from '../../game/worldtasks/signpost';
import { COLLECT, DAILY_PLACES } from './collect';
import { BIG_MUSHROOM } from './en-places';
import { ALTAR, ARRIVAL, EASEL, HALF, HOLLOW, LANDMARKS, MAZE_END, MAZE_IN, MYSTERY_SPOTS, OWL_TREE, SECRET_CLEARINGS, SPAWN, STREAM_HALF, ZONES, inMaze } from './layout';
import { READ_PLACES, SIGN_POST } from './read-places';
import { placeTrees, villageHouses } from './scenery';
import { streamDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** The residents in their zones (the glade's is the arch, not a resident: it is a place of reading) and the things of the forest. */
const BUSY = [...Object.values(ZONES).filter((z) => z !== ZONES.center), ...Object.values(LANDMARKS).filter((l) => l !== LANDMARKS.center), MAZE_IN, MAZE_END, HOLLOW, ALTAR, OWL_TREE, EASEL, SPAWN, ARRIVAL, ...villageHouses()];

describe('the places of reading in the forest', () => {
  it('are right by the rule, and the post has all three in its ring', () => {
    expect(readPlacesProblems(READ_PLACES, BUSY)).toEqual([]);
    expect(signpostProblems(READ_PLACES, SIGN_POST, BUSY)).toEqual([]);
    expect(inSignRing(READ_PLACES, SIGN_POST).map((p) => p.id)).toEqual(['glade', 'mushroom', 'stream']);
  });

  it('each and the post stand where she can walk: in the forest, out of the stream, the maze and the secrets, off the finds', () => {
    const bad = [...READ_PLACES, { id: 'post', ...SIGN_POST }].flatMap((p) => [
      Math.hypot(p.x, p.z) > HALF - 6 && 'beyond the forest',
      streamDist(p.x, p.z) < STREAM_HALF + 1 && 'in the stream',
      inMaze(p.x, p.z, 4) && 'in the maze',
      SECRET_CLEARINGS.some((c) => d(c, p) < c.clear + 3) && 'at a secret',
      [...COLLECT.items, ...DAILY_PLACES, ...MYSTERY_SPOTS].some((f) => d(f, p) < 4) && 'at a find or a mysterious star',
    ].filter(Boolean).map((w) => `${p.id} (${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
    expect(BUSY.every((b) => d(b, SIGN_POST) > 5)).toBe(true);
  });

  it('no trunk at a place or at the post (the big mushroom has its own cap: none under it)', () => {
    const { trees } = placeTrees();
    const bad = [...READ_PLACES, { id: 'post', ...SIGN_POST, kind: 'post' }].flatMap((p) => trees
      .filter((t) => d(t, p) < (p.kind === 'mushroom' ? BIG_MUSHROOM.r * 1.95 + 1.2 : 2))
      .map((t) => `${p.id}: a trunk at (${t.x.toFixed(1)}, ${t.z.toFixed(1)})`));
    expect(bad).toEqual([]);
  });
});
