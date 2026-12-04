/**
 * The places of reading in the valley (./read-places.ts, LEARN-40): by the rule of the signpost, from the post by Pip's
 * feeder three places of other names in its ring; each on the valley's ground, off the residents, the finds and the
 * trees; the post itself in the open.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import { inSignRing, readPlacesProblems, signpostProblems } from '../../game/worldtasks/signpost';
import { DAILY_PLACES, OAKS, SUPPORTS } from './collect';
import { EN_GIVEN } from './en-places';
import { BOULDERS } from './hiding';
import { CASTLE, CHEST, CRYSTAL, EASEL, GLADE, MYSTERY_SPOTS, PATCH, POND, SHOP_SIGN, SPAWN, TREE_WAY, UNICORN, WORLD_R } from './layout';
import { QUESTS, SHRINE } from './quests';
import { READ_PLACES, SIGN_POST } from './read-places';
import { placeTrees } from './scenery';
import { pathDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const BUSY = [...QUESTS, UNICORN, SHRINE, CHEST, CRYSTAL, SHOP_SIGN, EASEL, TREE_WAY, PATCH, SPAWN];

describe('the places of reading in the valley', () => {
  it('are right by the rule, and the post by Pip has all three in its ring', () => {
    expect(readPlacesProblems(READ_PLACES, BUSY)).toEqual([]);
    expect(signpostProblems(READ_PLACES, SIGN_POST, BUSY)).toEqual([]);
    expect(inSignRing(READ_PLACES, SIGN_POST).map((p) => p.id)).toEqual(['pond', 'house', 'flowers']);
    expect(READ_PLACES.map((p) => p.id)).toEqual(['pond', 'house', 'flowers']);
  });

  it('the post stands in the open by Pip, off the path\'s middle, off everything with a tap of its own', () => {
    expect(d(SIGN_POST, EN_GIVEN)).toBeGreaterThan(1.5);
    expect(d(SIGN_POST, EN_GIVEN)).toBeLessThan(4);
    expect(BUSY.every((b) => d(b, SIGN_POST) > 4)).toBe(true);
  });

  it('each stands where she can walk to it: in the valley, out of the pond, the castle and the glade, off the stars and the finds', () => {
    const bad = READ_PLACES.flatMap((p) => [
      Math.hypot(p.x, p.z) > WORLD_R - 9 && 'beyond the valley',
      pathDist(p.x, p.z) > 12 && 'far from the path',
      d(p, POND) < POND.r + 1.5 && 'in the pond',
      d(p, CASTLE) < 16 && 'in the castle',
      d(p, GLADE) < GLADE.r + 4 && 'in the glade',
      MYSTERY_SPOTS.some((m) => d(p, m) < 5) && 'at a place of a mysterious star',
      BOULDERS.some((b) => d(p, b) < b.r + 3) && 'at a boulder',
      OAKS.some((o) => d(p, o) < 4) && 'at an oak of the acorns',
      SUPPORTS.some((s) => d(p, s) < 3) && 'at a stump or a stone she jumps on',
      DAILY_PLACES.some((s) => d(p, s) < 4) && 'at a place of the find of the day',
    ].filter(Boolean).map((w) => `${p.id} (${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
  });

  for (const [what, density] of [['the phone', 0.75], ['the computer', 1]] as const) {
    it(`no trunk stands at a place or at the post (${what})`, () => {
      const { placed: loop, grove, drawing } = placeTrees(mulberry32(2024), density);
      const placed = [...loop, ...drawing];   // the tree of the drawing (PLAY-50) stands among them
      const at = [...READ_PLACES.filter((p) => p.kind !== 'house').map((p) => ({ id: p.id, x: p.x, z: p.z })), { id: 'post', ...SIGN_POST }];
      const bad = at.flatMap((p) => [...placed, ...grove].filter((t) => d(t, p) < 2).map((t) => `${p.id}: a trunk at (${t.x.toFixed(1)}, ${t.z.toFixed(1)})`));
      expect(bad).toEqual([]);
    });
  }
});
