/**
 * The summer details of the sea (./summer-things.ts): where the starfish and the shells lie, and what they cost.
 */
import { describe, expect, it } from 'vitest';
import { COLLECT, DAILY_PLACES } from './collect';
import { SCHOOL, SPAWN } from './layout';
import { CLEAR, beachGeometry, beachPlaces, butterflyGeometry } from './summer-things';
import { busyPlaces } from './wayside';

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const triangles = (g: { getAttribute(n: string): { count: number } }) => g.getAttribute('position').count / 3;

describe('the starfish and the shells of the summer', () => {
  const places = beachPlaces();

  it('lie the same every time, a good number of them before her as she comes in', () => {
    expect(beachPlaces()).toEqual(places);
    expect(places.filter((p) => near(p, SPAWN) < 12 && p.z < SPAWN.z).length).toBeGreaterThanOrEqual(6);
  });

  it('none by a find, a secret\'s shell, the school or a place kept clear', () => {
    for (const p of places) {
      for (const f of [...COLLECT.items, ...DAILY_PLACES]) expect(near(p, f)).toBeGreaterThanOrEqual(CLEAR.find);
      for (const b of busyPlaces()) expect(near(p, b)).toBeGreaterThanOrEqual(CLEAR.thing);
      expect(near(p, SCHOOL)).toBeGreaterThanOrEqual(CLEAR.school);
    }
    const keep = { x: places[0].x, z: places[0].z, r: 6 };
    for (const p of beachPlaces([keep])) expect(near(p, keep)).toBeGreaterThanOrEqual(6);
  });

  it('cost little: the sand and the fish together stay under 13 thousand triangles', () => {
    expect(places.length * triangles(beachGeometry()) + 43 * triangles(butterflyGeometry())).toBeLessThan(13_000);
  });
});
