/** The queen and the suspiciously important stump (./crown.ts): the places off the things of the valley, the days, the mark. */
import { describe, expect, it } from 'vitest';
import { BED_R } from './bed';
import { FIFTH, BRANCH_AT } from './caterpillar';
import {
  BUSHES, BUSH_R, bushFor, CARRY_MAX, clearOf, emptyBush, hintAt, LEAD_S, LEAVES_S, DEER_AT, FOX_IN, FOUND_R, HORNS_AT, HORNS_R, OUT_R, QUEEN_AT, STUMP, STUMP_R, TALK_R, behind, bushOf, dayBefore, hidesToday, readState, stepOut, valueOf,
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

  it('gives her away step by step: nothing, the leaves of her bush, the sparkles', () => {
    expect([0, LEAVES_S - 0.1, LEAVES_S, LEAD_S - 0.1, LEAD_S, 500].map(hintAt)).toEqual(['none', 'none', 'leaves', 'leaves', 'lead', 'lead']);
  });

  it('an empty bush is one she stands by, never the one the queen is behind and never two at once', () => {
    BUSHES.forEach((b, i) => {
      expect(emptyBush((i + 1) % 3, b)).toBe(i);
      expect(emptyBush(i, b)).toBe(-1);
    });
    expect(emptyBush(0, STUMP)).toBe(-1);
    expect(emptyBush(0, QUEEN_AT)).toBe(-1);
  });

  it('the queen never hides behind a bush she stands by already; from her place and from the stump - the one of the day', () => {
    for (let i = 0; i < 3; i++) {
      expect(clearOf(i, QUEEN_AT)).toBe(i);
      expect(clearOf(i, { x: STUMP.x + 1, z: STUMP.z + 0.5 })).toBe(i);
      for (const b of BUSHES) expect(d(BUSHES[clearOf(i, b)], b)).toBeGreaterThan(BUSH_R);
    }
  });

  it('the queen found comes out beside her bush: from where she hid, clear of the leaves, the bush not between her and the heroine', () => {
    BUSHES.forEach((b, i) => {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2, at = { x: b.x + Math.sin(a) * 2.4, z: b.z + Math.cos(a) * 2.4 }, way = stepOut(i, at), o = way(1), what = `bush ${i}, she at ${k * 15} deg`;
        expect(d(way(0), behind(i)), what).toBeLessThan(1e-9);
        expect(d(o, b), what).toBeCloseTo(OUT_R);
        expect(d(o, at), what).toBeGreaterThan(1.2);
        // the line from the heroine to her passes the bush by
        const l = d(o, at), off = Math.abs((o.x - at.x) * (b.z - at.z) - (o.z - at.z) * (b.x - at.x)) / l;
        expect(off, what).toBeGreaterThan(1.3);
      }
    });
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
