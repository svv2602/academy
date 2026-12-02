/**
 * Pip in the sky, the white clouds of his command and the signpost at the crossing of the bridges (./en-places.ts,
 * WORLD-27, LEARN-23, LEARN-40): by the rules of both tasks; every place on the deck of a bridge past the castle island's
 * edge, none on the bridge of the cloud gap, clear of the finds; he and the post on the island, out of everyone's way.
 */
import { describe, expect, it } from 'vitest';
import { EN_GO_FAR, EN_GO_NEAR, enPlacesProblems, inRing, kindsAt } from '../../game/worldtasks/en-go';
import { inSignRing, readPlacesProblems, signpostProblems } from '../../game/worldtasks/signpost';
import { COLLECT, DAILY_PLACES } from './collect';
import { AIRSHIP_MOORING, ARCH_OUT, EN_GIVEN, EN_PLACES, PIP_PLACE, READ_PLACES, SIGN_POST, WHITE_CLOUDS, buildWhiteClouds } from './en-places';
import { CASTLE, CLOUD_GAP, EASEL, ISLANDS, LANDMARKS, MYSTERY_SPOTS, SPAWN, TREE_ARCH } from './layout';
import { bridgeAt, islandAt } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const BUSY = [...Object.values(LANDMARKS), CASTLE, EASEL, SPAWN, TREE_ARCH, ARCH_OUT];
const FINDS = [...COLLECT.items, ...DAILY_PLACES, ...MYSTERY_SPOTS];

describe('the white clouds of his command', () => {
  it('are in order by the rule of the task: each 15-25 m from him, clear of the residents; three, on three bridges', () => {
    expect(enPlacesProblems(EN_PLACES, EN_GIVEN, BUSY)).toEqual([]);
    expect(kindsAt(EN_PLACES, EN_GIVEN)).toEqual(['cloud']);
    expect(inRing(EN_PLACES, 'cloud', EN_GIVEN)).toHaveLength(3);
    expect(EN_PLACES.every((p) => d(p, EN_GIVEN) >= EN_GO_NEAR && d(p, EN_GIVEN) <= EN_GO_FAR)).toBe(true);
    expect(new Set(WHITE_CLOUDS.map((c) => String(bridgeAt(c.x, c.z)))).size).toBe(3);
  });

  it('she stands on the deck of a bridge by each, past the island\'s edge, never on the bridge of the cloud gap, clear of the finds', () => {
    const bad = [...WHITE_CLOUDS, ...READ_PLACES].flatMap((p) => [
      !bridgeAt(p.x, p.z) && 'not on a bridge',
      islandAt(p.x, p.z) !== null && 'on an island',
      String(bridgeAt(p.x, p.z)) === String(CLOUD_GAP.bridge) && 'on the bridge of the cloud gap',
      FINDS.some((f) => d(f, p) < 5) && 'at a find or a star',
    ].filter(Boolean).map((w) => `(${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
  });

  it('one mesh of the shared cloth for the three, each cloud out over the sea beside its deck', () => {
    const m = buildWhiteClouds(() => 0);
    expect(m.name).toBe('white-clouds');
    expect((m.material as { name: string }).name).toMatch(/^style:cloth/);
    for (const c of WHITE_CLOUDS) expect(bridgeAt(c.x + c.side[0], c.z + c.side[1])).toBeNull();
  });
});

describe('Pip and the signpost on the castle island', () => {
  it('he stands by the arch on the island, out of its passage, facing where she comes out', () => {
    expect(islandAt(PIP_PLACE.x, PIP_PLACE.z)).toBe('castle');
    expect(bridgeAt(PIP_PLACE.x, PIP_PLACE.z)).toBeNull();
    expect(d(PIP_PLACE, TREE_ARCH)).toBeGreaterThan(3);
    expect(d(PIP_PLACE, EASEL)).toBeGreaterThan(3.5);
    expect(d(PIP_PLACE, CASTLE)).toBeGreaterThan(CASTLE.r + 3);
    expect(PIP_PLACE.heading).toBeCloseTo(Math.atan2(ARCH_OUT.x - PIP_PLACE.x, ARCH_OUT.z - PIP_PLACE.z), 6);
  });

  it('the post at the crossing has the three ways in its ring; the places are right by the rule of reading', () => {
    expect(readPlacesProblems(READ_PLACES, BUSY)).toEqual([]);
    expect(signpostProblems(READ_PLACES, SIGN_POST, BUSY)).toEqual([]);
    expect(inSignRing(READ_PLACES, SIGN_POST).map((p) => p.id)).toEqual(['mills', 'pier', 'observatory']);
    expect(READ_PLACES.every((p) => p.go === true)).toBe(true);   // ways, not spots: a scroll sends her to them
    expect(islandAt(SIGN_POST.x, SIGN_POST.z)).toBe('castle');
    expect(bridgeAt(SIGN_POST.x, SIGN_POST.z)).toBeNull();
    expect(BUSY.every((b) => d(b, SIGN_POST) > 4)).toBe(true);
    expect(d(SIGN_POST, ISLANDS.castle)).toBeLessThan(4);
  });

  it('the airship is moored by the island\'s edge, off the bridges, far from Pip, the arch and the easel', () => {
    const m = AIRSHIP_MOORING;
    expect(d(m, ISLANDS.castle)).toBeGreaterThan(ISLANDS.castle.r - 4);
    expect(d(m, ISLANDS.castle)).toBeLessThan(ISLANDS.castle.r + 3);
    expect(bridgeAt(m.x, m.z)).toBeNull();
    for (const b of [PIP_PLACE, TREE_ARCH, EASEL, SPAWN, SIGN_POST]) expect(d(m, b), `${b.x}, ${b.z}`).toBeGreaterThan(8);
    expect(FINDS.every((f) => d(f, m) > 3)).toBe(true);
  });
});
