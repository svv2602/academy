// @vitest-environment happy-dom
/**
 * The singing stones of the glade behind the waterfall (PLAY-62, ./stones.ts): inside the glade, out of the way in and
 * of its finding, away from the drawing's things and from the niche of the entrance's right pillar (Д2); one button at a
 * time; any order, the song of all three once a visit, in game time.
 */
import { describe, expect, it } from 'vitest';
import { ANSWER_MUSHROOM, CRACK, GLADE_TREE } from './drawing-place';
import { GLADE_FACE, GLADE_RING_R, gladeRocks } from './hiding';
import { GLADE } from './layout';
import { SHINE_R, SIGNS, fireflyPlaces } from './firefly';
import { NICHE_R, TAKE_R, nichePlaces } from './niche';
import { spotInReach } from '../../game/player';
import { CHORD_STEP_S, CHORD_WAIT_S, KNOCK_R, STONES, SHOW_R, knock, mossAtStart, newVisit, stoneSpot, step, stoneInReach, type StonesVisit } from './stones';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the singing stones: where', () => {
  it('stand inside the glade\'s ring, a stone clear of its rocks', () => {
    for (const s of STONES) {
      expect(dist(s, GLADE)).toBeLessThan(GLADE.r);
      // against the ring, not in it: a stone stands off its rocks
      for (const k of gladeRocks()) expect(dist(s, k) - k.r - s.r).toBeGreaterThan(0.3);
    }
  });

  it('keep off the way in and the middle where walking in finds the glade', () => {
    const entry = { x: GLADE.x + Math.sin(GLADE_FACE) * GLADE_RING_R, z: GLADE.z + Math.cos(GLADE_FACE) * GLADE_RING_R };
    for (const s of STONES) {
      expect(dist(s, GLADE) - s.r).toBeGreaterThan(1.5);
      // the straight way from the entrance to the middle passes them by
      const t = Math.max(0, Math.min(1, ((s.x - entry.x) * (GLADE.x - entry.x) + (s.z - entry.z) * (GLADE.z - entry.z)) / dist(entry, GLADE) ** 2));
      expect(dist(s, { x: entry.x + (GLADE.x - entry.x) * t, z: entry.z + (GLADE.z - entry.z) * t })).toBeGreaterThan(2);
    }
  });

  it('keep away from the drawing\'s things and the niche of the right pillar with its buttons (Д2)', () => {
    // the niche (./niche.ts nichePlaces, PLAY-56): its pillar and door, where she stands for it (its button NICHE_R), the
    // first half of the key before the crack (its button TAKE_R)
    const P = nichePlaces();
    const niche = { pillar: { at: P.pillar, r: 0 }, door: { at: P.door, r: 0 }, stand: { at: P.stand, r: NICHE_R }, half1: { at: P.half1, r: TAKE_R } };
    for (const s of STONES) {
      for (const [name, p] of [['the tree', GLADE_TREE], ['the mushroom', ANSWER_MUSHROOM], ['the crack', CRACK]] as const) expect(dist(s, p), name).toBeGreaterThan(2);
      for (const [name, n] of Object.entries(niche)) expect(dist(s, n.at) - KNOCK_R - n.r, name).toBeGreaterThan(2);
    }
  });

  it('the button of a frame knocks on the stone it shows by, also in the first frame by the next stone', () => {
    // where she stands for each: before it, on the side of the glade's middle (as the walkthrough stands her)
    const stand = (s: { x: number; z: number; r: number }) => { const d = dist(GLADE, s), k = (s.r + 0.6) / d; return { x: s.x + (GLADE.x - s.x) * k, z: s.z + (GLADE.z - s.z) * k }; };
    const hero = { x: 0, z: 0 }, knocked: number[] = [];
    const spot = stoneSpot(hero, 0, (i) => knocked.push(i));
    for (let from = -1; from < STONES.length; from++) {
      for (let to = 0; to < STONES.length; to++) {
        if (from >= 0) { Object.assign(hero, stand(STONES[from])); spotInReach([spot], hero.x, hero.z); }   // a frame by the stone she came from
        Object.assign(hero, stand(STONES[to]));   // put by the next one: its first frame, no update between
        expect(spotInReach([spot], hero.x, hero.z), `from ${from} to ${to}`).toBe(spot);
        spot.run();
        expect(knocked.at(-1), `from ${from} to ${to}`).toBe(to);
      }
    }
    Object.assign(hero, GLADE);
    expect(spotInReach([spot], hero.x, hero.z)).toBeNull();
  });

  it('their buttons never meet the buttons of the wand of the fireflies (PLAY-57: a sign at the crack, one at the niche)', () => {
    const W = fireflyPlaces();
    for (const s of STONES) for (const sign of SIGNS) expect(dist(s, W.stands[sign]) - KNOCK_R - SHINE_R, sign).toBeGreaterThan(0.5);
  });

  it('one button at a time: the nearest stone in reach', () => {
    STONES.forEach((s, i) => expect(stoneInReach(s.x + 0.1, s.z)).toBe(i));
    const mid = { x: (STONES[0].x + STONES[1].x) / 2, z: (STONES[0].z + STONES[1].z) / 2 };
    expect([0, 1]).toContain(stoneInReach(mid.x, mid.z));
    expect(stoneInReach(GLADE.x, GLADE.z)).toBe(-1);
    expect(SHOW_R).toBeGreaterThan(GLADE_RING_R + 2);
  });
});

describe('the singing stones: a visit, in game time', () => {
  const run = (v: StonesVisit, s: number) => {
    const sang: number[] = [];
    for (let t = 0; t < s; t += 0.05) { const r = step(v, 0.05); v = r.v; sang.push(...r.sing); }
    return { v, sang };
  };

  it('any order; the third stone brings the song of all three, low to high, once', () => {
    let v = knock(knock(newVisit(), 2), 0);
    expect(v.chord).toBeNull();
    v = knock(v, 0);
    expect(v.chord).toBeNull();
    v = knock(v, 1);
    expect(v.chord).toBe(0);
    let r = run(v, CHORD_WAIT_S - 0.1);
    expect(r.sang).toEqual([]);
    r = run(r.v, 0.1 + 2 * CHORD_STEP_S + 0.1);
    expect(r.sang).toEqual([0, 1, 2]);
    expect(r.v.done).toBe(true);
    // knocking again sings the stone, never the song again in the visit
    v = knock(knock(knock(r.v, 0), 1), 2);
    expect(v.chord).toBeNull();
    expect(run(v, 3).sang).toEqual([]);
  });

  it('a later visit: the moss lit at once by the mark of an earlier song, dark with none or another value', () => {
    expect(mossAtStart('sung')).toBe(1);
    for (const v of [null, undefined, '', 'half']) expect(mossAtStart(v)).toBe(0);
  });

  it('nothing goes by itself: no knock, no song', () => {
    expect(run(newVisit(), 10)).toEqual({ v: newVisit(), sang: [] });
  });
});
