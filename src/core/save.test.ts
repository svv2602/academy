import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PETS } from '../game/pets';
import { LATE_SKILLS, SKILLS as ALL_SKILLS, TOP_100, levelFor, recordTask, startLevel } from '../game/skills';
/** The skills a save counts from its start: every one but the late ones, no field until their first task (attention). */
const SKILLS = ALL_SKILLS.filter((k) => !LATE_SKILLS.includes(k));
import type { SkillId } from '../game/skills';
import { ERA, HARD_MAX, OLD_GAME, SAVE_VERSION, WING_COLOR, clearSave, defaultSave, defaultWorld, loadSave, startNewEra, storeSave, worldState } from './save';
import type { Save, WorldState } from './save';

// The key is part of the contract: renaming it silently drops the save already on the child's device.
const KEY = 'amw-save';

/** In-memory stand-in for localStorage: save.ts talks to the global directly and node has none. */
function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
  };
}

/** Storage that refuses every call, like a browser in private mode. */
function brokenStorage() {
  const fail = () => { throw new Error('storage unavailable'); };
  return { getItem: fail, setItem: fail, removeItem: fail };
}

/** Feeds a series of finished tasks (number of wrong answers in each) through the real recordTask. */
function play(s: Save, skill: SkillId, ...wrongs: number[]) {
  for (const wrong of wrongs) recordTask(s, skill, wrong);
}

/** The fields version 5 adds to a save of version 4 (Season 2, step 2), as a new player has them. Written out by hand. */
function v5Added(): Record<string, any> {
  return { recent: [], pip: { met: false, pieces: [], cap: 'purple' }, notes: [], words: [], shares: { math: 1, logic: 1, en: 1, read: 1 }, english: true };
}
/** The skills version 5 adds to a fresh save, at their start levels (English words and phrases 2, reading 3). */
const V5_SKILLS = {
  en_words: { level: 2, streak: 0, tasks: 0, first: 0, errors: 0 }, en_phrases: { level: 2, streak: 0, tasks: 0, first: 0, errors: 0 },
  read: { level: 3, streak: 0, tasks: 0, first: 0, errors: 0 },
};
const V5_FIXED = { en_words: 0, en_phrases: 0, read: 0 };
/** A save of this version (5) as version 4 wrote it: without the skills and the fields version 5 added. */
function asV4(now: Record<string, any>): Record<string, any> {
  const out = JSON.parse(JSON.stringify(now));
  for (const k of Object.keys(v5Added())) delete out[k];
  for (const k of Object.keys(V5_SKILLS)) { delete out.skills[k]; delete out.fixed[k]; }
  return { ...out, v: 4 };
}
/** What a version 4 save is in version 5: all of it as it was, the version 5 and the skills and fields of version 5 added. */
function v4AsNow(v4: Record<string, any>): Record<string, any> {
  return { ...v4, ...v5Added(), v: 5, skills: { ...v4.skills, ...V5_SKILLS }, fixed: { ...v4.fixed, ...V5_FIXED } };
}

/**
 * A version 2 save as the published game wrote it (save.ts before ARCH-07): the world's progress on top, next to the
 * shared part. Written out by hand, not made from defaultSave(), which is version 3 now. A whole world played: every
 * quest, the crystal, the chest, three stars taken, the spot she left at.
 */
function v2Save(): Record<string, any> {
  return {
    v: 2, played: true, name: 'Зоряна', dress: '#00ff00', hair: '#112233', hairStyle: 'buns', wings: false,
    stars: 46, starsTaken: [1, 3, 4], chestOpen: true, pos: [4, -7],
    quests: { q1: 3, q2: 3, q3: 3, q4: 3, q5: 3 }, final: true,
    skills: {
      count: { level: 2, streak: 1, tasks: 9, first: 7, errors: 3 }, add: { level: 3, streak: 0, tasks: 6, first: 6, errors: 0 },
      sub: { level: 1, streak: -1, tasks: 4, first: 2, errors: 4 }, compare: { level: 2, streak: 0, tasks: 3, first: 3, errors: 0 },
      logic: { level: 1, streak: 0, tasks: 5, first: 3, errors: 2 },
    },
    difficulty: 2, vol: { music: 0.2, sfx: 0.7, voice: 0.4 }, tier: 1, launches: 23, pinTier: null,
  };
}

/**
 * What v2Save() is in version 5 (through 3 and 4): the same values, the world's progress under worlds.fairy, the open chest its flag;
 * the counters of "logic" in each of the four skills it is split into, the difficulty 2 fixed for every skill (the
 * composition of a number, which starts at 3, at 3). Written out by hand.
 */
function v2AsNow(): Save {
  const { quests, final, starsTaken, chestOpen, pos, difficulty, skills: { logic, ...skills }, ...common } = v2Save();
  expect([chestOpen, difficulty]).toEqual([true, 2]);
  expect(logic).toEqual({ level: 1, streak: 0, tasks: 5, first: 3, errors: 2 });
  return {
    ...defaultSave(), ...common, v: 5,
    skills: { ...skills, ...V5_SKILLS,
      series: { level: 1, streak: 0, tasks: 5, first: 3, errors: 2 }, pattern: { level: 1, streak: 0, tasks: 5, first: 3, errors: 2 },
      memory: { level: 1, streak: 0, tasks: 5, first: 3, errors: 2 }, classify: { level: 1, streak: 0, tasks: 5, first: 3, errors: 2 },
      compose: { level: 3, streak: 0, tasks: 0, first: 0, errors: 0 } },
    fixed: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 2, classify: 2, compose: 3, ...V5_FIXED },
    worlds: { fairy: { quests, final, starsTaken, flags: { chest: true }, pos } },
  } as Save;
}

/**
 * A version 1 save as the vertical slice wrote it (e25fd2c, src/core/save.ts): the stage of its one quest, the stars,
 * the world stars taken, the chest, the spot, the look; no skills, no volume, no difficulty. Written out by hand.
 */
function v1Save(): Record<string, any> {
  return {
    v: 1, stage: 4, stars: 12, starsTaken: [0, 5], chestOpen: true, pos: [-3, 8],
    dress: '#00ff00', hair: '#112233', hairStyle: 'buns', wings: false, played: true, name: 'Зоряна',
  };
}

/** What v1Save() is in version 5: all of it but the stage of its quest (the story starts again). */
function v1AsNow(): Save {
  const { stage, starsTaken, chestOpen, pos, ...common } = v1Save();
  expect([stage, chestOpen]).toEqual([4, true]);
  return { ...defaultSave(), ...common, v: 5, worlds: { fairy: { ...defaultWorld(), starsTaken, flags: { chest: true }, pos } } } as Save;
}

let storage: ReturnType<typeof memoryStorage>;

beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
  loadSave();   // a fresh page: a clearSave of an earlier test no longer holds the writes back
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('defaultSave', () => {
  it('starts every skill at its start level with empty counters, nothing fixed, no minutes played (version 5)', () => {
    const s = defaultSave();
    expect(s.v).toBe(5);
    expect(SAVE_VERSION).toBe(5);
    expect(s).not.toHaveProperty('difficulty');
    expect(Object.keys(s.skills).sort()).toEqual(['add', 'classify', 'compare', 'compose', 'count', 'en_phrases', 'en_words', 'memory', 'pattern', 'read', 'series', 'sub']);
    const start: Record<string, number> = { compose: 3, en_words: 2, en_phrases: 2, read: 3 };
    for (const [k, stat] of Object.entries(s.skills)) {
      expect(stat, k).toEqual({ level: start[k] ?? 1, streak: 0, tasks: 0, first: 0, errors: 0 });
    }
    expect(s.fixed).toEqual({ count: 0, add: 0, sub: 0, compare: 0, series: 0, pattern: 0, memory: 0, classify: 0, compose: 0, ...V5_FIXED });
    expect(s.playMinutes).toEqual({});
  });

  it('a new player (version 5): no subject yet, Pip not met, no note or word, every share as it is, English on', () => {
    const s = defaultSave();
    expect({ recent: s.recent, pip: s.pip, notes: s.notes, words: s.words, shares: s.shares, english: s.english }).toEqual(v5Added());
    // a new player: nothing stored, the same
    expect(loadSave()).toEqual(defaultSave());
  });

  it('has no world progress yet, no purchases and no achievements (version 3)', () => {
    const s = defaultSave();
    expect(s.worlds).toEqual({});
    expect(s.owned).toEqual([]);
    expect(s.achievements).toEqual({});
    for (const field of ['quests', 'final', 'starsTaken', 'chestOpen', 'flags', 'pos']) expect(s).not.toHaveProperty(field);
  });

  it('counts every skill of src/game/skills.ts, and no other, each from the start level of its own', () => {
    expect(Object.keys(defaultSave().skills)).toEqual([...SKILLS]);
    expect(Object.keys(defaultSave().fixed)).toEqual([...SKILLS]);
    for (const k of SKILLS) expect(defaultSave().skills[k].level, k).toBe(startLevel(k));
  });

  it('returns independent objects, so one save never leaks into another', () => {
    const a = defaultSave();
    const b = defaultSave();
    play(a, 'add', 0, 0);
    worldState(a, 'fairy').starsTaken.push(7);
    a.owned.push('hat');
    expect(b).toEqual(defaultSave());
    worldState(a, 'fairy').flags.chest = true;
    expect(defaultWorld()).toEqual({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null });
  });
});

// recordTask and levelFor: src/game/skills.test.ts (the table of LEARN-15).

describe('startNewEra: the old game is set aside, the game begins anew (2026-12-12)', () => {
  const OLD = ['amw-save-prev', 'amw-save-v1', 'amw-save-v2', 'amw-save-v3', 'amw-save-v4', 'amw-save-damaged', 'amw-save-before-code'];
  const keys = () => [...storage.data.keys()].sort();

  it('sets aside a save of any version 1-5 without `era` and removes it with every backup: loadSave gives a new game', () => {
    for (const v of [1, 2, 3, 4, 5]) {
      storage.data.clear();
      const text = JSON.stringify({ v, played: true, stars: 40, name: 'Зоряна' });
      storage.setItem(KEY, text);
      for (const k of OLD) storage.setItem(k, JSON.stringify({ v: 4, stars: 30 }));
      expect(startNewEra(), `v${v}`).toBe(true);
      expect(keys(), `v${v}`).toEqual([OLD_GAME]);
      expect(storage.getItem(OLD_GAME)).toBe(text);
      const s = loadSave();
      expect(s).toEqual(defaultSave());
      expect([s.era, s.stars, s.played]).toEqual([ERA, 0, false]);
    }
  });

  it('changes nothing for a save of this era, nor for no save at all', () => {
    expect(startNewEra()).toBe(false);
    expect(keys()).toEqual([]);
    const now = { ...defaultSave(), played: true, stars: 12 };
    storeSave(now);
    storage.setItem('amw-save-prev', JSON.stringify(now));
    expect(startNewEra()).toBe(false);
    expect(keys()).toEqual([KEY, 'amw-save-prev']);
    expect(loadSave().stars).toBe(12);
  });

  it('reads a save that held the flight on wings and the rainbow drops (taken in flight, gone 2026-12-15): wings worn, words told, drops found', () => {
    const was = { ...defaultSave(), played: true, stars: 77 } as Save;
    was.gear = { ...was.gear, wings: 'wings_butterfly' } as Save['gear'];
    was.owned = [...(was.owned ?? []), 'wings_butterfly'] as Save['owned'];
    was.pip = { ...(was.pip ?? {}), told: ['fly_hint', 'drop_first', 'fly_higher'] } as Save['pip'];
    was.worlds = { ...was.worlds, fairy: { ...defaultWorld(), found: [0, 1, 30, 31, 32] } };
    storeSave(was);
    const back = loadSave();
    expect(back.stars).toBe(77);
    expect(back.gear.wings).toBe('wings_butterfly');
    expect(back.pip?.told).toEqual(['fly_hint', 'drop_first', 'fly_higher']);
    expect(back.worlds.fairy.found).toEqual([0, 1, 30, 31, 32]);
    expect(worldState(back, 'fairy').found).toEqual([0, 1, 30, 31, 32]);
  });

  it('never writes over the old game set aside once, and a second launch changes nothing', () => {
    storage.setItem(OLD_GAME, 'the first old game');
    storage.setItem(KEY, JSON.stringify({ v: 5, stars: 40 }));
    expect(startNewEra()).toBe(true);
    expect(storage.getItem(OLD_GAME)).toBe('the first old game');
    storeSave(loadSave());
    expect(startNewEra()).toBe(false);
    expect(keys()).toEqual([KEY, OLD_GAME]);
  });

  it('treats a damaged save without `era` as the old game: no restore from its backups', () => {
    storage.setItem(KEY, '{"v": 5, "stars": ');
    storage.setItem('amw-save-prev', JSON.stringify({ v: 5, stars: 40 }));
    expect(startNewEra()).toBe(true);
    expect(loadSave().stars).toBe(0);
    expect(storage.data.has('amw-save-damaged')).toBe(false);
  });

  it('removes backups of the old game left without a save, and keeps those of this era', () => {
    storage.setItem('amw-save-v4', JSON.stringify({ v: 4, stars: 30 }));
    storage.setItem('amw-save-before-code', JSON.stringify({ ...defaultSave(), stars: 7 }));
    expect(startNewEra()).toBe(false);
    expect(keys()).toEqual(['amw-save-before-code']);
  });

  it('"start again" removes the old game too', () => {
    storage.setItem(KEY, JSON.stringify({ v: 5, stars: 40 }));
    startNewEra();
    clearSave();
    expect(keys()).toEqual([]);
  });

  it('a new save carries the era; storage that throws is no reason to fail', () => {
    expect(defaultSave().era).toBe(ERA);
    expect(ERA).toBe(2);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); } });
    expect(startNewEra()).toBe(false);
  });
});

describe('loadSave', () => {
  it('returns the default save when nothing is stored', () => {
    expect(loadSave()).toEqual(defaultSave());
  });

  it('attention (LEARN-18) is an optional field: a save without it opens as it was, one with it keeps its counters through a store and a load', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    const old = loadSave();
    expect(old.skills).not.toHaveProperty('attention');
    expect(old).toEqual(before);
    recordTask(old, 'attention', 0);
    storeSave(old);
    const again = loadSave();
    expect(again.skills.attention).toEqual({ level: 2, streak: 0, tasks: 1, first: 1, errors: 0 });   // the fast climb: one clean solve, one level
    expect(again.v).toBe(SAVE_VERSION);
  });

  it('the end of a skill\'s fast climb (LEARN-15, 2026-11-27) is an optional field of its counters: absent in an old save, kept through a store and a load', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    const old = loadSave();
    for (const k of Object.values(old.skills)) expect(k).not.toHaveProperty('settled');
    recordTask(old, 'add', 0);                     // still climbing: one clean solve is one level
    expect(old.skills.add).toEqual({ level: 2, streak: 0, tasks: 1, first: 1, errors: 0 });
    recordTask(old, 'add', 2);                     // two wrong answers: the climb is over
    storeSave(old);
    const again = loadSave();
    expect(again.skills.add).toEqual({ level: 2, streak: -1, tasks: 2, first: 1, errors: 2, settled: true });
    recordTask(again, 'add', 0);
    expect(again.skills.add.level).toBe(2);        // one clean solve is no longer a level
    expect(again.skills.sub).not.toHaveProperty('settled');
    expect(again.v).toBe(SAVE_VERSION);
  });

  it('the time of an answer in the level rule (LEARN-15, 2026-12-01) is optional fields only: an old save reads as it did, the marks and the counters are kept through a store and a load, a broken mark dropped', () => {
    // a save written before the amendment: answers without a mark, counters without the new fields
    const before = defaultSave();
    recordTask(before, 'add', 0, false, { type: 'add', ms: 4000 });
    const text = JSON.stringify(before);
    expect(text).not.toMatch(/"p":|"slow":|"held":|"need":/);
    storage.setItem(KEY, text);
    const old = loadSave();
    expect(old.answers).toEqual(before.answers);
    expect(old.skills).toEqual(before.skills);
    expect(old.v).toBe(SAVE_VERSION);
    // three long answers at level 3: marks on the answers, the level kept in the counters
    old.skills.add.level = 3;
    recordTask(old, 'add', 0, false, { type: 'add', ms: 31_000 }); recordTask(old, 'add', 0, false, { type: 'add', ms: 31_000 });
    storeSave(old);
    const mid = loadSave();
    expect(mid.skills.add.slow).toBe(2);
    recordTask(mid, 'add', 0, false, { type: 'add', ms: 31_000 });
    recordTask(mid, 'add', 0, false, { type: 'add', ms: 3000, away: true });
    storeSave(mid);
    const again = loadSave();
    expect(again.skills.add).toMatchObject({ level: 2, held: 3, need: 4 });
    expect(again.skills.add).not.toHaveProperty('slow');
    expect(again.answers!.add.map((a) => a.p)).toEqual([undefined, 1, 1, 1, 2]);
    expect(again.answers!.add[0]).not.toHaveProperty('p');
    expect(again.v).toBe(SAVE_VERSION);
    // a mark that is none of the two is dropped, the answer stays
    const raw = JSON.parse(storage.getItem(KEY)!) as Save;
    (raw.answers!.add[1] as { p?: unknown }).p = 3; (raw.answers!.add[2] as { p?: unknown }).p = 'slow';
    storage.setItem(KEY, JSON.stringify(raw));
    expect(loadSave().answers!.add.map((a) => a.p)).toEqual([undefined, undefined, undefined, 1, 2]);
  });

  it('the free hints «Підкажи» are counted among the helpers of the day: kept through a store and a load, an old save has none', () => {
    const before = defaultSave();
    before.helps = { '2026-12-01': { owl: 1 } };
    storage.setItem(KEY, JSON.stringify(before));
    const old = loadSave();
    expect(old.helps).toEqual({ '2026-12-01': { owl: 1 } });
    old.helps!['2026-12-01'].hint = 3;
    storeSave(old);
    expect(loadSave().helps).toEqual({ '2026-12-01': { owl: 1, hint: 3 } });
    expect(loadSave().v).toBe(SAVE_VERSION);
  });

  it('the stash (PLAY-26) is an optional field: absent in an old save, kept through a store and a load, a broken count dropped', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('stash');
    storage.setItem(KEY, JSON.stringify({ ...before, stash: { acorn: 3, feather: -1, mushroom: 'x', butterfly: 1.5 }, treats: { fawn: 6, owl: 0 } }));
    const loaded = loadSave();
    expect(loaded.stash).toEqual({ acorn: 3 });
    expect(loaded.treats).toEqual({ fawn: 6 });   // the pet's treats (PLAY-27) the same way
    storeSave(loaded);
    expect(loadSave().stash).toEqual({ acorn: 3 });
  });

  it('the gifts of tasks (PLAY-65) are optional fields: absent in an old save; read, stored and read again; a broken count dropped, an unknown kind kept', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    const old = loadSave();
    for (const k of ['parts', 'seeds', 'giftsDue']) expect(old).not.toHaveProperty(k);
    storage.setItem(KEY, JSON.stringify({ ...before, parts: { wall_lilac: 2, fence_rose: 0, path_sky: 'x', later_kind: 1 }, seeds: { carrot: 1, pumpkin: -2, sunflower: 1.5 }, giftsDue: 2, someLater: { a: 1 } }));
    const loaded = loadSave();
    expect(loaded.parts).toEqual({ wall_lilac: 2, later_kind: 1 });
    expect(loaded.seeds).toEqual({ carrot: 1 });
    expect(loaded.giftsDue).toBe(2);
    storeSave(loaded);
    const again = loadSave() as Save & { someLater?: unknown };
    expect([again.parts, again.seeds, again.giftsDue, again.someLater]).toEqual([{ wall_lilac: 2, later_kind: 1 }, { carrot: 1 }, 2, { a: 1 }]);
    for (const bad of [0, -1, 1.5, 'x', null]) {
      storage.setItem(KEY, JSON.stringify({ ...before, giftsDue: bad, parts: 'broken', seeds: [1, 2] }));
      const b = loadSave();
      expect(b, String(bad)).not.toHaveProperty('giftsDue');
      expect([b.parts, b.seeds]).toEqual([{}, {}]);
    }
  });

  it('the recipes brewed (the page «Рецепти» of the book) are an optional field: absent in an old save, a damaged list mended', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('brewed');
    storage.setItem(KEY, JSON.stringify({ ...before, brewed: ['jump', 3, '', 'jump', 'rainbow'] }));
    const loaded = loadSave();
    expect(loaded.brewed).toEqual(['jump', 'rainbow']);
    storeSave(loaded);
    expect(loadSave().brewed).toEqual(['jump', 'rainbow']);
    storage.setItem(KEY, JSON.stringify({ ...before, brewed: 'jump' }));
    expect(loadSave().brewed).toEqual([]);
  });

  it('the count of examples since the last one of the cat to check is an optional field: absent in an old save, a damaged one dropped', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('catCheck');
    storage.setItem(KEY, JSON.stringify({ ...before, catCheck: 3 }));
    expect(loadSave().catCheck).toBe(3);
    for (const bad of [-1, 1.5, '3', null, {}]) {
      storage.setItem(KEY, JSON.stringify({ ...before, catCheck: bad }));
      expect(loadSave(), String(bad)).not.toHaveProperty('catCheck');
    }
  });

  it('the log of the funny word problems (LEARN-41) is an optional field: absent in an old save, a damaged entry mended or dropped, a field of a later version kept', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('riddleLog');
    const later = { id: 'cat_sleep', d: '2026-12-06', w: 1, ms: 9000, h: 2 };              // `h`: a field of a later version
    storage.setItem(KEY, JSON.stringify({ ...before, riddleLog: [
      { id: 'king_hats', d: '2026-12-05', w: 0, ms: 4100 }, later, { id: 'owlets_eyes', d: '2026-12-06', w: 3, x: 1 },
      { id: 'Bad Id', d: '2026-12-06', w: 0 }, { id: 'king_hats', d: 'today', w: 0 }, 'king_hats',
      { id: 'king_hats', d: '2026-12-06', w: -1, ms: 'long', x: true },
    ], seen: 'a field of a later version' }));
    const loaded = loadSave();
    expect(loaded.riddleLog).toEqual([
      { id: 'king_hats', d: '2026-12-05', w: 0, ms: 4100 }, later, { id: 'owlets_eyes', d: '2026-12-06', w: 3, x: 1 },
      { id: 'king_hats', d: '2026-12-06', w: 0 },
    ]);
    storeSave(loaded);
    const again = loadSave();
    expect(again.riddleLog).toEqual(loaded.riddleLog);
    expect((again as unknown as Record<string, unknown>).seen).toBe('a field of a later version');
    storage.setItem(KEY, JSON.stringify({ ...before, riddleLog: Array.from({ length: 25 }, (_, i) => ({ id: 'king_hats', d: '2026-12-06', w: i })) }));
    expect(loadSave().riddleLog!.map((e) => e.w)).toEqual(Array.from({ length: 20 }, (_, i) => i + 5));
    storage.setItem(KEY, JSON.stringify({ ...before, riddleLog: 'king_hats' }));
    expect(loadSave().riddleLog).toEqual([]);
  });

  it('the stories solved (PLAY-63) are an optional field: absent in an old save, kept with their order through a load and a store, a damaged entry dropped', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('riddlesSolved');
    storage.setItem(KEY, JSON.stringify({ ...before, riddlesSolved: { owlets_eyes: 2, king_hats: 1, 'Bad Id': 3, cat_sleep: 0, rusalka_combs: 1.5, gone_story: 4 } }));
    const loaded = loadSave();
    expect(loaded.riddlesSolved).toEqual({ owlets_eyes: 2, king_hats: 1, gone_story: 4 });
    expect(Object.keys(loaded.riddlesSolved!)).toEqual(['owlets_eyes', 'king_hats', 'gone_story']);
    storeSave(loaded);
    expect(Object.keys(loadSave().riddlesSolved!)).toEqual(['owlets_eyes', 'king_hats', 'gone_story']);
    storage.setItem(KEY, JSON.stringify({ ...before, riddlesSolved: ['king_hats'] }));
    expect(loadSave().riddlesSolved).toEqual({});
  });

  it('the problem of the day (PLAY-63) is an optional field: absent in an old save, kept through a load and a store, a damaged one dropped', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('riddleDay');
    for (const m of [{ day: '2026-12-07', id: 'king_hats' }, { day: '2026-12-07', id: 'king_hats', end: 'solved' }, { day: '2026-12-07', id: 'king_hats', end: 'later' }]) {
      storage.setItem(KEY, JSON.stringify({ ...before, riddleDay: m }));
      const loaded = loadSave();
      expect(loaded.riddleDay).toEqual(m);
      storeSave(loaded);
      expect(loadSave().riddleDay).toEqual(m);
    }
    for (const bad of ['king_hats', { day: 'today', id: 'king_hats' }, { day: '2026-12-07', id: 'Bad Id' }, { day: '2026-12-07', id: 'king_hats', end: 'never' }]) {
      storage.setItem(KEY, JSON.stringify({ ...before, riddleDay: bad }));
      expect(loadSave(), JSON.stringify(bad)).not.toHaveProperty('riddleDay');
    }
  });

  it('the catch-up with the cat keeps its marks through a load; what is damaged is dropped', () => {
    const before = defaultSave(), m = { asked: '2026-12-16', paid: '2026-12-16', played: true };
    storage.setItem(KEY, JSON.stringify({ ...before, catRace: m }));
    expect(loadSave().catRace).toEqual(m);
    for (const bad of ['x', { asked: 'soon', paid: 3, played: 'yes' }]) {
      storage.setItem(KEY, JSON.stringify({ ...before, catRace: bad }));
      expect(loadSave(), JSON.stringify(bad)).not.toHaveProperty('catRace');
    }
  });

  it('the jelly trampoline keeps its marks through a load; what is damaged is dropped', () => {
    const before = defaultSave(), m = { asked: '2026-12-17', paid: '2026-12-17', played: true };
    storage.setItem(KEY, JSON.stringify({ ...before, jelly: m }));
    expect(loadSave().jelly).toEqual(m);
    for (const bad of ['x', { asked: 'soon', paid: 3, played: 'yes' }]) {
      storage.setItem(KEY, JSON.stringify({ ...before, jelly: bad }));
      expect(loadSave(), JSON.stringify(bad)).not.toHaveProperty('jelly');
    }
  });

  it('the chase with the sea dolphin keeps its marks through a load; what is damaged is dropped', () => {
    const before = defaultSave(), m = { asked: '2026-12-18', paid: '2026-12-18', played: true };
    storage.setItem(KEY, JSON.stringify({ ...before, dolphin: m }));
    expect(loadSave().dolphin).toEqual(m);
    for (const bad of ['x', { asked: 'soon', paid: 3, played: 'yes' }]) {
      storage.setItem(KEY, JSON.stringify({ ...before, dolphin: bad }));
      expect(loadSave(), JSON.stringify(bad)).not.toHaveProperty('dolphin');
    }
  });

  it('the leap of the sky keeps its marks and the farthest leap through a load; what is damaged is dropped or mended', () => {
    const before = defaultSave(), m = { asked: '2026-12-17', paid: '2026-12-17', played: true, best: 14 };
    storage.setItem(KEY, JSON.stringify({ ...before, leap: m }));
    expect(loadSave().leap).toEqual(m);
    for (const bad of ['x', { asked: 'soon', paid: 3, played: 'yes', best: -2 }, { best: 1.5 }, { best: 100 }, { best: '9' }]) {
      storage.setItem(KEY, JSON.stringify({ ...before, leap: bad }));
      expect(loadSave(), JSON.stringify(bad)).not.toHaveProperty('leap');
    }
    storage.setItem(KEY, JSON.stringify({ ...before, leap: { played: true, best: 0 } }));
    expect(loadSave().leap).toEqual({ played: true });
  });

  it('the schools of the worlds (src/game/school.ts) are an optional field: absent in an old save, kept through a load and a store, a damaged mark mended', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('school');
    const m = { sea: { days: ['2026-12-10', '2026-12-11'], lessons: 5, cards: ['dolphin', 'seahorse'] } };
    storage.setItem(KEY, JSON.stringify({ ...before, school: m }));
    const loaded = loadSave();
    expect(loaded.school).toEqual(m);
    storeSave(loaded);
    expect(loadSave().school).toEqual(m);
    // a damaged day or card dropped, each kept once and the days in order; a damaged count none; a damaged world name dropped
    storage.setItem(KEY, JSON.stringify({ ...before, school: { sea: { days: ['2026-12-11', 'today', 7, '2026-12-10', '2026-12-11'], lessons: -2, cards: ['crab', 'Bad Card', 'crab', null] }, 'Bad World': m.sea } }));
    expect(loadSave().school).toEqual({ sea: { days: ['2026-12-10', '2026-12-11'], lessons: 0, cards: ['crab'] } });
    for (const bad of ['sea', 3, null]) {
      storage.setItem(KEY, JSON.stringify({ ...before, school: bad }));
      expect(loadSave().school, JSON.stringify(bad)).toEqual({});
    }
    storage.setItem(KEY, JSON.stringify({ ...before, school: { sea: 'x' } }));
    expect(loadSave().school).toEqual({ sea: { days: [], lessons: 0, cards: [] } });
  });

  it('the garden by the Tree (src/game/garden.ts) is an optional field: a bed kept with its day, a damaged one dropped or mended', () => {
    const before = defaultSave();
    storage.setItem(KEY, JSON.stringify(before));
    expect(loadSave()).not.toHaveProperty('garden');
    storage.setItem(KEY, JSON.stringify({ ...before, garden: { fairy: { planted: '2026-11-29', picked: 2 }, forest: { planted: 'yesterday', picked: 1 }, sea: { planted: '2026-11-28', picked: 9 }, sky: 3 } }));
    const loaded = loadSave();
    expect(loaded.garden).toEqual({ fairy: { planted: '2026-11-29', picked: 2 }, sea: { planted: '2026-11-28', picked: 0 } });
    storeSave(loaded);
    expect(loadSave().garden).toEqual(loaded.garden);
  });

  it('opens a version 2 save in version 5 with all its progress: the shared part on top, the world in worlds.fairy', () => {
    const raw = v2Save();
    storage.setItem(KEY, JSON.stringify(raw));

    const loaded = loadSave();
    expect(loaded).toEqual(v2AsNow());
    expect(loaded.v).toBe(SAVE_VERSION);
    for (const field of ['quests', 'final', 'starsTaken', 'chestOpen', 'flags', 'pos']) expect(loaded).not.toHaveProperty(field);
    // what the game reads: the stars and the skills on top, the world's progress through worldState (g.ws)
    expect(loaded.stars).toBe(46);
    expect(loaded.skills.add).toEqual(raw.skills.add);
    const ws = worldState(loaded, 'fairy');
    expect(ws).toEqual({ quests: { q1: 3, q2: 3, q3: 3, q4: 3, q5: 3 }, final: true, starsTaken: [1, 3, 4], flags: { chest: true }, pos: [4, -7] });
    expect(ws).toBe(loaded.worlds.fairy);
  });

  it('keeps a version 2 save through version 5, a store and a load: nothing is lost', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    const loaded = loadSave();
    worldState(loaded, 'fairy');      // what createGame does
    storeSave(loaded);

    const stored = JSON.parse(storage.data.get(KEY)!);
    expect(stored.v).toBe(SAVE_VERSION);
    expect(stored).toEqual(v2AsNow());
    expect(loadSave()).toEqual(v2AsNow());
  });

  it('keeps a version 2 save in progress: a quest begun, no crystal, a closed chest', () => {
    const raw = { ...v2Save(), quests: { q1: 3, q2: 1 }, final: false, chestOpen: false, starsTaken: [], pos: null };
    storage.setItem(KEY, JSON.stringify(raw));
    expect(loadSave().worlds).toEqual({ fairy: { quests: { q1: 3, q2: 1 }, final: false, starsTaken: [], flags: {}, pos: null } });
  });

  it('the open chest of a version 2 save becomes the flag "chest" of the first world (chestOpen is gone)', () => {
    storage.setItem(KEY, JSON.stringify({ v: 2, played: true, chestOpen: true }));
    const loaded = loadSave();
    expect(loaded.worlds.fairy.flags).toEqual({ chest: true });
    expect(loaded.worlds.fairy).not.toHaveProperty('chestOpen');
    expect(loaded).not.toHaveProperty('chestOpen');
    storeSave(loaded);
    expect(JSON.parse(storage.data.get(KEY)!).worlds.fairy.flags).toEqual({ chest: true });
  });

  it('fills the gaps of a version 2 save from the defaults and keeps what is stored', () => {
    const raw = v2Save();
    delete raw.skills.sub;
    delete raw.skills.logic;
    delete raw.vol.voice;
    delete raw.wings;
    delete raw.chestOpen;
    delete raw.final;
    storage.setItem(KEY, JSON.stringify(raw));

    const loaded = loadSave();
    expect(loaded.skills.add).toEqual(v2Save().skills.add);
    expect(loaded.skills.sub).toEqual(defaultSave().skills.sub);
    expect(loaded.skills).not.toHaveProperty('logic');
    for (const k of ['series', 'pattern', 'memory', 'classify']) expect(loaded.skills[k], k).toEqual(defaultSave().skills[k]);
    expect(loaded.vol).toEqual({ music: 0.2, sfx: 0.7, voice: 1 });
    expect(loaded.stars).toBe(46);
    expect(loaded.wings).toBe(true);
    expect(loaded.worlds.fairy).toEqual({ ...v2AsNow().worlds.fairy, flags: {}, final: false });
  });

  it('accepts a version 2 save that has no skills, no volume and no world progress at all', () => {
    storage.setItem(KEY, JSON.stringify({ v: 2, name: 'Зоряна', stars: 3 }));
    expect(loadSave()).toEqual({ ...defaultSave(), name: 'Зоряна', stars: 3, worlds: { fairy: defaultWorld() } });
  });

  it('accepts a version 2 save with only a part of the world progress (a walk, no quest yet)', () => {
    storage.setItem(KEY, JSON.stringify({ v: 2, played: true, pos: [1, 2], starsTaken: [5] }));
    expect(loadSave()).toEqual({ ...defaultSave(), played: true, worlds: { fairy: { ...defaultWorld(), pos: [1, 2], starsTaken: [5] } } });
  });

  it('opens the save of the walkthrough without the voice (tools/shot.mjs writes it before the game loads)', () => {
    storage.setItem(KEY, JSON.stringify({ v: 2, vol: { voice: 0 } }));
    const loaded = loadSave();
    expect(loaded.vol).toEqual({ music: 0.5, sfx: 0.8, voice: 0 });
    expect(loaded.worlds).toEqual({ fairy: defaultWorld() });
  });

  it('opens a version 2 save written before the quality fields with all its progress (TECH-04)', () => {
    const raw = v2Save();
    delete raw.tier; delete raw.launches; delete raw.pinTier;
    storage.setItem(KEY, JSON.stringify(raw));

    const loaded = loadSave();
    expect(loaded).toEqual({ ...v2AsNow(), tier: 2, launches: 0, pinTier: null });   // every bit of progress is kept
    expect(loaded.v).toBe(SAVE_VERSION);
  });

  it('keeps a field of a version 2 save this code does not know on top', () => {
    storage.setItem(KEY, JSON.stringify({ ...v2Save(), later: { a: 1 } }));
    expect(loadSave()).toEqual({ ...v2AsNow(), later: { a: 1 } });
  });

  it('keeps the quality fields through storeSave and loadSave', () => {
    const s = defaultSave();
    s.tier = 0; s.launches = 17; s.pinTier = 1;
    storeSave(s);
    const loaded = loadSave();
    expect(loaded.tier).toBe(0);
    expect(loaded.launches).toBe(17);
    expect(loaded.pinTier).toBe(1);
  });

  it('drops a damaged quality field: a pinned tier that is not 0, 1 or 2 becomes automatic (versions 2 and 3)', () => {
    for (const raw of [JSON.parse(JSON.stringify(defaultSave())), v2Save()]) {
      raw.pinTier = 'x'; raw.tier = 7;
      storage.setItem(KEY, JSON.stringify(raw));
      const loaded = loadSave();
      expect(loaded.pinTier).toBeNull();
      expect(loaded.tier).toBe(2);
      raw.pinTier = 0; raw.tier = 1;
      storage.setItem(KEY, JSON.stringify(raw));
      expect([loadSave().pinTier, loadSave().tier]).toEqual([0, 1]);
    }
  });

  it('opens a version 1 save with all that carries over: the stars, the look, the stars taken, the chest, the spot', () => {
    storage.setItem(KEY, JSON.stringify(v1Save()));

    const loaded = loadSave();
    expect(loaded).toEqual(v1AsNow());
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.stars).toBe(12);                       // the stars of the slice are the child's
    expect([loaded.name, loaded.dress, loaded.hair, loaded.wings, loaded.played]).toEqual(['Зоряна', '#00ff00', '#112233', false, true]);
    expect(loaded).toHaveProperty('hairStyle', 'buns');   // not read any more (TECH-14), kept as a field this code does not know
    expect(worldState(loaded, 'fairy')).toEqual({ quests: {}, final: false, starsTaken: [0, 5], flags: { chest: true }, pos: [-3, 8] });
    // The stage of the one quest of the slice maps onto none of the five: the story starts again, nothing of it on top.
    for (const field of ['stage', 'quests', 'final', 'starsTaken', 'chestOpen', 'flags', 'pos']) expect(loaded).not.toHaveProperty(field);
    // what version 1 did not have: the defaults
    expect([loaded.skills, loaded.vol, loaded.fixed]).toEqual([defaultSave().skills, defaultSave().vol, defaultSave().fixed]);
  });

  it('keeps a version 1 save through version 5, a store and a load: nothing is lost', () => {
    storage.setItem(KEY, JSON.stringify(v1Save()));
    const loaded = loadSave();
    worldState(loaded, 'fairy');
    storeSave(loaded);
    expect(JSON.parse(storage.data.get(KEY)!)).toEqual(v1AsNow());
    expect(loadSave()).toEqual(v1AsNow());
  });

  it('a version 1 save with only stars keeps them and takes the default look', () => {
    storage.setItem(KEY, JSON.stringify({ v: 1, stars: 99 }));
    expect(loadSave()).toEqual({ ...defaultSave(), stars: 99, worlds: { fairy: defaultWorld() } });
  });

  it('keeps a field of a version 1 save this code does not know on top, and a damaged quality field is dropped', () => {
    storage.setItem(KEY, JSON.stringify({ ...v1Save(), later: { a: 1 }, tier: 9, pinTier: 'x' }));
    expect(loadSave()).toEqual({ ...v1AsNow(), later: { a: 1 } });
  });

  it('returns the default save for corrupted JSON without throwing', () => {
    storage.setItem(KEY, '{"v":2,"stars":');
    expect(loadSave()).toEqual(defaultSave());
  });

  it('returns the default save for JSON that is not a save object, or of a version this code does not know (no backups)', () => {
    for (const text of ['42', '"text"', '[]', '{}', 'null', '{"v":"3"}', '{"v":0}', '{"v":2.5}', '{"v":3.5}', '{"v":-1,"stars":5}']) {
      storage.setItem(KEY, text);
      expect(loadSave()).toEqual(defaultSave());
    }
  });

  it('returns the default save when storage throws', () => {
    vi.stubGlobal('localStorage', brokenStorage());
    expect(loadSave()).toEqual(defaultSave());
  });
});

describe('version 4 moves to version 5: read and write keep what this code does not know (R29)', () => {
  /** A version 4 save, as version 4 wrote it, with a field unknown to this code on every level. */
  function v4WithUnknowns() {
    const raw = asV4(v2AsNow());
    raw.later = { pets: ['owl'] };                            // on top
    raw.worlds.fairy.lantern = 2;                             // in this world
    raw.worlds.forest = { quests: { q9: 1 }, gems: 4 };       // another world, of its own shape
    raw.skills.add.speed = 0.5;                               // in a skill
    raw.skills.geometry = { level: 2 };                       // a skill this code does not know
    raw.vol.ambient = 0.3;
    raw.achievements = { first_star: 1 };
    raw.owned = ['hat'];
    raw.fixed.geometry = 2;                                   // a fixed level of a skill this code does not know
    raw.playMinutes = { '2026-11-15': 12, '2026-11-16': 3 };
    return raw;
  }

  it('reads a version 4 save as it is, the skills and the fields of version 5 added: nothing of it changed or lost', () => {
    const v4 = v4WithUnknowns();
    expect(v4.v).toBe(4);
    for (const k of ['recent', 'pip', 'notes', 'words', 'shares', 'english']) expect(v4, k).not.toHaveProperty(k);
    storage.setItem(KEY, JSON.stringify(v4));
    const s = loadSave();
    expect(storage.data.has('amw-save-damaged')).toBe(false);
    expect(s).toEqual(v4AsNow(v4));
    // every field of version 4 as it was (the version only moves)
    for (const [k, x] of Object.entries(v4)) if (k !== 'v' && k !== 'skills' && k !== 'fixed') expect((s as any)[k], k).toEqual(x);
    for (const [k, x] of Object.entries(v4.skills)) expect(s.skills[k], k).toEqual(x);
  });

  it('the version 4 text is kept in amw-save-v4, written once and never over (TECH-11)', () => {
    const text = JSON.stringify(v4WithUnknowns());
    storage.setItem(KEY, text);
    const s = loadSave();
    expect(storage.data.get('amw-save-v4')).toBe(text);
    storeSave(s); loadSave(); storeSave(s); loadSave();     // launches of version 5 do not touch it
    expect(storage.data.get('amw-save-v4')).toBe(text);
    storage.setItem(KEY, JSON.stringify({ ...v4WithUnknowns(), stars: 1 }));
    loadSave();                                              // another version 4 save (a restored one) does not write over it
    expect(storage.data.get('amw-save-v4')).toBe(text);
    expect(JSON.parse(storage.data.get(KEY)!).v).toBe(4);   // nothing stored by the load itself: the game stores
  });

  it('a damaged save after the move is restored from amw-save-v4 when amw-save-prev is gone, and moved again', () => {
    storage.setItem(KEY, JSON.stringify(v4WithUnknowns()));
    storeSave(loadSave());
    storage.removeItem('amw-save-prev');
    storage.setItem(KEY, '{"v":5,"pip":');
    expect(loadSave()).toEqual(v4AsNow(v4WithUnknowns()));
    expect(storage.data.get('amw-save-damaged')).toBe('{"v":5,"pip":');
  });

  it('the marks of a world (PLAY-46) are an optional field: kept through a load and a store, an unknown one too', () => {
    const s0 = defaultSave();
    worldState(s0, 'sweet').marks = { sign: { v: 'star', day: '2026-12-03', told: true }, later: { v: 'x', day: '2027-01-01' } };
    storeSave(s0);
    const s1 = loadSave();
    expect(s1.v).toBe(SAVE_VERSION);
    expect(s1.worlds.sweet.marks).toEqual({ sign: { v: 'star', day: '2026-12-03', told: true }, later: { v: 'x', day: '2027-01-01' } });
    expect(defaultWorld().marks).toBeUndefined();
  });

  it('a field unknown on top, in worlds.fairy, in another world and in skills.add is written back', () => {
    storage.setItem(KEY, JSON.stringify(v4WithUnknowns()));
    const s = loadSave();
    const ws = worldState(s, 'fairy');      // the game plays the first world and saves on the way
    ws.pos = [9, 9];
    storeSave(s);

    const stored = JSON.parse(storage.data.get(KEY)!);
    expect(stored.later).toEqual({ pets: ['owl'] });
    expect(stored.worlds.fairy.lantern).toBe(2);
    expect(stored.worlds.forest).toEqual({ quests: { q9: 1 }, gems: 4 });     // as it was: no defaults pushed into it
    expect(stored.skills.add.speed).toBe(0.5);
    expect(stored.skills.geometry).toEqual({ level: 2 });
    expect(stored.vol.ambient).toBe(0.3);
    const want = v4AsNow(v4WithUnknowns());
    want.worlds.fairy.pos = [9, 9];
    expect(stored).toEqual(want);
    expect(stored.v).toBe(5);
    expect(loadSave()).toEqual(want);
  });

  it('a save of a later version keeps its number and its fields through a load and a store', () => {
    const later = { ...v4AsNow(v4WithUnknowns()), v: 6, familiars: { owl: true } };
    storage.setItem(KEY, JSON.stringify(later));
    const s = loadSave();
    expect(s.v).toBe(6);
    expect(storage.data.has('amw-save-v6')).toBe(false);
    worldState(s, 'fairy');
    storeSave(s);
    const stored = JSON.parse(storage.data.get(KEY)!);
    expect(stored.v).toBe(6);
    expect(stored).toEqual(later);
  });

  it('a save of a much later version is not thrown away (the old rule gave the default save and wrote it over)', () => {
    storage.setItem(KEY, JSON.stringify({ v: 99, name: 'Зоряна', worlds: { fairy: { quests: { q1: 3 } } } }));
    const s = loadSave();
    expect(s.v).toBe(99);
    expect(s.name).toBe('Зоряна');
    expect(worldState(s, 'fairy').quests).toEqual({ q1: 3 });
  });

  it('fills the shared fields a version 4 save lacks from the defaults', () => {
    storage.setItem(KEY, JSON.stringify({ v: 4, name: 'Зоряна', skills: { add: { level: 3, streak: 0, tasks: 9, first: 9, errors: 0 } } }));
    expect(loadSave()).toEqual({ ...defaultSave(), name: 'Зоряна',
      skills: { ...defaultSave().skills, add: { level: 3, streak: 0, tasks: 9, first: 9, errors: 0 } } });
  });

  it('an early version 3 chest (chestOpen in worlds.fairy, a test device) in a later save gets the flag "chest" instead, and keeps the rest', () => {
    const early = JSON.parse(JSON.stringify(v4WithUnknowns()));
    delete early.worlds.fairy.flags;
    early.worlds.fairy.chestOpen = true;
    storage.setItem(KEY, JSON.stringify(early));
    const s = loadSave();
    expect(s).toEqual(v4AsNow(v4WithUnknowns()));        // the flag in place of the field, the unknown fields as they were
    expect(worldState(s, 'fairy').flags).toEqual({ chest: true });
    storeSave(s);
    const stored = JSON.parse(storage.data.get(KEY)!);
    expect(stored.worlds.fairy).not.toHaveProperty('chestOpen');
    expect(stored).toEqual(v4AsNow(v4WithUnknowns()));
  });

  it('an early version 3 chest: a closed one sets no flag, other flags stay, other worlds are left alone', () => {
    const raw = { ...defaultSave(), worlds: {
      fairy: { ...defaultWorld(), chestOpen: false, flags: { bell: true } },
      forest: { chestOpen: true },
    } };
    storage.setItem(KEY, JSON.stringify(raw));
    expect(loadSave().worlds).toEqual({ fairy: { ...defaultWorld(), flags: { bell: true } }, forest: { chestOpen: true } });
    raw.worlds.fairy.chestOpen = true;
    storage.setItem(KEY, JSON.stringify(raw));
    expect(loadSave().worlds.fairy.flags).toEqual({ bell: true, chest: true });
  });

  it('a damaged worlds field becomes no worlds', () => {
    for (const worlds of [[1, 2], 'fairy', null, 7]) {
      storage.setItem(KEY, JSON.stringify({ ...v2AsNow(), worlds }));
      expect(loadSave().worlds).toEqual({});
    }
  });
});

describe('version 5: what it adds, read as stored (Season 2, step 2)', () => {
  /** A version 5 save played a while, with a field unknown to this code on top and in each field version 5 added. */
  function v5Played(): Record<string, any> {
    return { ...v2AsNow(), later: { pets: ['owl'] },
      recent: ['math', 'en', 'logic', 'read', 'math'], pip: { met: true, pieces: [0, 2], cap: 'purple', scarf: 'blue' },
      notes: ['fairy_1', 'forest_3'], words: ['hello', 'bee', 'ice_cream', 'whale'], shares: { math: 0.5, logic: 1, en: 1.5, read: 1, art: 1.5 },
      english: false };
  }

  it('read and write: a version 5 save comes back as it was, with what this code does not know (R29)', () => {
    storage.setItem(KEY, JSON.stringify(v5Played()));
    const s = loadSave();
    expect(s).toEqual(v5Played());
    expect(storage.data.has('amw-save-v4')).toBe(false);    // no move, no backup of a version
    storeSave(s);
    expect(JSON.parse(storage.data.get(KEY)!)).toEqual(v5Played());
    expect(loadSave()).toEqual(v5Played());
  });

  it('English off stays off; anything but false is on', () => {
    for (const [english, on] of [[false, false], [true, true], ['no', true], [0, true], [null, true]] as const) {
      storage.setItem(KEY, JSON.stringify({ ...v5Played(), english }));
      expect(loadSave().english, `english ${JSON.stringify(english)}`).toBe(on);
    }
  });

  it('the subjects of the last tasks: only the four subjects, the last RECENT_KEPT of them; anything but a list is none', () => {
    const many = Array.from({ length: 25 }, (_, i) => (['math', 'logic', 'en', 'read'] as const)[i % 4]);
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), recent: [...many, 'art', 7, null] }));
    expect(loadSave().recent).toEqual(many.slice(-20));
    for (const recent of [null, 'math', { a: 1 }, 7]) {
      storage.setItem(KEY, JSON.stringify({ ...v5Played(), recent }));
      expect(loadSave().recent).toEqual([]);
    }
  });

  it('Pip: met only when true, the pieces whole numbers each once, the cap purple; what this code does not know is kept', () => {
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip: { met: 'yes', pieces: [2, 2, -1, 1.5, 'x', 0], cap: 'green', scarf: 'blue' } }));
    expect(loadSave().pip).toEqual({ met: false, pieces: [2, 0], cap: 'purple', scarf: 'blue' });
    for (const pip of [null, 'x', [1], 7]) {
      storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip }));
      expect(loadSave().pip).toEqual(v5Added().pip);
    }
  });

  it('Pip of step 3: the grandpa, the stories, the days and the balloon read as stored, a damaged one as not yet; absent stays absent', () => {
    const step3 = { met: true, pieces: [1, 2, 3], cap: 'purple', scarf: 'blue', grandpa: { met: true, seen: 2 }, stories: ['gp_story_sea_1', 'gp_story_sea_1', 3],
      storyDay: { sea: '2026-12-02', sweet: 'yesterday' }, home: '2026-12-05', visit: '2026-12-08', balloon: 'green' };
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip: step3 }));
    const read = { met: true, pieces: [1, 2, 3], cap: 'purple', scarf: 'blue', grandpa: { met: true, seen: 2 }, stories: ['gp_story_sea_1'],
      storyDay: { sea: '2026-12-02' }, home: '2026-12-05', visit: '2026-12-08', balloon: 'green' };
    expect(loadSave().pip).toEqual(read);
    // read - written - read: the same, what this code does not know inside pip kept, the version stays 5
    storeSave(loadSave());
    const stored = JSON.parse(storage.data.get(KEY)!);
    expect(stored.v).toBe(5);
    expect(stored.pip).toEqual(read);
    expect(loadSave().pip).toEqual(read);
    // damaged: as if it had not happened yet
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip: { met: true, pieces: [], cap: 'purple', grandpa: 'yes', stories: 'x', storyDay: [1], home: 'soon', visit: 5, balloon: 'gold' } }));
    const p = loadSave().pip;
    expect(p.grandpa).toBeUndefined(); expect(p.storyDay).toBeUndefined(); expect(p.home).toBeUndefined(); expect(p.visit).toBeUndefined(); expect(p.balloon).toBeUndefined();
    expect(p.stories).toEqual([]);
    // the lines said once: their keys each once, read - written - read; a damaged list none
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip: { met: true, pieces: [], cap: 'purple', told: ['pip_cat_star', 'pip_cat_star', 7, ''] } }));
    expect(loadSave().pip.told).toEqual(['pip_cat_star']);
    storeSave(loadSave());
    expect(JSON.parse(storage.data.get(KEY)!).pip.told).toEqual(['pip_cat_star']);
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip: { met: true, pieces: [], cap: 'purple', told: 'pip_cat_star' } }));
    expect(loadSave().pip.told).toEqual([]);
    // a save of step 2: none of them
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), pip: { met: true, pieces: [1], cap: 'purple' } }));
    expect(Object.keys(loadSave().pip).sort()).toEqual(['cap', 'met', 'pieces']);
  });

  it('the notes and the words: their ids each once, in their order; a damaged entry dropped, a damaged list none', () => {
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), notes: ['a', 'a', '', 3, 'b'], words: ['bee', null, 'bee', 'owl'] }));
    const s = loadSave();
    expect([s.notes, s.words]).toEqual([['a', 'b'], ['bee', 'owl']]);
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), notes: 'a', words: { bee: true } }));
    expect([loadSave().notes, loadSave().words]).toEqual([[], []]);
  });

  it('the shares: each subject x0.5, x1 or x1.5, a damaged one x1; a subject of a later version kept; a damaged field every x1', () => {
    storage.setItem(KEY, JSON.stringify({ ...v5Played(), shares: { math: 2, logic: '1.5', en: 0.5, art: 3 } }));
    expect(loadSave().shares).toEqual({ math: 1, logic: 1, en: 0.5, read: 1, art: 3 });
    for (const shares of [null, 'x', [1.5], 7]) {
      storage.setItem(KEY, JSON.stringify({ ...v5Played(), shares }));
      expect(loadSave().shares).toEqual(v5Added().shares);
    }
  });

  it('the skills of version 5: a stored level kept, may be below the start (reading at 1); a fixed one too', () => {
    const s = defaultSave();
    s.skills.read.level = 1; s.skills.en_words.level = 4; s.fixed.en_phrases = 5;
    storeSave(s);
    const again = loadSave();
    expect([again.skills.read.level, again.skills.en_words.level, again.fixed.en_phrases]).toEqual([1, 4, 5]);
  });
});

describe('version 3 moves to version 4: "logic" split, a level fixed per skill, the minutes played (LEARN-03, LEARN-15, R33)', () => {
  /**
   * A version 3 save as the published game writes it, with the things the shop added without a new version (gear, the
   * wing colour, purchases) and a field unknown to this code on every level. Written out by hand.
   */
  function v3Save(): Record<string, any> {
    return {
      v: 3, played: true, name: 'Зоряна', dress: '#00ff00', hair: '#112233', wings: false, stars: 40,
      skills: {
        count: { level: 3, streak: 1, tasks: 12, first: 10, errors: 2 }, add: { level: 2, streak: 0, tasks: 8, first: 6, errors: 3, speed: 0.5 },
        sub: { level: 1, streak: -1, tasks: 5, first: 2, errors: 4 }, compare: { level: 2, streak: 0, tasks: 4, first: 4, errors: 0 },
        logic: { level: 3, streak: 1, tasks: 17, first: 11, errors: 9 },
        geometry: { level: 2 },
      },
      owned: ['crown'], gear: { head: 'crown', wand: null, wings: 'wings_petals', trail: null, cape: 'moss' }, wingColor: '#ffd1ec',
      achievements: { first_star: 1 }, difficulty: 0, vol: { music: 0.2, sfx: 0.7, voice: 0.4, ambient: 0.3 },
      tier: 1, launches: 23, pinTier: null, later: { pets: ['owl'] },
      worlds: { fairy: { quests: { unicorn: 3, fox: 1 }, final: false, starsTaken: [1], flags: { chest: true }, pos: [4, -7], lantern: 2 },
        forest: { quests: { q9: 1 }, gems: 4 } },
    };
  }
  /** What v3Save() is in version 5 (through 4). Written out by hand. */
  function v3AsNow(): Record<string, any> {
    const { difficulty, skills: { logic, ...skills }, ...rest } = v3Save();
    expect([difficulty, logic.tasks]).toEqual([0, 17]);
    return {
      ...rest, ...v5Added(), v: 5, era: ERA,
      skills: { ...skills, ...V5_SKILLS,
        series: { level: 3, streak: 1, tasks: 17, first: 11, errors: 9 }, pattern: { level: 3, streak: 1, tasks: 17, first: 11, errors: 9 },
        memory: { level: 3, streak: 1, tasks: 17, first: 11, errors: 9 }, classify: { level: 3, streak: 1, tasks: 17, first: 11, errors: 9 },
        compose: { level: 3, streak: 0, tasks: 0, first: 0, errors: 0 } },
      fixed: { count: 0, add: 0, sub: 0, compare: 0, series: 0, pattern: 0, memory: 0, classify: 0, compose: 0, ...V5_FIXED },
      playMinutes: {}, hard: { n: 0, list: [] },
      gear: rest.gear,
    };
  }

  it('opens with all its progress: the counters of "logic" in each of the four skills, nothing lost (R01)', () => {
    storage.setItem(KEY, JSON.stringify(v3Save()));
    const s = loadSave();
    expect(storage.data.has('amw-save-damaged')).toBe(false);
    expect(s).toEqual(v3AsNow());
    expect(s.skills).not.toHaveProperty('logic');
    expect(s).not.toHaveProperty('difficulty');
    // what the game reads: every skill of the ladder has its counters
    for (const k of SKILLS) expect(s.skills[k], k).toMatchObject({ level: expect.any(Number), tasks: expect.any(Number) });
  });

  it('each of the four gets a copy of its own: a task of one does not move the others', () => {
    storage.setItem(KEY, JSON.stringify(v3Save()));
    const s = loadSave();
    play(s, 'memory', 0);
    expect(s.skills.memory.tasks).toBe(18);
    for (const k of ['series', 'pattern', 'classify']) expect(s.skills[k].tasks, k).toBe(17);
  });

  it('read and write keep what this code does not know, and the move is made once (version 5 after the store)', () => {
    storage.setItem(KEY, JSON.stringify(v3Save()));
    const s = loadSave();
    worldState(s, 'fairy');
    storeSave(s);
    const stored = JSON.parse(storage.data.get(KEY)!);
    expect(stored).toEqual(v3AsNow());
    expect(stored.later).toEqual({ pets: ['owl'] });
    expect(stored.skills.add.speed).toBe(0.5);
    expect(stored.skills.geometry).toEqual({ level: 2 });
    expect(stored.gear.cape).toBe('moss');
    expect(stored.vol.ambient).toBe(0.3);
    expect(stored.worlds.fairy.lantern).toBe(2);
    expect(stored.worlds.forest).toEqual({ quests: { q9: 1 }, gems: 4 });
    expect([stored.gear.head, stored.wingColor, stored.owned]).toEqual(['crown', '#ffd1ec', ['crown']]);
    expect(loadSave()).toEqual(v3AsNow());
  });

  it('the one difficulty becomes the level fixed for every skill of version 4, each within its own; a damaged one is adaptive', () => {
    const cases: [unknown, number, number][] = [[0, 0, 0], [1, 1, 3], [2, 2, 3], [3, 3, 3], [7, 0, 0], ['2', 0, 0], [null, 0, 0], [undefined, 0, 0]];
    for (const [difficulty, level, compose] of cases) {
      storage.setItem(KEY, JSON.stringify({ ...v3Save(), difficulty }));
      const s = loadSave();
      expect(s.fixed, `difficulty ${difficulty}`).toEqual({ count: level, add: level, sub: level, compare: level, series: level,
        pattern: level, memory: level, classify: level, compose, ...V5_FIXED });   // the skills of version 5: nothing fixed
      expect(s).not.toHaveProperty('difficulty');
    }
  });

  it('a version 3 save without "logic" gives the four their first level; a damaged level of "logic" too', () => {
    const raw = v3Save();
    delete raw.skills.logic;
    storage.setItem(KEY, JSON.stringify(raw));
    for (const k of ['series', 'pattern', 'memory', 'classify']) expect(loadSave().skills[k], k).toEqual(defaultSave().skills[k]);
    storage.setItem(KEY, JSON.stringify({ ...v3Save(), skills: { logic: { level: 'x', streak: 0, tasks: 3, first: 1, errors: 2 } } }));
    expect(loadSave().skills.pattern).toEqual({ level: 1, streak: 0, tasks: 3, first: 1, errors: 2 });
    storage.setItem(KEY, JSON.stringify({ v: 3 }));
    expect(loadSave()).toEqual(defaultSave());
  });

  it('the move keeps the version 3 text in amw-save-v3, written once and never over (TECH-11)', () => {
    const text = JSON.stringify(v3Save());
    storage.setItem(KEY, text);
    const s = loadSave();
    expect(storage.data.get('amw-save-v3')).toBe(text);
    storeSave(s); loadSave(); storeSave(s); loadSave();     // launches of this version do not touch it
    expect(storage.data.get('amw-save-v3')).toBe(text);
    storage.setItem(KEY, JSON.stringify({ ...v3Save(), stars: 1 }));
    loadSave();                                              // another version 3 save (a restored one) does not write over it
    expect(storage.data.get('amw-save-v3')).toBe(text);
  });

  it('a damaged save after the move is restored from amw-save-v3 when amw-save-prev is gone, and moved again', () => {
    storage.setItem(KEY, JSON.stringify(v3Save()));
    storeSave(loadSave());
    storage.removeItem('amw-save-prev');
    storage.setItem(KEY, '{"v":4,"skills":');
    expect(loadSave()).toEqual(v3AsNow());
    expect(storage.data.get('amw-save-damaged')).toBe('{"v":4,"skills":');
  });

  it('a version 2 and a version 1 save move up through version 3 (one backup: that of their own version)', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    expect(loadSave()).toEqual(v2AsNow());
    expect([...storage.data.keys()].sort()).toEqual([KEY, 'amw-save-prev', 'amw-save-v2']);
    storage.data.clear();
    storage.setItem(KEY, JSON.stringify(v1Save()));
    expect(loadSave()).toEqual(v1AsNow());
    expect([...storage.data.keys()].sort()).toEqual([KEY, 'amw-save-prev', 'amw-save-v1']);
  });
});

describe('version 4 and on: the fixed levels and the minutes played as stored', () => {
  it('a damaged fixed level of a skill is adaptive again; a sound one and one of an unknown skill are kept', () => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), fixed: { count: 'x', add: 9, sub: -1, compare: 2.5, series: null, pattern: 4, compose: 5, geometry: 2 } }));
    expect(loadSave().fixed).toEqual({ count: 0, add: 0, sub: 0, compare: 0, series: 0, pattern: 4, memory: 0, classify: 0, compose: 5, ...V5_FIXED, geometry: 2 });
    for (const fixed of [null, 'x', [3], 7]) {
      storage.setItem(KEY, JSON.stringify({ ...defaultSave(), fixed }));
      expect(loadSave().fixed, `fixed ${JSON.stringify(fixed)}`).toEqual(defaultSave().fixed);
    }
  });

  it('numbers to 100 (LEARN-44): a level 6-8 and a fixed level up to TOP_100 survive a store and a load; above it the fixed one is adaptive', () => {
    const s = defaultSave();
    s.skills.add.level = 7; s.skills.count.level = TOP_100; s.fixed.sub = 7; s.fixed.series = TOP_100;
    storeSave(s);
    const again = loadSave();
    expect([again.skills.add.level, again.skills.count.level, again.fixed.sub, again.fixed.series]).toEqual([7, TOP_100, 7, TOP_100]);
    // played as kept on the ladder to 100; a level fixed above the top of a skill to 20 plays as that top
    again.fixed.pattern = 7;
    expect([levelFor(again, 'add'), levelFor(again, 'sub'), levelFor(again, 'pattern')]).toEqual([7, 7, 5]);
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), fixed: { ...defaultSave().fixed, add: TOP_100 + 1 } }));
    expect(loadSave().fixed.add).toBe(0);
    // The game of before (main 2aa446d0, checked with its own loader outside the repository on 2026-12-06) reads such a
    // save as its own: a fixed 6-8 adaptive (it keeps fixed levels up to 5), a level 6-8 played as 5, the rest whole.
  });

  it('a level fixed per skill and the minutes played survive a store and a load', () => {
    const s = defaultSave();
    s.fixed.sub = 5; s.fixed.compose = 4;
    s.playMinutes = { '2026-11-10': 20, '2026-11-16': 7 };
    storeSave(s);
    const again = loadSave();
    expect(again.fixed).toEqual({ ...defaultSave().fixed, sub: 5, compose: 4 });
    expect(again.playMinutes).toEqual({ '2026-11-10': 20, '2026-11-16': 7 });
  });

  it('damaged minutes played are none', () => {
    for (const playMinutes of [null, 'x', [3], 7]) {
      storage.setItem(KEY, JSON.stringify({ ...defaultSave(), playMinutes }));
      expect(loadSave().playMinutes).toEqual({});
    }
  });
});

describe('the examples with mistakes (LEARN-11): a field of version 4 without a new version', () => {
  const ex = (k: string, e = 1, at = 0) => ({ k, l: 3, e, c: 0, at });

  it('a fresh save has none, and no task given yet', () => {
    expect(defaultSave().hard).toEqual({ n: 0, list: [] });
    expect(defaultSave().v).toBe(SAVE_VERSION);
  });

  it('saves of versions 1, 2 and 3 open with an empty list and keep all the rest', () => {
    storage.setItem(KEY, JSON.stringify(v1Save()));
    expect(loadSave()).toEqual(v1AsNow());
    expect(loadSave().hard).toEqual({ n: 0, list: [] });
    storage.setItem(KEY, JSON.stringify(v2Save()));
    expect(loadSave()).toEqual(v2AsNow());
    expect(loadSave().hard).toEqual({ n: 0, list: [] });
    storage.setItem(KEY, JSON.stringify({ ...v2Save(), v: 3, worlds: {} }));
    expect(loadSave().hard).toEqual({ n: 0, list: [] });
  });

  it('a version 4 save written before the field (no "hard") opens with an empty list, and keeps its version', () => {
    const { hard, ...before } = defaultSave();
    expect(hard).toEqual({ n: 0, list: [] });
    storage.setItem(KEY, JSON.stringify({ ...before, stars: 9 }));
    const s = loadSave();
    expect([s.v, s.stars, s.hard]).toEqual([SAVE_VERSION, 9, { n: 0, list: [] }]);
  });

  it('read and write: the examples survive a store and a load, with fields this code does not know (in the list and in each)', () => {
    const s = defaultSave();
    s.hard = { n: 12, list: [ex('add:8+5', 3, 4), { ...ex('sub:13-6', 1, 9), seen: 2 } as never] };
    (s.hard as unknown as Record<string, unknown>).later = 'x';
    storeSave(s);
    const again = loadSave();
    expect(again.hard).toEqual({ n: 12, list: [ex('add:8+5', 3, 4), { ...ex('sub:13-6', 1, 9), seen: 2 }], later: 'x' });
    storeSave(again);
    expect(JSON.parse(storage.data.get(KEY)!).hard).toEqual(again.hard);
  });

  it('a damaged list is none; a damaged example is dropped, the others kept; the count is never behind the examples', () => {
    for (const hard of [null, 'x', [3], 7, { n: 'a', list: 'b' }]) {
      storage.setItem(KEY, JSON.stringify({ ...defaultSave(), hard }));
      expect(loadSave().hard, JSON.stringify(hard)).toEqual({ n: 0, list: [] });
    }
    const list = [ex('add:8+5', 2, 3), null, 'add:1+2', { k: 'sub:9-4', l: 2, e: -1, c: 0, at: 1 }, { k: '', l: 2, e: 1, c: 0, at: 1 },
      { k: 'x'.repeat(40), l: 2, e: 1, c: 0, at: 1 }, { k: 'sub:9-4', l: 2, e: 1.5, c: 0, at: 1 }, ex('missing:3+?=7', 1, 7)];
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), hard: { n: 2, list } }));
    expect(loadSave().hard).toEqual({ n: 8, list: [ex('add:8+5', 2, 3), ex('missing:3+?=7', 1, 7)] });
  });

  it('a list over the limit keeps its first HARD_MAX examples', () => {
    const list = Array.from({ length: HARD_MAX + 15 }, (_, i) => ex(`add:${i % 9 + 1}+${Math.floor(i / 9) + 1}`, 1, i));
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), hard: { n: 100, list } }));
    expect(loadSave().hard).toEqual({ n: 100, list: list.slice(0, HARD_MAX) });
  });
});

describe('the shop: worn things and purchases (PLAY-04, PLAY-05), no new version', () => {
  const GEAR = { head: null, wand: null, wings: 'wings_petals', trail: null };
  /** A version 3 save written before the shop: no gear at all. Written out by hand. */
  const beforeShop = () => ({
    v: 3, played: true, name: 'Зоряна', dress: '#00ff00', hair: '#112233', wings: false, stars: 31,
    skills: { add: { level: 3, streak: 0, tasks: 9, first: 9, errors: 0 } }, owned: [], achievements: {},
    worlds: { fairy: { quests: { q1: 3, q2: 3 }, final: true, starsTaken: [2, 5], flags: { chest: true }, pos: [1, 2] } },
  });

  it('a version 3 save without gear opens with the default things and all its progress', () => {
    storage.setItem(KEY, JSON.stringify(beforeShop()));
    const s = loadSave();
    expect(storage.data.has('amw-save-damaged')).toBe(false);
    expect(s.gear).toEqual(GEAR);
    expect([s.v, s.stars, s.name, s.wings]).toEqual([SAVE_VERSION, 31, 'Зоряна', false]);
    expect(s.owned).toEqual([]);
    expect(worldState(s, 'fairy')).toEqual(beforeShop().worlds.fairy);
  });

  it('a version 2 and a version 1 save open with the default things', () => {
    for (const text of [JSON.stringify(v2Save()), JSON.stringify(v1Save())]) {
      storage.setItem(KEY, text);
      const s = loadSave();
      expect(s.gear).toEqual(GEAR);
      expect(s.owned).toEqual([]);
    }
  });

  it('a stored gear missing a slot gets that slot\'s default, and keeps the rest and a slot this code does not know', () => {
    storage.setItem(KEY, JSON.stringify({ ...beforeShop(), gear: { head: 'crown', wings: null, cape: 'moss' } }));
    expect(loadSave().gear).toEqual({ ...GEAR, head: 'crown', wings: null, cape: 'moss' });
  });

  it('a damaged gear field gives the default things', () => {
    for (const gear of [null, 'crown', [1], 7]) {
      storage.setItem(KEY, JSON.stringify({ ...beforeShop(), gear }));
      expect(loadSave().gear).toEqual(GEAR);
    }
  });

  it('a save without a wing colour, of any version, gets the colour the petals always had; a damaged one too', () => {
    for (const text of [JSON.stringify(beforeShop()), JSON.stringify(v2Save()), JSON.stringify(v1Save())]) {
      storage.setItem(KEY, text);
      expect(loadSave().wingColor).toBe(WING_COLOR);
    }
    for (const wingColor of [null, 7, 'pink', '#12345', ['#ffffff']]) {
      storage.setItem(KEY, JSON.stringify({ ...beforeShop(), wingColor }));
      expect(loadSave().wingColor).toBe(WING_COLOR);
    }
    storage.setItem(KEY, JSON.stringify({ ...beforeShop(), wingColor: '#ffd1ec' }));
    const s = loadSave();
    expect([s.wingColor, s.v]).toEqual(['#ffd1ec', SAVE_VERSION]);
    expect(defaultSave().wingColor).toBe(WING_COLOR);
  });

  it('a damaged list of purchases gives no purchases, and keeps the ids of a list with junk in it', () => {
    for (const owned of [null, 'crown', { crown: true }, 7]) {
      storage.setItem(KEY, JSON.stringify({ ...beforeShop(), owned }));
      const s = loadSave();
      expect(s.owned).toEqual([]);
      expect([s.stars, s.name, worldState(s, 'fairy').final]).toEqual([31, 'Зоряна', true]);   // the rest is kept
    }
    storage.setItem(KEY, JSON.stringify({ ...beforeShop(), owned: ['crown', 3, null, 'wreath'] }));
    expect(loadSave().owned).toEqual(['crown', 'wreath']);
  });

  it('what is bought and worn survives a store and a load (R02)', () => {
    storage.setItem(KEY, JSON.stringify(beforeShop()));
    const s = loadSave();
    s.stars -= 30;                           // the shop's buy, by hand: save.ts knows no shop
    s.owned.push('crown', 'wand_star');
    s.gear.head = 'crown';
    s.gear.wings = null;
    storeSave(s);
    const again = loadSave();
    expect(again.owned).toEqual(['crown', 'wand_star']);
    expect(again.gear).toEqual({ ...GEAR, head: 'crown', wings: null });
    expect(again.stars).toBe(1);
    expect(again.wings).toBe(false);         // the old field is written back as it was, unread
    expect(JSON.parse(storage.data.get(KEY)!).v).toBe(SAVE_VERSION);
  });
});

describe('a hairstyle chosen in an older save (TECH-14): ignored, the colours kept, no new version', () => {
  /** A version 3 save as the game before TECH-14 wrote it: the hairstyle picked on the start screen. Written out by hand. */
  const v3Text = JSON.stringify({
    v: 3, played: true, name: 'Зоряна', dress: '#00ff00', hair: '#112233', hairStyle: 'buns', wings: false, stars: 7,
    skills: { add: { level: 3, streak: 0, tasks: 9, first: 9, errors: 0 } },
    worlds: { fairy: { quests: { q1: 3 }, final: false, starsTaken: [2], flags: {}, pos: [1, 2] } },
  });
  const olderSaves: [string, string][] = [['3', v3Text], ['2', JSON.stringify(v2Save())], ['1', JSON.stringify(v1Save())]];

  it('a fresh save has no hairstyle (version 5 has none either)', () => {
    expect(defaultSave()).not.toHaveProperty('hairStyle');
    expect(loadSave()).not.toHaveProperty('hairStyle');
    expect(SAVE_VERSION).toBe(5);
  });

  for (const [v, text] of olderSaves) {
    it(`a version ${v} save with a hairstyle opens without an error, with its colours and its progress`, () => {
      storage.setItem(KEY, text);
      const loaded = loadSave();
      expect(storage.data.has('amw-save-damaged')).toBe(false);   // read, not restored from a backup
      expect([loaded.v, loaded.name, loaded.dress, loaded.hair, loaded.wings]).toEqual([SAVE_VERSION, 'Зоряна', '#00ff00', '#112233', false]);
      expect(loaded.stars).toBe(JSON.parse(text).stars);
      expect(worldState(loaded, 'fairy').starsTaken).toEqual(v === '3' ? [2] : JSON.parse(text).starsTaken);
    });

    it(`the hairstyle of a version ${v} save is written back as it was, a field this code does not know`, () => {
      storage.setItem(KEY, text);
      const s = loadSave();
      s.dress = '#5cc8ff';                    // the child picks another dress on the start screen
      storeSave(s);
      const stored = JSON.parse(storage.data.get(KEY)!);
      expect(stored.hairStyle).toBe('buns');
      expect([stored.v, stored.dress, stored.hair]).toEqual([SAVE_VERSION, '#5cc8ff', '#112233']);
    });
  }
});

describe('backups: a save that cannot be read is restored (TECH-11)', () => {
  // The keys are part of the contract too: a later version restores from them.
  const PREV = 'amw-save-prev';
  const V1 = 'amw-save-v1';
  const V2 = 'amw-save-v2';
  const DAMAGED = 'amw-save-damaged';
  /** Texts a save can no longer be read from: cut off, empty, not an object, no numeric version. */
  const BROKEN = ['{"v":3,"played":true,"wor', '', 'null', '42', '"text"', '[]', '{}', '{"v":"3"}'];

  /** A version 4 save of a child half way through the world, as the game stores it. */
  function played(): Save {
    const s = defaultSave();
    s.played = true; s.name = 'Зоряна';
    Object.assign(worldState(s, 'fairy'), { quests: { q1: 3, q2: 1 }, starsTaken: [2], pos: [1, 5] });
    play(s, 'add', 0, 0);
    return s;
  }
  /** One page load: loadSave, then the first write of the game (createQuality in renderer.ts). */
  function launch(): Save {
    const s = loadSave();
    storeSave(s);
    return s;
  }
  const backups = () => Object.fromEntries([...storage.data].filter(([k]) => k.startsWith('amw-save-')));

  it('a damaged save is restored from the save read at the last launch', () => {
    for (const text of BROKEN) {
      storage.data.clear();
      storeSave(played());
      launch();                          // copies the save it read to amw-save-prev
      storage.setItem(KEY, text);        // the save is damaged before the next launch
      const restored = loadSave();
      expect(restored, `damaged save ${JSON.stringify(text)}`).toEqual(played());
      expect(storage.data.get(DAMAGED), 'the damaged text is kept before the game writes over it').toBe(text);
      storeSave(restored);               // the first write of the game puts the restored save back
      expect(loadSave()).toEqual(played());
    }
  });

  it('a damaged version 2 save of the last launch is restored and moved to version 5 again', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    launch();
    expect(storage.data.get(PREV)).toBe(JSON.stringify(v2Save()));
    storage.setItem(KEY, '{"v":3,"sta');
    expect(loadSave()).toEqual(v2AsNow());
  });

  it('restores from amw-save-v2 when amw-save-prev is missing or damaged as well', () => {
    for (const prev of [null, '{"v":3,', '[]']) {
      storage.data.clear();
      storage.setItem(KEY, JSON.stringify(v2Save()));
      launch();
      if (prev === null) storage.removeItem(PREV); else storage.setItem(PREV, prev);
      storage.setItem(KEY, '{"v":3,"played":tr');
      expect(loadSave(), `amw-save-prev ${prev}`).toEqual(v2AsNow());
    }
  });

  it('the save of the last launch wins over the older version: the progress since the move is not lost', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    const s = launch();                  // the move to version 3
    worldState(s, 'fairy').quests.q6 = 1;
    storeSave(s);
    launch();                            // amw-save-prev is the version 5 save now, amw-save-v2 the version 2 one
    storage.setItem(KEY, 'garbage');
    expect(worldState(loadSave(), 'fairy').quests).toEqual({ ...v2AsNow().worlds.fairy.quests, q6: 1 });
  });

  it('the move from version 2 keeps the version 2 save in amw-save-v2 and never writes over it', () => {
    const first = JSON.stringify(v2Save());
    storage.setItem(KEY, first);
    launch();
    expect(storage.data.get(V2)).toBe(first);
    launch(); launch();                  // launches of version 3 do not touch it
    expect(storage.data.get(V2)).toBe(first);
    // A version 2 save again (written by an older copy of the game): it is moved too, the first backup stays.
    storage.setItem(KEY, JSON.stringify({ ...v2Save(), quests: {}, final: false }));
    expect(loadSave().worlds.fairy.quests).toEqual({});
    expect(storage.data.get(V2)).toBe(first);
  });

  it('a save of a version this code does not know is a save not to be read: kept in amw-save-damaged, restored from amw-save-prev', () => {
    for (const text of ['{"v":0,"stars":3}', '{"v":2.5,"played":true,"stars":50}', '{"v":-1}', '{"v":1.5}']) {
      storage.data.clear();
      storeSave(played());
      launch();                          // amw-save-prev: the save of this launch
      const prev = storage.data.get(PREV);
      storage.setItem(KEY, text);
      const restored = loadSave();
      expect(restored, `version of ${text}`).toEqual(played());
      expect(storage.data.get(DAMAGED), 'the text of the unknown version is kept').toBe(text);
      expect(storage.data.get(PREV), 'amw-save-prev is not touched').toBe(prev);
      storeSave(restored);               // the first write of the game
      launch(); launch();                // two launches later the save of the last launch is still the child's
      expect(loadSave()).toEqual(played());
      expect(storage.data.get(PREV)).toBe(JSON.stringify(played()));
      expect(storage.data.get(DAMAGED)).toBe(text);
    }
  });

  it('a save of an unknown version with nothing to restore from: a new player, and amw-save-prev never holds that text', () => {
    for (const prev of [null, '{"v":3,"pla', '{"v":2.5}']) {
      storage.data.clear();
      if (prev !== null) storage.setItem(PREV, prev);
      const text = '{"v":2.5,"played":true,"stars":50}';
      storage.setItem(KEY, text);
      expect(launch(), `amw-save-prev ${prev}`).toEqual(defaultSave());
      expect(storage.data.get(DAMAGED)).toBe(text);
      expect(storage.data.get(PREV) ?? null, 'amw-save-prev is as it was').toBe(prev);
      launch(); launch();
      expect(storage.data.get(PREV)).not.toBe(text);
      expect(storage.data.get(DAMAGED)).toBe(text);
    }
  });

  it('a version 2 save restored from amw-save-v2 after an unknown version comes back whole', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    launch();
    storage.removeItem(PREV);
    storage.setItem(KEY, '{"v":0}');
    expect(loadSave()).toEqual(v2AsNow());
    expect(storage.data.get(DAMAGED)).toBe('{"v":0}');
  });

  it('the move from version 1 keeps the version 1 save in amw-save-v1; a save of this version or later gets no such backup', () => {
    const v1 = JSON.stringify(v1Save());
    storage.setItem(KEY, v1);
    launch();
    expect(storage.data.get(V1)).toBe(v1);
    storage.data.clear();
    storage.setItem(KEY, JSON.stringify({ ...played(), v: 5 }));
    launch();
    expect(Object.keys(backups())).toEqual([PREV]);
  });

  it('no save at all is a new player: nothing is restored and the backups are left as they are', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    launch();
    storeSave(played());
    launch();
    storage.setItem(KEY, '{"v":');
    loadSave();                          // amw-save-damaged too
    const before = backups();
    expect(Object.keys(before).sort()).toEqual([DAMAGED, PREV, V2]);

    storage.removeItem(KEY);
    expect(loadSave()).toEqual(defaultSave());
    expect(backups()).toEqual(before);
    expect(storage.data.has(KEY)).toBe(false);
  });

  it('"start again" removes the backups: after the reload a new player, and a damaged save later brings nothing back', () => {
    storage.setItem('amw-lang', 'ru');
    storage.setItem(KEY, JSON.stringify(v2Save()));
    launch();
    storeSave(played());
    launch();
    storage.setItem(KEY, '{"v":');
    storeSave(launch());                 // restored, the damaged text kept
    expect(Object.keys(backups()).sort()).toEqual([DAMAGED, PREV, V2]);

    clearSave();                         // the button, then the page reloads
    storeSave(played());                 // the save on the way out
    expect([...storage.data.keys()]).toEqual(['amw-lang']);
    const fresh = launch();
    expect(fresh).toEqual(defaultSave());
    // the new player plays a little, then the save is damaged before any further launch
    fresh.played = true;
    storeSave(fresh);
    storage.setItem(KEY, 'garbage');
    const after = loadSave();
    expect(after.played).toBe(false);
    expect(after).toEqual(defaultSave());
  });

  it('a storage that refuses the backups still loads the save', () => {
    storage.setItem(KEY, JSON.stringify(v2Save()));
    const refuse = { ...storage, setItem: (k: string, v: string) => { if (k !== KEY) throw new Error('quota'); storage.setItem(k, v); } };
    vi.stubGlobal('localStorage', refuse);
    expect(loadSave()).toEqual(v2AsNow());
    storage.setItem(KEY, '{"v":');
    expect(loadSave()).toEqual(defaultSave());   // nothing to restore from, and no throw
  });
});

describe('worldState', () => {
  it('creates the state of a world played for the first time and keeps it in the save', () => {
    const s = defaultSave();
    const ws = worldState(s, 'fairy');
    expect(ws).toEqual(defaultWorld());
    expect(s.worlds.fairy).toBe(ws);
    ws.starsTaken.push(2);
    expect(worldState(s, 'fairy')).toBe(ws);      // the same object every time: g.ws stays the save's
    expect(s.worlds.fairy.starsTaken).toEqual([2]);
  });

  it('fills the missing fields of a stored world in place and keeps its unknown ones', () => {
    const s = defaultSave();
    const stored = { quests: { q1: 2 }, starsTaken: null, lantern: 1 } as unknown as WorldState;
    s.worlds.fairy = stored;
    const ws = worldState(s, 'fairy');
    expect(ws).toBe(stored);
    expect(ws).toEqual({ ...defaultWorld(), quests: { q1: 2 }, lantern: 1 });
  });

  it('replaces a damaged world state and leaves the other worlds alone', () => {
    const s = defaultSave();
    s.worlds.forest = { gems: 4 } as unknown as WorldState;
    s.worlds.fairy = 'x' as unknown as WorldState;
    expect(worldState(s, 'fairy')).toEqual(defaultWorld());
    expect(s.worlds.forest).toEqual({ gems: 4 });
  });

  it('gives each world a state of its own', () => {
    const s = defaultSave();
    worldState(s, 'fairy').final = true;
    expect(worldState(s, 'forest').final).toBe(false);
    expect(Object.keys(s.worlds)).toEqual(['fairy', 'forest']);
  });
});

describe('storeSave and clearSave', () => {
  it('reads back exactly what was stored', () => {
    const s = defaultSave();
    s.name = 'Зоряна';
    s.played = true;
    s.stars = 7;
    const ws = worldState(s, 'fairy');
    ws.starsTaken = [1, 4];
    ws.pos = [3, -2];
    ws.quests = { q1: 2 };
    play(s, 'add', 0, 0, 0);
    play(s, 'sub', 2);
    storeSave(s);

    const loaded = loadSave();
    expect(loaded).toEqual(s);
    expect(loaded).not.toBe(s);
  });

  it('stores the save under the key the published game already uses', () => {
    storeSave(defaultSave());
    expect([...storage.data.keys()]).toEqual([KEY]);
  });

  it('removes the stored save on clearSave', () => {
    const s = defaultSave();
    s.stars = 7;
    storeSave(s);
    expect(loadSave().stars).toBe(7);

    clearSave();
    expect(storage.data.has(KEY)).toBe(false);
    expect(loadSave()).toEqual(defaultSave());
  });

  it('after clearSave the save on the way out does not bring the progress back; the next load stores again', () => {
    const s = defaultSave();
    s.played = true; s.stars = 46;
    Object.assign(worldState(s, 'fairy'), { quests: { q1: 3, q4: 3 }, final: true });
    storeSave(s);

    clearSave();          // "start again": the page is about to reload
    storeSave(s);         // what pagehide and a hidden page do with the progress still in memory
    expect(storage.data.has(KEY)).toBe(false);

    const fresh = loadSave();   // the reloaded page
    expect(fresh).toEqual(defaultSave());
    expect(worldState(fresh, 'fairy')).toEqual(defaultWorld());
    fresh.stars = 1;
    storeSave(fresh);
    expect(loadSave().stars).toBe(1);
  });

  it('does not throw when storage is unavailable', () => {
    vi.stubGlobal('localStorage', brokenStorage());
    expect(() => storeSave(defaultSave())).not.toThrow();
    expect(() => clearSave()).not.toThrow();
  });
});

describe('the counters of the achievements (PLAY-08): fields of version 4 without a new version (R45)', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('the first opening of the shelf (PLAY-07) is the save\'s: absent in a fresh save, kept as true, a damaged one is false', () => {
    expect(defaultSave().shelfSeen).toBeUndefined();
    expect(load({ shelfSeen: true }).shelfSeen).toBe(true);
    expect(load({ shelfSeen: 'yes' }).shelfSeen).toBe(false);
    expect('shelfSeen' in load({})).toBe(false);
  });

  it('a fresh save has none of them yet: no achievement, no run, no day', () => {
    const s = defaultSave();
    expect(s.achievements).toEqual({});
    expect([s.clean, s.days, s.achShown]).toEqual([undefined, undefined, undefined]);
  });

  it('a version 4 save written before them opens with all its progress, keeps its version, and has none', () => {
    const s = load({ stars: 9, achievements: { first_task: 7 } });
    expect([s.v, s.stars, s.achievements]).toEqual([SAVE_VERSION, 9, { first_task: 7 }]);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
    expect('clean' in s || 'days' in s || 'achShown' in s).toBe(false);
  });

  it('saves of versions 1, 2 and 3 open without them and keep their achievements', () => {
    storage.setItem(KEY, JSON.stringify(v1Save()));
    expect(loadSave().achievements).toEqual({});
    storage.setItem(KEY, JSON.stringify({ ...v2Save(), achievements: { first_shard: 3 } }));
    const s = loadSave();
    expect([s.v, s.achievements, s.clean, s.days]).toEqual([SAVE_VERSION, { first_shard: 3 }, undefined, undefined]);
  });

  it('read and write: they survive a store and a load, with fields this code does not know in each and on top', () => {
    const fields = { achievements: { first_task: 5, later_one: 8 }, achShown: ['first_task', 'later_one'],
      clean: { run: 3, best: 11, perSkill: { add: 2 } }, days: { n: 4, last: '2026-11-16', list: ['x'] }, familiars: { owl: true } };
    storeSave({ ...load(fields) });
    const s = loadSave();
    expect(s).toMatchObject(fields);
    expect(JSON.parse(storage.getItem(KEY)!)).toMatchObject(fields);
  });

  it('a damaged list of achievements is none; a damaged time keeps the achievement with time 0 (R51); a list of ids is mended', () => {
    for (const bad of [null, 5, 'first_task', true]) expect(load({ achievements: bad }).achievements).toEqual({});
    expect(load({ achievements: { first_task: -3, try_again: 'x', days_3: null, clean_ten: 'Infinity', first_shard: 12 } }).achievements)
      .toEqual({ first_task: 0, try_again: 0, days_3: 0, clean_ten: 0, first_shard: 12 });
    expect(load({ achievements: ['first_task', 3, '', 'days_3'] }).achievements).toEqual({ first_task: 0, days_3: 0 });
  });

  it('a damaged run counts 0, and the best is never below the current run', () => {
    for (const bad of [null, 7, 'x', []]) expect(load({ clean: bad }).clean).toEqual({ run: 0, best: 0 });
    expect(load({ clean: { run: -2, best: 'x' } }).clean).toEqual({ run: 0, best: 0 });
    expect(load({ clean: { run: 6, best: 4 } }).clean).toEqual({ run: 6, best: 6 });
    expect(load({ clean: { run: 2.5, best: 9 } }).clean).toEqual({ run: 0, best: 9 });
  });

  it('damaged days: a bad count is 0 (1 when the last day is known), a bad date is none', () => {
    for (const bad of [null, 3, 'x', []]) expect(load({ days: bad }).days).toEqual({ n: 0, last: '' });
    expect(load({ days: { n: -1, last: '2026-11-16' } }).days).toEqual({ n: 1, last: '2026-11-16' });
    expect(load({ days: { n: 4, last: 'yesterday' } }).days).toEqual({ n: 4, last: '' });
    expect(load({ days: { n: '5', last: 20261116 } }).days).toEqual({ n: 0, last: '' });
  });

  it('the trainer\'s days (src/game/trainer.ts): a bad date is none and no day in a row, a bad count 1, a bad paid 0', () => {
    for (const bad of [null, 3, 'x', []]) expect(load({ train: bad }).train).toEqual({ days: 0, last: '', paid: 0 });
    expect(load({ train: { days: 4, last: '2026-11-26', paid: 2 } }).train).toEqual({ days: 4, last: '2026-11-26', paid: 2 });
    expect(load({ train: { days: 4, last: 'yesterday', paid: 2 } }).train).toEqual({ days: 0, last: '', paid: 0 });
    expect(load({ train: { days: -1, last: '2026-11-26', paid: 'x' } }).train).toEqual({ days: 1, last: '2026-11-26', paid: 0 });
    expect(load({}).train).toBeUndefined();
    // the strokes of the chalk pictures (LEARN-32): kept, a damaged count none, kept with a damaged date too
    expect(load({ train: { days: 2, last: '2026-11-26', paid: 1, drawn: 13 } }).train).toEqual({ days: 2, last: '2026-11-26', paid: 1, drawn: 13 });
    for (const bad of [-1, 1.5, 'x', null]) expect(load({ train: { days: 2, last: '2026-11-26', paid: 1, drawn: bad } }).train?.drawn).toBe(0);
    expect(load({ train: { last: 'x', drawn: 7 } }).train).toEqual({ days: 0, last: '', paid: 0, drawn: 7 });
    // the day's topics and its dew drop (PLAY-41): kept whole, read and written back; damaged - dropped; absent stays absent
    const topics = { day: '2026-12-02', skills: ['add', 'sub', 'pattern'], dew: true as const };
    expect(load({ train: { days: 1, last: '2026-12-02', paid: 3, topics } }).train?.topics).toEqual(topics);
    expect(load(JSON.parse(JSON.stringify(load({ train: { days: 1, last: '2026-12-02', paid: 3, topics } })))).train?.topics).toEqual(topics);
    expect(load({ train: { days: 1, last: '2026-12-02', paid: 1, topics: { day: '2026-12-02', skills: ['add'] } } }).train?.topics).toEqual({ day: '2026-12-02', skills: ['add'] });
    for (const bad of [null, 'x', { day: 'x', skills: [] }, { day: '2026-12-02', skills: 'add' }, { day: '2026-12-02', skills: [1] }]) expect(load({ train: { days: 1, last: '2026-12-02', paid: 1, topics: bad } }).train).not.toHaveProperty('topics');
    expect(load({ train: { days: 1, last: '2026-12-02', paid: 1 } }).train).not.toHaveProperty('topics');
  });

  it('a damaged list of shown scenes keeps only its ids', () => {
    expect(load({ achShown: 'first_task' }).achShown).toEqual([]);
    expect(load({ achShown: ['first_task', 4, null, 'days_3'] }).achShown).toEqual(['first_task', 'days_3']);
  });
});

describe('the pet chosen (PLAY-09): a field of version 4 without a new version (R45)', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('a fresh save has none; a version 4 save written before the field opens as it was, without it', () => {
    expect('pet' in defaultSave()).toBe(false);
    const s = load({ stars: 4 });
    expect([s.v, s.stars, 'pet' in s]).toEqual([SAVE_VERSION, 4, false]);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
  });

  it('every pet of src/game/pets.ts is kept, and none (null) too', () => {
    for (const p of PETS) expect(load({ pet: p.id }).pet).toBe(p.id);
    expect(load({ pet: null }).pet).toBeNull();
  });

  it('a damaged or unknown pet is none, the rest of the save is read as it is', () => {
    for (const bad of ['dragon', '', 3, true, {}, ['fawn']]) {
      const s = load({ pet: bad, stars: 7 });
      expect([s.pet, s.stars], JSON.stringify(bad)).toEqual([null, 7]);
    }
  });

  it('read and write: the pet and the flag of its world survive a store and a load, next to a field this code does not know', () => {
    const p = PETS[0];
    const fields = { pet: p.id, petLater: { hat: 'red' }, worlds: { [p.world]: { ...defaultWorld(), flags: { pet: true, later: true } } } };
    storeSave({ ...load(fields) });
    const s = loadSave();
    expect(s).toMatchObject(fields);
    expect(JSON.parse(storage.getItem(KEY)!)).toMatchObject(fields);
  });
});

describe('the pets found (PLAY-09): `pets`, a field of version 4 without a new version (R45)', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('a fresh save has none; a version 4 save written before the field opens as it was, without it', () => {
    expect('pets' in defaultSave()).toBe(false);
    const s = load({ stars: 5 });
    expect([s.v, s.stars, 'pets' in s]).toEqual([SAVE_VERSION, 5, false]);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
  });

  it('the species found are kept in their order; a damaged list keeps only its ids, each once; one that is no list is none', () => {
    expect(load({ pets: PETS.map((p) => p.id) }).pets).toEqual(PETS.map((p) => p.id));
    expect(load({ pets: ['fawn', 3, null, '', 'fawn', 'owl', {}] }).pets).toEqual(['fawn', 'owl']);
    for (const bad of [null, 'fawn', 5, true, { fawn: true }]) {
      const s = load({ pets: bad, stars: 7 });
      expect([s.pets, s.stars], JSON.stringify(bad)).toEqual([[], 7]);
    }
  });

  it('read and write: the list survives a store and a load, an id of a later version in it and a field this code does not know next to it', () => {
    const fields = { pets: ['fawn', 'owl'], pet: 'fawn', petsLater: { owl: { hat: 'red' } } };
    storeSave({ ...load(fields) });
    const s = loadSave();
    expect(s).toMatchObject(fields);
    expect(JSON.parse(storage.getItem(KEY)!)).toMatchObject(fields);
  });
});

describe('the middle of a task in the world (WORLD-14): worlds.<id>.tasks - a field of version 4 without a new version', () => {
  it('read and write: it survives a load, a store and a load again, as it was', () => {
    const s = defaultSave();
    worldState(s, 'forest').tasks = { maze: [2, 1] };
    storage.setItem(KEY, JSON.stringify(s));
    storeSave(loadSave());
    const back = loadSave();
    expect(back.worlds.forest).toMatchObject({ tasks: { maze: [2, 1] } });
    expect(JSON.parse(storage.getItem(KEY)!).worlds.forest.tasks).toEqual({ maze: [2, 1] });
  });
});

describe('the rhythm of a session (PLAY-20, PLAY-21): breakMin, gift, session - fields of version 4 without a new version (R45)', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('a fresh save has none of them; a version 4 save written before them opens as it was, without them', () => {
    expect(['breakMin', 'gift', 'session'].filter((k) => k in defaultSave())).toEqual([]);
    const s = load({ stars: 7 });
    expect([s.v, s.stars, 'breakMin' in s, 'gift' in s, 'session' in s]).toEqual([SAVE_VERSION, 7, false, false, false]);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
  });

  it('read and write: the three survive a store and a load, next to fields this code does not know (on top and in the session)', () => {
    const fields = { breakMin: 0, gift: '2026-11-16', session: { min: 12.5, last: 1_000_000, quiet: 20, seen: 3 }, later: 'x' };
    storeSave({ ...load(fields) });
    const s = loadSave();
    expect(s).toMatchObject(fields);
    expect(JSON.parse(storage.getItem(KEY)!)).toMatchObject(fields);
  });

  it('each choice of the parent is kept (10, 15, 20, 30 and off); a damaged one is 20', () => {
    for (const m of [0, 10, 15, 20, 30]) expect(load({ breakMin: m }).breakMin).toBe(m);
    for (const bad of [25, -1, '10', null, 1.5, {}]) expect(load({ breakMin: bad }).breakMin, JSON.stringify(bad)).toBe(20);
  });

  it('a damaged gift date is none; a damaged session is mended number by number', () => {
    expect(load({ gift: 'yesterday' }).gift).toBe('');
    expect(load({ gift: 3 }).gift).toBe('');
    expect(load({ session: { min: 'a', last: -5, quiet: 14 } }).session).toEqual({ min: 0, last: 0, quiet: 14 });
    expect(load({ session: 'x' }).session).toEqual({ min: 0, last: 0, quiet: 0 });
    expect(load({ session: { min: Infinity, last: 5, quiet: null } }).session).toEqual({ min: 0, last: 5, quiet: 0 });
  });
});

describe('the controls the parent chose (PLAY-22): `controls`, a field of version 4 without a new version (R45)', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('a fresh save has none; a version 4 save written before it opens as it was, without it', () => {
    expect('controls' in defaultSave()).toBe(false);
    const s = load({ stars: 5 });
    expect([s.v, s.stars, 'controls' in s]).toEqual([SAVE_VERSION, 5, false]);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
  });

  it('read and write: the choice survives a store and a load, next to fields this code does not know (on top and inside it)', () => {
    const fields = { controls: { speed: 'more', cam: 'less', joy: 'normal', look: 'more', tilt: 'more' }, later: 'x' };
    storeSave({ ...load(fields) });
    const s = loadSave();
    expect(s).toMatchObject(fields);
    expect(JSON.parse(storage.getItem(KEY)!)).toMatchObject(fields);
    expect(s.v).toBe(SAVE_VERSION);
  });

  it('the free pass between the worlds (Save.freeArches, PLAY-36): true kept, anything else is off (no field)', () => {
    expect(load({ freeArches: true }).freeArches).toBe(true);
    for (const bad of [false, 'yes', 1, null]) expect(load({ freeArches: bad }).freeArches, JSON.stringify(bad)).toBeUndefined();
    expect(load({}).freeArches).toBeUndefined();
  });

  it('the cat\'s hints (Save.hints): a known choice kept, anything else is "as in the world" (no field)', () => {
    for (const k of ['always', 'asked', 'world']) expect(load({ hints: k }).hints).toBe(k);
    for (const bad of ['often', 3, null, ['always']]) expect(load({ hints: bad }).hints, JSON.stringify(bad)).toBeUndefined();
  });

  it('a damaged step is dropped (it is "normal"), the others kept; a damaged field is no choice at all', () => {
    expect(load({ controls: { speed: 'fast', cam: 'more', joy: 3, look: null } }).controls).toEqual({ cam: 'more' });
    for (const bad of ['more', 3, null, ['more']]) expect(load({ controls: bad }).controls, JSON.stringify(bad)).toEqual({});
  });
});

describe('the world where she stopped (WORLD-01, TECH-09): `lastWorld`, a field of version 4 without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('a fresh save has none; a version 4 save written before it opens as it was, without it', () => {
    expect('lastWorld' in defaultSave()).toBe(false);
    const s = load({ stars: 5 });
    expect([s.v, s.stars, 'lastWorld' in s]).toEqual([SAVE_VERSION, 5, false]);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
  });

  it('read and write: it survives a store and a load next to a field this code does not know; a world this build lacks is kept', () => {
    for (const fields of [{ lastWorld: 'hub', later: 'x' }, { lastWorld: 'world-of-a-later-version', later: { y: 1 } }]) {
      storeSave({ ...load(fields) });
      const s = loadSave();
      expect(s).toMatchObject(fields);
      expect(JSON.parse(storage.getItem(KEY)!)).toMatchObject(fields);
    }
  });

  it('anything but a word is absent', () => {
    for (const bad of ['', 3, null, ['hub'], { id: 'hub' }]) expect('lastWorld' in load({ lastWorld: bad }), JSON.stringify(bad)).toBe(false);
  });

  it('"start again" clears it', () => {
    storeSave({ ...load({ lastWorld: 'hub' }) });
    clearSave();
    expect('lastWorld' in loadSave()).toBe(false);
  });
});

describe('the potions and the compass: `supplies` and `effects`, fields of version 4 without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };

  it('a fresh save has neither; a save written before them opens as it was', () => {
    expect(['supplies' in defaultSave(), 'effects' in defaultSave()]).toEqual([false, false]);
    const s = load({ stars: 7 });
    expect([s.stars, 'supplies' in s, 'effects' in s]).toEqual([7, false, false]);
  });

  it('read and write next to a field this code does not know; an id of a later version is kept', () => {
    const fields = { supplies: { speed: 2, cloak: 1 }, effects: { glow: 41.5, fly: 3 }, later: 'x' };
    storeSave({ ...load(fields) });
    expect(loadSave()).toMatchObject(fields);
  });

  it('damaged: only whole counts above zero and seconds above zero are kept; not a record - empty', () => {
    expect(load({ supplies: { speed: 0, jump: -1, glow: 1.5, funny: '2', compass: 3 } }).supplies).toEqual({ compass: 3 });
    expect(load({ effects: { speed: 0, jump: 12.5, glow: 'x', tiny: Infinity } }).effects).toEqual({ jump: 12.5 });
    for (const bad of [3, 'x', null, [1]]) expect(load({ supplies: bad, effects: bad })).toMatchObject({ supplies: {}, effects: {} });
  });
});

describe('the deal of the day: `deal`, a field of version 4 without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };
  it('absent in a fresh save; read and written as it is', () => {
    expect('deal' in defaultSave()).toBe(false);
    storeSave({ ...load({ deal: { took: '2030-03-05', said: '2030-03-05' }, later: 1 }) });
    expect(loadSave()).toMatchObject({ deal: { took: '2030-03-05', said: '2030-03-05' }, later: 1 });
  });
  it('a damaged date is dropped, a damaged field is empty', () => {
    expect(load({ deal: { took: 'today', said: '2030-03-05', x: 1 } }).deal).toEqual({ said: '2030-03-05' });
    for (const bad of [3, 'x', null, ['2030-03-05']]) expect(load({ deal: bad }).deal, JSON.stringify(bad)).toEqual({});
  });
});

describe('the numbers the class counts within: `band`, a field of version 5 without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };
  it('absent in a fresh save; 10 and 20 read and written as they are, anything else forgotten', () => {
    expect('band' in defaultSave()).toBe(false);
    for (const band of [10, 20]) { storeSave(load({ band })); expect(loadSave().band).toBe(band); }
    for (const bad of [15, '20', null, [10], 0]) expect('band' in load({ band: bad }), JSON.stringify(bad)).toBe(false);
  });
});

describe('the things the pets wear: `petGear`, a field of version 4 without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };
  it('absent in a fresh save; read and written as it is', () => {
    expect('petGear' in defaultSave()).toBe(false);
    storeSave({ ...load({ petGear: { cat: 'cat_bow', fawn: null } }) });
    expect(loadSave()?.petGear).toEqual({ cat: 'cat_bow', fawn: null });
  });
  it('a damaged id is dropped, a damaged field is empty', () => {
    expect(load({ petGear: { cat: 3, fawn: '', dog: 'x' } }).petGear).toEqual({});
    expect(load({ petGear: { cat: 'later_thing' } }).petGear).toEqual({ cat: 'later_thing' });   // a later version's: kept
    // the pets of the worlds' own models wear things too: the owlet, Bulchik
    expect(load({ petGear: { owlet: 'owlet_leaf_scarf', bulchik: 'bulchik_coral_necklace' } }).petGear).toEqual({ owlet: 'owlet_leaf_scarf', bulchik: 'bulchik_coral_necklace' });
    for (const bad of [3, 'x', null, ['cat_bow']]) expect(load({ petGear: bad }).petGear, JSON.stringify(bad)).toEqual({});
  });
});

describe('the wardrobe: `wardrobe`, a field of version 5 without a new version (src/game/wardrobe.ts)', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };
  it('absent in a fresh save and in an old one; read and written as it is', () => {
    expect('wardrobe' in defaultSave()).toBe(false);
    expect('wardrobe' in load({})).toBe(false);
    const w = { v: 1, dress: 'dots', shoes: 'boots', shoeColor: '#ff5a5f', owned: ['dots', 'boots'] };
    storeSave(load({ wardrobe: w }));
    expect(loadSave().wardrobe).toEqual(w);
  });
  it('of version 1: a damaged id or colour is dropped, the list keeps its texts once; unknown ids and fields are kept', () => {
    expect(load({ wardrobe: { v: 1, dress: 3, shoes: '', shoeColor: null, owned: ['dots', 7, 'dots', '', 'cape'] } }).wardrobe)
      .toEqual({ v: 1, owned: ['dots', 'cape'] });
    expect(load({ wardrobe: { v: 1, owned: 'dots' } }).wardrobe).toEqual({ v: 1, owned: [] });
    expect(load({ wardrobe: { v: 1, dress: 'later', hat: 'x' } }).wardrobe).toEqual({ v: 1, dress: 'later', hat: 'x' });
  });
  it('the make-up (`face`): its colours texts, the powder only true, the rest of a later version kept, empty - no field', () => {
    expect(load({ wardrobe: { v: 1, face: { lips: '#e8708c', shadow: 3, blush: '', powder: 'yes', glitter: 1 } } }).wardrobe)
      .toEqual({ v: 1, face: { lips: '#e8708c', glitter: 1 } });
    expect(load({ wardrobe: { v: 1, face: { powder: false } } }).wardrobe).toEqual({ v: 1 });
    expect(load({ wardrobe: { v: 1, face: 'red' } }).wardrobe).toEqual({ v: 1 });
    expect(load({ wardrobe: { v: 1, face: { powder: true } } }).wardrobe).toEqual({ v: 1, face: { powder: true } });
  });
  it('the wardrobe at home (step 1в): `closet` only true, `gold` a positive whole number, `news` its texts once', () => {
    expect(load({ wardrobe: { v: 1, closet: true, gold: 2, news: ['dots', 'dots', 4, 'bow'] } }).wardrobe)
      .toEqual({ v: 1, closet: true, gold: 2, news: ['dots', 'bow'] });
    expect(load({ wardrobe: { v: 1, closet: 'yes', gold: 1.5, news: 'dots' } }).wardrobe).toEqual({ v: 1 });
    expect(load({ wardrobe: { v: 1, closet: false, gold: 0, news: [] } }).wardrobe).toEqual({ v: 1 });
  });
  it('the season things taken off (`off`, src/game/wardrobe.ts seasonWear): its texts once; an empty list is dropped', () => {
    expect(load({ wardrobe: { v: 1, off: ['season-hat', 'season-hat', 3, ''] } }).wardrobe).toEqual({ v: 1, off: ['season-hat'] });
    expect(load({ wardrobe: { v: 1, off: [] } }).wardrobe).toEqual({ v: 1 });
    expect(load({ wardrobe: { v: 1, off: 'season-hat' } }).wardrobe).toEqual({ v: 1 });
    expect(load({ wardrobe: { v: 1, gold: -3 } }).wardrobe).toEqual({ v: 1 });
  });
  it('of a later version: kept as it is; damaged: none', () => {
    const later = { v: 2, dress: { style: 'x' }, owned: 'all' };
    expect(load({ wardrobe: later }).wardrobe).toEqual(later);
    for (const bad of [3, 'x', null, ['dots'], { dress: 'dots' }]) expect('wardrobe' in load({ wardrobe: bad }), JSON.stringify(bad)).toBe(false);
  });
});

describe('the time of day chosen by the parent (save.daytime, 2026-12-08) - a field without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };
  it('absent in a fresh save (the clock); kept as chosen; a damaged value dropped', () => {
    expect('daytime' in defaultSave()).toBe(false);
    expect(load({ daytime: 'day' }).daytime).toBe('day');
    expect(load({ daytime: 'clock' }).daytime).toBe('clock');
    expect('daytime' in load({ daytime: 'night' })).toBe(false);
    expect('daytime' in load({ daytime: 3 })).toBe(false);
  });
});

describe('the seasons chosen by the parent and the map of the year (save.season, save.year, WORLD-31) - fields without a new version', () => {
  const load = (fields: Record<string, unknown>) => {
    storage.setItem(KEY, JSON.stringify({ ...defaultSave(), ...fields }));
    return loadSave();
  };
  it('the season: absent in a fresh save (the calendar); kept as chosen; a damaged value dropped', () => {
    expect('season' in defaultSave()).toBe(false);
    expect(load({ season: 'summer' }).season).toBe('summer');
    expect(load({ season: 'clock' }).season).toBe('clock');
    expect('season' in load({ season: 'winter' })).toBe(false);
    expect('season' in load({ season: 1 })).toBe(false);
  });
  it('the amulet (step 3): absent in a fresh save; true kept; any other value dropped', () => {
    expect('amulet' in defaultSave()).toBe(false);
    expect(load({ amulet: true }).amulet).toBe(true);
    expect('amulet' in load({ amulet: 'yes' })).toBe(false);
  });
  it('the year: only keys of a world and a season set to true are kept', () => {
    expect('year' in defaultSave()).toBe(false);
    const y = load({ year: { stickers: { 'fairy:winter': true, 'fairy:winter2': true, 'Fairy:winter': true, 'sea:autumn': 1 }, said: { 'hub:spring': true }, other: {} } }).year;
    expect(y).toEqual({ stickers: { 'fairy:winter': true }, said: { 'hub:spring': true } });
    expect(load({ year: 'x' }).year).toEqual({});
  });
});

describe('what the shops and the satchel left in a save (taken out 2026-12-15)', () => {
  it('a save with the deal, the finds bought, the satchel worn and given still opens; the rest is as it was, nothing of it worn', () => {
    const old = {
      ...defaultSave(), stars: 77, owned: ['satchel', 'crown'], satchelFind: 'acorn', findBuy: { day: '2026-12-01', n: 3 }, deal: { day: '2026-12-01', id: 'crown' },
      gear: { head: 'crown', wand: null, wings: 'wings_petals', trail: null, side: 'satchel' },
    };
    storage.setItem(KEY, JSON.stringify(old));
    const s = loadSave();
    expect(storage.data.has('amw-save-damaged')).toBe(false);
    expect([s.stars, s.owned, s.gear.head, s.gear.wings]).toEqual([77, ['satchel', 'crown'], 'crown', 'wings_petals']);
  });
});
