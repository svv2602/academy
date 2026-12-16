// @vitest-environment happy-dom
/** The forest's carrot (./carrot.ts): the patch and the rabbit's way off the things of the forest. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

import { CARROT_AT, CARROT_CLEAR, CARROT_FROM, CARROT_R, FROM_D, SEEN_D, openSide } from './carrot';
import { COLLECT, DAILY_PLACES } from './collect';
import { HOP_COURSE } from './hop';
import { FRIENDS } from './index';
import { ARRIVAL, inMaze, MYSTERY_SPOTS, SECRET_CLEARINGS, ZONES } from './layout';
import { NOTE_PLACES } from './notes';
import { placeTrees } from './scenery';
import { ASIDE, ON_PATH, PLACES, PLANT_AT, TALK_R } from './sprouts';
import { height, pathDist, streamDist, WATER_Y } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the forest\'s carrot', () => {
  it('lies by the central glade, seen from the way to the village, off it, on dry ground', () => {
    expect(d(CARROT_AT, ZONES.center)).toBeLessThan(12);
    expect(pathDist(CARROT_AT.x, CARROT_AT.z)).toBeGreaterThan(4);
    expect(pathDist(CARROT_AT.x, CARROT_AT.z)).toBeLessThan(8);
    expect(d(CARROT_AT, ARRIVAL)).toBeLessThan(SEEN_D);
    expect(height(CARROT_AT.x, CARROT_AT.z)).toBeGreaterThan(WATER_Y);
    expect(streamDist(CARROT_AT.x, CARROT_AT.z)).toBeGreaterThan(5);
  });

  it('is clear of the trees, the finds, the stars, the notes, the sprouts, the secrets and every talk', () => {
    const trees = placeTrees().trees;
    expect(Math.min(...trees.map((t) => d(t, CARROT_AT)))).toBeGreaterThan(CARROT_CLEAR);
    for (const p of [...COLLECT.items, ...DAILY_PLACES, ...MYSTERY_SPOTS, ...NOTE_PLACES, ON_PATH, ...ASIDE, ...PLACES.map((k) => PLANT_AT[k]), HOP_COURSE]) {
      expect(d(p, CARROT_AT), JSON.stringify(p)).toBeGreaterThan(6);
    }
    for (const s of SECRET_CLEARINGS) expect(d(s, CARROT_AT) - s.clear).toBeGreaterThan(3);
    for (const f of FRIENDS) expect(d(f, CARROT_AT), f.id).toBeGreaterThan(TALK_R + CARROT_R + 3);
  });

  it('puts the rabbit on the side of the patch the camera sees past her', () => {
    const camera = { x: 0, z: 10 }, patch = { x: 0, z: 0 };                 // looking -z: the screen's right is +x
    expect(openSide(camera, patch, { x: 1, z: 1.5 }).x).toBeCloseTo(-1);
    expect(openSide(camera, patch, { x: -1, z: 1.5 }).x).toBeCloseTo(1);
    expect(openSide(camera, patch, { x: 0, z: 1.5 }).x).toBeCloseTo(-1);
    // looking -x, from the arch: her nearer the screen's right (-z) - the rabbit on its left (+z)
    expect(openSide({ x: 10, z: 0 }, patch, { x: 1.5, z: -0.6 }).z).toBeCloseTo(1);
  });

  it('gives the rabbit a straight way with no trunk, water or hedge on it', () => {
    const trees = placeTrees().trees;
    for (let k = 0; k <= FROM_D; k++) {
      const p = { x: CARROT_AT.x + ((CARROT_FROM.x - CARROT_AT.x) * k) / FROM_D, z: CARROT_AT.z + ((CARROT_FROM.z - CARROT_AT.z) * k) / FROM_D };
      expect(Math.min(...trees.map((t) => d(t, p))), `${k} m`).toBeGreaterThan(1.2);
      expect(streamDist(p.x, p.z), `${k} m`).toBeGreaterThan(5);
      expect(inMaze(p.x, p.z, 1), `${k} m`).toBe(false);
    }
  });
});
