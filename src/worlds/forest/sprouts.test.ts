// @vitest-environment happy-dom
/** Shustrik's accidental forest (./sprouts.ts): the places off the things of the forest, the days, the mark. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

import { FRIENDS } from './index';
import { MYSTERY_SPOTS, SECRET_CLEARINGS, ZONES } from './layout';
import { NOTE_PLACES } from './notes';
import { hidePlaces } from './owlet-hide';
import { placeTrees } from './scenery';
import {
  ASIDE, CARRY_MAX, HEDGEHOG_IN, ON_PATH, PLACES, PLANT_AT, PLANT_R, SPROUT_R, STAGES, TALK_R, TOUR_R, dayBefore, dayStep, readState, treesAt, valueOf,
} from './sprouts';
import { pathDist, streamDist, WATER_Y, height } from './terrain';
import { treeDoorOf } from './tree-room';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('Shustrik\'s accidental forest', () => {
  const all = [ON_PATH, ...ASIDE, ...PLACES.map((p) => PLANT_AT[p])];
  const shustrik = FRIENDS.find((f) => f.id === 'shustrik')!;

  it('puts one sprout on his tracks, two aside of them, the places to plant off every path', () => {
    expect(pathDist(ON_PATH.x, ON_PATH.z)).toBeLessThan(1);
    for (const p of ASIDE) { expect(pathDist(p.x, p.z)).toBeGreaterThan(3); expect(d(p, ON_PATH)).toBeLessThan(7); }
    for (const p of PLACES) expect(pathDist(PLANT_AT[p].x, PLANT_AT[p].z), p).toBeGreaterThan(3);
    expect(streamDist(PLANT_AT.brook.x, PLANT_AT.brook.z)).toBeLessThan(6);
    expect(d(PLANT_AT.edge, ZONES.grove)).toBeLessThan(13);
    expect(d(PLANT_AT.ash, ZONES.ash)).toBeLessThan(12);
  });

  it('keeps them on dry ground, clear of the trees, the stream, the owlet\'s places, the notes, the stars, the secrets and his door', () => {
    const trees = placeTrees().trees, hides = hidePlaces(), door = treeDoorOf().door;
    for (const p of all) {
      const at = JSON.stringify(p);
      expect(height(p.x, p.z), at).toBeGreaterThan(WATER_Y + 0.2);
      expect(Math.min(...trees.map((t) => d(t, p))), at).toBeGreaterThan(2.5);
      expect(streamDist(p.x, p.z), at).toBeGreaterThan(3.5);
      for (const h of hides) { expect(d(h, p), at).toBeGreaterThan(4); expect(d(h.mark, p), at).toBeGreaterThan(4); }
      for (const n of NOTE_PLACES) expect(d(n, p), at).toBeGreaterThan(3);
      for (const m of MYSTERY_SPOTS) expect(d(m, p), at).toBeGreaterThan(4);
      for (const s of SECRET_CLEARINGS) expect(d(s, p) - s.clear, at).toBeGreaterThan(1);
      expect(d(door, p), at).toBeGreaterThan(4);
    }
  });

  it('keeps every button of the scene out of every character\'s talk', () => {
    const buttons = [{ at: ON_PATH, r: SPROUT_R }, ...PLACES.map((p) => ({ at: PLANT_AT[p], r: PLANT_R }))];
    for (const f of FRIENDS) for (const b of buttons) expect(d(b.at, f), `${f.id} by ${JSON.stringify(b.at)}`).toBeGreaterThan(TALK_R + b.r);
  });

  it('lets her carry it to every place; the walk starts near him; the hedgehog comes in out of the glade', () => {
    for (const p of PLACES) expect(d(PLANT_AT[p], ON_PATH) + PLANT_R, p).toBeLessThan(CARRY_MAX);
    expect(d(ON_PATH, shustrik)).toBeLessThan(TOUR_R + 2);
    expect(d(HEDGEHOG_IN, ZONES.grove)).toBeGreaterThan(TOUR_R);
    expect(pathDist(HEDGEHOG_IN.x, HEDGEHOG_IN.z)).toBeLessThan(1);
  });

  it('reads the mark of a place and a stage, nothing else', () => {
    for (const p of PLACES) for (const s of STAGES) expect(readState({ v: valueOf(p, s), day: '2026-12-07' })).toEqual({ place: p, stage: s, day: '2026-12-07' });
    for (const v of ['brook', 'brook:egg', 'pond:moved', '', 'ash:moved:x']) expect(readState({ v, day: '2026-12-07' })).toBeNull();
    expect(readState(null)).toBeNull();
  });

  it('grows a step only on a later day, nothing before she moved it', () => {
    const st = (stage: 'moved' | 'saplings' | 'toured') => ({ place: 'edge' as const, stage, day: '2026-12-07' });
    expect(dayStep(null, '2026-12-09')).toBeNull();
    expect(dayStep(st('moved'), '2026-12-07')).toBeNull();
    expect(dayStep(st('moved'), '2026-12-06')).toBeNull();
    expect(dayStep(st('moved'), '2026-12-08')).toBe('saplings');
    expect(dayStep(st('saplings'), '2026-12-08')).toBe('tour');
    expect(dayStep(st('toured'), '2026-12-30')).toBeNull();
    expect(dayBefore('2026-12-01')).toBe('2026-11-30');
  });

  it('puts the third tree where she moved it', () => {
    expect(treesAt(null)[2]).toEqual(ON_PATH);
    for (const p of PLACES) expect(treesAt({ place: p, stage: 'saplings', day: '2026-12-07' })[2]).toEqual(PLANT_AT[p]);
  });
});
