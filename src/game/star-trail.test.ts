/**
 * The short adventure of a golden star (step 3, PLAY-34 as docs/18 adds to it): two places of reading seen from the star,
 * chosen by the day; the state of the day; who tells the way.
 */
import { describe, expect, it } from 'vitest';
import { READ_PLACES as FAIRY } from '../worlds/fairy/read-places';
import { READ_PLACES as FOREST } from '../worlds/forest/read-places';
import { MYSTERY_SPOTS as FAIRY_SPOTS } from '../worlds/fairy/layout';
import { MYSTERY_SPOTS as FOREST_SPOTS } from '../worlds/forest/layout';
import { TRAIL_FAR, TRAIL_NEAR, startTrail, trailLine, trailOf, trailPlaces } from './star-trail';

const DAYS = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));

describe('the places of an adventure', () => {
  it.each([['fairy', FAIRY, FAIRY_SPOTS], ['forest', FOREST, FOREST_SPOTS]] as const)('%s: from every star, two different places of the world; 8-25 m away when the world has two such; the same all day', (world, places, spots) => {
    for (const at of spots) for (const day of DAYS.slice(0, 5)) {
      const two = trailPlaces(places, at, world, day)!;
      expect(two).toHaveLength(2);
      expect(two[0].id).not.toBe(two[1].id);
      const d = (p: { x: number; z: number }) => Math.hypot(p.x - at.x, p.z - at.z);
      if (places.filter((p) => d(p) >= TRAIL_NEAR && d(p) <= TRAIL_FAR).length >= 2) for (const p of two) expect([d(p) >= TRAIL_NEAR, d(p) <= TRAIL_FAR]).toEqual([true, true]);
      expect(trailPlaces(places, at, world, day)).toEqual(two);
    }
  });

  it('either place may be the place of the gift, by the day', () => {
    const at = FAIRY_SPOTS[0], first = new Set(DAYS.map((d) => trailPlaces(FAIRY, at, 'fairy', d)![0].id));
    expect(first.size).toBeGreaterThan(1);
  });

  it('none in a world of fewer than two places', () => {
    expect(trailPlaces(FAIRY.slice(0, 1), FAIRY_SPOTS[0], 'fairy', DAYS[0])).toBeNull();
  });
});

describe('the state of the day and its lines', () => {
  it('a new day has none; started, it is kept for the day', () => {
    const ws = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    expect(trailOf(ws, DAYS[0])).toBeNull();
    startTrail(ws, DAYS[0], 3, 'pond', 'house');
    expect(trailOf(ws, DAYS[0])).toEqual({ day: DAYS[0], star: 3, place: 'pond', other: 'house', found: false });
    expect(trailOf(ws, DAYS[1])).toBeNull();
  });

  it('Pip tells the way in English, the cat with English off', () => {
    expect([trailLine('fairy', 'pond', true), trailLine('fairy', 'pond', false)]).toEqual(['trail_fairy_pond', 'trail_cat_fairy_pond']);
  });
});
