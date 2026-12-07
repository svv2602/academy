/** The queen and the suspiciously important stump (./crown.ts): the places off the things of the valley, the days, the mark. */
import { describe, expect, it } from 'vitest';
import { BED_R } from './bed';
import { FIFTH, BRANCH_AT } from './caterpillar';
import {
  BUSHES, bushFor, CARRY_MAX, DEER_AT, FOX_IN, FOUND_R, HORNS_AT, HORNS_R, QUEEN_AT, STUMP, STUMP_R, TALK_R, behind, bushOf, dayBefore, hidesToday, readState, valueOf,
} from './crown';
import { SEEDBED, SEEDBED_REACH } from './early-bed';
import { MYSTERY_SPOTS } from './layout';
import { QUESTS, SHRINE } from './quests';
import { height, pathDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the queen and the suspiciously important stump', () => {
  it('copies the homes of the queen and the deer', () => {
    expect(QUESTS.find((q) => q.id === 'queen')).toMatchObject(QUEEN_AT);
    expect(QUESTS.find((q) => q.id === 'deer')).toMatchObject(DEER_AT);
  });

  it('puts the stump and the bushes by the queen, off the path, the stars and one another', () => {
    for (const p of [STUMP, ...BUSHES]) {
      expect(pathDist(p.x, p.z), JSON.stringify(p)).toBeGreaterThan(2);
      for (const m of MYSTERY_SPOTS) expect(d(m, p)).toBeGreaterThan(4);
      expect(d(p, QUEEN_AT)).toBeLessThan(12);
    }
    for (const b of BUSHES) { expect(d(b, STUMP)).toBeGreaterThan(3.5); expect(d(b, STUMP)).toBeLessThan(6); }
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) expect(d(BUSHES[i], BUSHES[j])).toBeGreaterThan(2 * FOUND_R);
    expect(pathDist(HORNS_AT.x, HORNS_AT.z)).toBeGreaterThan(2);
    expect(height(HORNS_AT.x, HORNS_AT.z)).toBeGreaterThan(-0.5);
  });

  it('keeps every button of the scene out of every character\'s talk, off the bed by the wicket and the butterfly\'s', () => {
    const buttons = [{ at: STUMP, r: STUMP_R }, { at: HORNS_AT, r: HORNS_R }];
    for (const q of QUESTS) for (const b of buttons) expect(d(b.at, q), `${q.id} by ${JSON.stringify(b.at)}`).toBeGreaterThan(TALK_R + b.r);
    for (const b of buttons) {
      expect(d(b.at, SEEDBED)).toBeGreaterThan(SEEDBED_REACH + b.r + 2);
      for (const o of [FIFTH, BRANCH_AT.pond, BRANCH_AT.gazebo]) expect(d(b.at, o)).toBeGreaterThan(5);
      expect(d(b.at, SHRINE)).toBeGreaterThan(BED_R[1] + 3);
    }
    // where she finds the queen is no other button's
    for (let i = 0; i < 3; i++) for (const q of QUESTS) expect(d(behind(i), q)).toBeGreaterThan(TALK_R + FOUND_R);
  });

  it('lets her carry the crown to the deer; the fox comes in from out of the stump\'s glade', () => {
    expect(d(QUEEN_AT, HORNS_AT) + HORNS_R).toBeLessThan(CARRY_MAX);
    expect(d(FOX_IN, STUMP)).toBeGreaterThan(10);
  });

  it('reads the mark of a way played, nothing else', () => {
    for (const w of ['stump', 'horns'] as const) expect(readState({ v: valueOf(w), day: '2026-12-07' })).toEqual({ way: w, day: '2026-12-07' });
    for (const v of ['stump', 'stump:placed', 'deer:played', '', 'horns:played:x']) expect(readState({ v, day: '2026-12-07' })).toBeNull();
    expect(readState(null)).toBeNull();
  });

  it('hides her again only on a later day, behind another bush than the day before', () => {
    const st = { way: 'stump' as const, day: '2026-12-07' };
    expect(hidesToday(null, '2026-12-09')).toBe(false);
    expect(hidesToday(st, '2026-12-07')).toBe(false);
    expect(hidesToday(st, '2026-12-06')).toBe(false);
    expect(hidesToday(st, '2026-12-08')).toBe(true);
    let day = '2026-12-31';
    for (let k = 0; k < 40; k++) { const prev = dayBefore(day); expect(bushOf(prev), day).not.toBe(bushOf(day)); day = prev; }
    expect(bushOf(null)).toBe(0);
    // a game on a later day never behind the bush of the last one, however many days apart
    for (let k = 1; k <= 9; k++) { let d2 = '2026-12-20'; for (let j = 0; j < k; j++) d2 = dayBefore(d2); expect(bushFor({ way: 'stump', day: d2 }, '2026-12-20'), String(k)).not.toBe(bushOf(d2)); }
  });
});
