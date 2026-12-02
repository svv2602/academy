/**
 * The signpost (LEARN-40, ./signpost.ts): the boards of a post by the level of `read`, coming to the right place and
 * standing at a wrong one, the guard of a world's places of reading, and the show with the three rungs of its hint.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { mulberry32 } from '../../core/util';
import type { SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import { EN_GO_DWELL, EN_GO_FAR, EN_GO_NEAR } from './en-go';
import {
  READ_KINDS, SIGN_BY_LEVEL, SIGN_LINES, alike, boardText, inSignRing, pickSignTarget, readPlacesProblems, signBoards, signLevel,
  signPlaceAt, signWalker, signpost, signpostProblems, type ReadPlace, type SignpostOptions,
} from './signpost';

const place = (id: string, x: number, z: number, uk: string, ru: string, kind: ReadPlace['kind'] = 'pond', r?: number): ReadPlace => ({
  id, x, z, kind, near: { uk: `біля ${uk}`, ru: `у ${ru}` }, to: { uk: `до ${uk}`, ru: `к ${ru}` }, ...(r ? { r } : {}),
});
const FROM = { x: 0, z: 0 };
/** Four places in the ring of FROM (two alike: "ставка" / "струмка"), one far off. */
const PLACES: readonly ReadPlace[] = [
  place('pond', 0, -20, 'ставка', 'пруду'),
  place('stream', 18, 0, 'струмка', 'ручью', 'stream'),
  place('house', -17, 3, 'будиночка', 'домику', 'house', 4),
  place('flowers', 2, 19, 'квітів', 'цветам', 'flowers'),
  place('well', 60, 60, 'криниці', 'колодцу', 'well'),
];
const byId = (id: string) => PLACES.find((p) => p.id === id)!;
const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the boards of a post (by the level of read)', () => {
  it('three to five: two boards with their pictures, then three words only, then three alike', () => {
    expect([1, 3, 4, 5, 9].map(signLevel)).toEqual([3, 3, 4, 5, 5]);
    expect(SIGN_BY_LEVEL).toEqual({ 3: { boards: 2, pictures: true, like: false }, 4: { boards: 3, pictures: false, like: false }, 5: { boards: 3, pictures: false, like: true } });
    for (const level of [3, 4, 5]) for (let seed = 1; seed <= 200; seed++) {
      const boards = signBoards(PLACES, byId('pond'), FROM, level, mulberry32(seed));
      expect(boards, `level ${level} seed ${seed}`).toHaveLength(SIGN_BY_LEVEL[signLevel(level)].boards);
      expect(boards).toContain(byId('pond'));
      expect(new Set(boards.map((p) => p.to.uk)).size).toBe(boards.length);
      expect(boards.every((p) => p.id !== 'well'), 'a place far off the ring loses to those in it').toBe(true);
    }
  });

  it('at level 5 the wrong board is alike the right one when the world has such a place', () => {
    expect(alike(byId('pond'), byId('stream'))).toBe(true);
    expect(alike(byId('pond'), byId('house'))).toBe(false);
    expect(alike(place('a', 0, 0, 'великого дуба', ''), place('b', 0, 0, 'старого дуба', ''))).toBe(true);
    for (let seed = 1; seed <= 100; seed++) expect(signBoards(PLACES, byId('pond'), FROM, 5, mulberry32(seed)).map((p) => p.id)).toContain('stream');
    // level 4 does not seek it: over many seeds the alike one is sometimes left out
    expect(Array.from({ length: 100 }, (_, s) => signBoards(PLACES, byId('pond'), FROM, 4, mulberry32(s + 1)).some((p) => p.id === 'stream')).every(Boolean)).toBe(false);
  });

  it('the order on the post is the game\'s randomness: the right board is not always first; one seed - one post', () => {
    const firsts = new Set(Array.from({ length: 50 }, (_, s) => signBoards(PLACES, byId('pond'), FROM, 4, mulberry32(s + 1))[0].id));
    expect(firsts.size).toBeGreaterThan(1);
    expect(signBoards(PLACES, byId('pond'), FROM, 4, mulberry32(7))).toEqual(signBoards(PLACES, byId('pond'), FROM, 4, mulberry32(7)));
  });

  it('fewer places than boards: as many as there are, the target among them', () => {
    expect(signBoards([byId('pond')], byId('pond'), FROM, 5, mulberry32(1))).toEqual([byId('pond')]);
    const twin = { ...byId('stream'), id: 'stream2', x: 20, z: 20 };
    expect(signBoards([byId('pond'), byId('stream'), twin], byId('pond'), FROM, 4, mulberry32(1)).map((p) => p.id).sort()).toEqual(['pond', 'stream']);
  });

  it('a board says the way with a capital, in the language of the game', () => {
    expect(boardText(byId('pond'))).toBe('До ставка');
    expect(boardText(byId('pond'), 'ru')).toBe('К пруду');
  });

  it('the target of a post nobody named: one in its ring, one draw of the rng; none in the ring - none', () => {
    expect(inSignRing(PLACES, FROM).map((p) => p.id)).toEqual(['pond', 'stream', 'house', 'flowers']);
    let draws = 0;
    const rng = () => { draws++; return 0.99; };
    expect(pickSignTarget(PLACES, FROM, rng)?.id).toBe('flowers');
    expect(draws).toBe(1);
    expect(pickSignTarget(PLACES, { x: 200, z: 200 }, rng)).toBeNull();
    expect(draws).toBe(1);
  });
});

describe('her walk to the place of the board', () => {
  it('at the target at once; at another place of reading - wrong only after standing there', () => {
    const w = signWalker(PLACES, byId('pond'));
    expect(signPlaceAt(PLACES, byId('pond'), { x: 0, z: -18 })).toEqual({ right: true, wrong: null });
    expect(signPlaceAt(PLACES, byId('pond'), { x: 0, z: -16.9 })).toEqual({ right: false, wrong: null });   // 3.1 m: not yet
    expect(signPlaceAt(PLACES, byId('pond'), { x: -15, z: 3 }).wrong?.id).toBe('house');   // the house is come to from 4 m
    expect(w.step({ x: 18, z: 1 }, 0)).toEqual({ is: 'none' });
    expect(w.step({ x: 18, z: 1 }, EN_GO_DWELL - 0.1)).toEqual({ is: 'none' });
    expect(w.step({ x: 18, z: 1 }, EN_GO_DWELL)).toEqual({ is: 'wrong', place: byId('stream') });
    expect(w.step({ x: 18, z: 1 }, EN_GO_DWELL + 5)).toEqual({ is: 'none' });             // told once
    expect(w.step({ x: 9, z: 9 }, 10)).toEqual({ is: 'none' });                            // she left it
    expect(w.step({ x: 18, z: 1 }, 11)).toEqual({ is: 'none' });
    expect(w.step({ x: 18, z: 1 }, 11 + EN_GO_DWELL)).toEqual({ is: 'wrong', place: byId('stream') });
    expect(w.step({ x: 0, z: -19 }, 20)).toEqual({ is: 'come' });
  });

  it('passing a wrong place on the way is no mistake; a rest (a scene) forgets the standing', () => {
    const w = signWalker(PLACES, byId('pond'));
    for (let t = 0; t < 3; t += 0.1) expect(w.step({ x: 17 + t, z: 0 }, t).is).toBe('none');   // walking through it
    w.step({ x: 18, z: 0 }, 5);
    w.rest();
    expect(w.step({ x: 18, z: 0 }, 5 + EN_GO_DWELL - 0.05).is).toBe('none');
  });
});

describe('the places of reading of a world (readPlacesProblems, signpostProblems)', () => {
  it('a good list has no problems; a post at FROM has three names in its ring', () => {
    expect(readPlacesProblems(PLACES)).toEqual([]);
    expect(signpostProblems(PLACES, FROM)).toEqual([]);
    expect(READ_KINDS).toContain('pond');
  });

  it('names every defect (mutations of a good list)', () => {
    const bad = (mut: (p: ReadPlace[]) => void, busy: { x: number; z: number }[] = []) => {
      const list = PLACES.map((p) => ({ ...p, near: { ...p.near }, to: { ...p.to } }));
      mut(list);
      return readPlacesProblems(list, busy).join('\n');
    };
    expect(readPlacesProblems([])).toEqual(['no places of reading']);
    expect(bad((l) => { (l[1] as { id: string }).id = 'pond'; })).toMatch(/the id pond is given twice/);
    expect(bad((l) => { (l[1] as { id: string }).id = 'Pond 2'; })).toMatch(/its id is not a word/);
    expect(bad((l) => { (l[0] as { kind: string }).kind = 'castle'; })).toMatch(/no kind of READ_KINDS: castle/);
    expect(bad((l) => { (l[0].near as { uk: string }).uk = 'ставок'; })).toMatch(/near\.uk "ставок" does not begin/);
    expect(bad((l) => { (l[0].to as { ru: string }).ru = 'до пруда'; })).toMatch(/to\.ru "до пруда" does not begin/);
    expect(bad((l) => { (l[1].to as { uk: string }).uk = 'до ставка'; })).toMatch(/have one name/);
    expect(bad((l) => { (l[1] as { x: number }).x = 2; (l[1] as { z: number }).z = -18; })).toMatch(/at both at once/);
    expect(bad((l) => { (l[2] as { r: number }).r = 12; })).toMatch(/not within 0-8 m/);
    expect(bad(() => {}, [{ x: 1, z: -21 }])).toMatch(/the place pond .* nearer than 5 m to a resident/);
    expect(signpostProblems(PLACES, { x: 40, z: 40 }).join()).toMatch(/places of other names in 15-25 m, not 3/);
    expect(signpostProblems(PLACES.slice(0, 2), FROM)).toEqual(['a post at (0, 0) has 2 places of other names in 15-25 m, not 3']);
    expect(EN_GO_NEAR).toBe(15); expect(EN_GO_FAR).toBe(25);
  });
});

describe('a signpost played (the show)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  function play(o: Partial<SignpostOptions> = {}) {
    const said: string[] = [];
    const quick = () => Promise.resolve() as Spoken;
    const hooks = { wrong: () => { said.push('try again'); return quick(); }, hint: (k: SpokenKey) => { said.push(`cat ${k}`); return quick(); } };
    const show = signpost(createWorldScope(new THREE.Scene()), hooks, { places: PLACES, target: byId('pond'), from: FROM, level: 4, rng: mulberry32(3), ...o });
    let time = 0;
    const stand = async (at: { x: number; z: number }, s: number, canMove = true) => {
      for (let t = 0; t <= s + 1e-9; t += 0.1) show.update(at, time + t, canMove);
      time += s + 0.1;
      await vi.runAllTimersAsync();
    };
    return { show, said, stand, away: () => stand(FROM, 0.2) };
  }
  const AT_STREAM = { x: 18, z: 1 }, AT_POND = { x: 0, z: -19 };

  it('solved at the right place, with no mistake', async () => {
    const { show, stand } = play();
    expect(show.boards).toHaveLength(3);
    expect(show.pictures).toBe(false);
    await stand(AT_POND, 0);
    expect(await show.done).toEqual({ solved: true, wrong: 0 });
    expect(show.state().phase).toBe('solved');
  });

  it('three rungs: the boards light (nothing said), "read once more" with the goal lit, the sparkles to the right place', async () => {
    const { show, said, stand, away } = play();
    await stand(AT_STREAM, 2);
    expect(show.rung()).toBe(1);
    expect(show.goal()).toBeNull();
    expect(said).toEqual(['try again']);
    await away(); await stand(AT_STREAM, 2);
    expect(show.rung()).toBe(2);
    expect(said).toEqual(['try again', 'try again', `cat ${SIGN_LINES.note}`]);
    expect(show.goal()).toBeNull();
    await away(); await stand(AT_STREAM, 2);
    expect(show.rung()).toBe(3);
    expect(said.at(-1)).toBe(`cat ${SIGN_LINES.glow}`);
    expect(show.goal()).toBe(byId('pond'));
    await stand(AT_POND, 0);
    expect(await show.done).toEqual({ solved: true, wrong: 3 });
    expect(show.goal()).toBeNull();
    expect(show.rung()).toBe(0);
  });

  it('nothing is counted while she does not walk by herself; closed - unsolved, nothing lost', async () => {
    const { show, stand } = play();
    await stand(AT_STREAM, 3, false);
    expect(show.state().wrongs).toBe(0);
    await stand(AT_POND, 0, false);
    expect(show.state().phase).toBe('input');
    show.close();
    expect(await show.done).toEqual({ solved: false, wrong: 0 });
  });

  it('level 3: two boards with pictures; the debug door\'s wrong move needs a wrong board', async () => {
    const { show } = play({ level: 3 });
    expect(show.boards).toHaveLength(2);
    expect(show.pictures).toBe(true);
    expect(show.wrong()).toBe(true);
    const alone = play({ places: [byId('pond')] }).show;
    expect(alone.wrong()).toBe(false);
    expect(d(byId('pond'), FROM)).toBe(20);
  });
});
