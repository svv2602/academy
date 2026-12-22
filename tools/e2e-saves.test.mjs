// Runs in `npm test`. The groups of the walkthrough (npm run e2e -- --only <group>) start from saves written out in
// tools/e2e-saves.mjs. A save the game cannot read would be thrown away for a new player's, and the group would pass
// playing something else - so each one is read here with the game's own loadSave(): no damage, this version, the
// fields of defaultSave(), the first world's progress where the game reads it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { ERA, SAVE_VERSION, defaultSave, defaultWorld, loadSave } from '../src/core/save';
import { QUESTS, TASK_STEPS, WORLD_TASKS } from '../src/worlds/fairy/quests';
import { LATE_SKILLS } from '../src/game/skills';
import { settleOldParts } from '../src/worlds/fairy/parts';
import { shownCharacters } from '../src/game/in-order';
import { RESERVE_SHAPES } from '../src/game/build/reserve-gifts';
import { BACKGROUND_STEPS, NOT_IN_ORDER, OUT_OF_ORDER, RESERVE_PIECES, shardChain } from './e2e-saves.mjs';
import { ALL_PIECES, BED_KEPT, BED_MARK, BLOCKS, CHAINS, FRIENDS, GROUPS, PIECES, PIECES_ONLY, PROLOGUE_ID, PROLOGUE_UNSEEN, PROLOGUE_WORLD, UPRIGHT, UPRIGHT_PIECES, baseSave, parentsData, piecesOf, startSave } from './e2e-saves.mjs';
import { BED_MARK as GAME_BED_MARK, BED_MAX } from '../src/worlds/fairy/bed';

/** In-memory stand-in for localStorage: save.ts talks to the global directly and node has none. */
function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
    get length() { return data.size; },
    key: (i) => [...data.keys()][i] ?? null,
  };
}
const keys = (o) => Object.keys(o).sort();
let storage;
beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('localStorage', storage); });
afterEach(() => { vi.unstubAllGlobals(); });

const withSave = Object.keys(GROUPS).filter((g) => GROUPS[g].save);

describe('tools/e2e-saves.mjs: the saves the groups of the walkthrough start from', () => {
  it('every save of a group is of this era and has seen the prologue, but the prologue\'s own piece (2026-12-12)', () => {
    // src/game/prologue.ts imports the page (the story's player): its constants are read from its text
    const src = readFileSync(new URL('../src/game/prologue.ts', import.meta.url), 'utf8');
    expect(src).toContain(`export const PROLOGUE_ID = '${PROLOGUE_ID}';`);
    expect(src).toContain(`export const PROLOGUE_WORLD = '${PROLOGUE_WORLD}';`);
    expect(ERA).toBe(2);
    for (const group of Object.keys(GROUPS)) {
      const text = startSave(group);
      if (!text) continue;
      const s = JSON.parse(text);
      expect(s.era, group).toBe(ERA);
      expect(s.worlds[PROLOGUE_WORLD]?.flags?.[PROLOGUE_ID] === true, group).toBe(!PROLOGUE_UNSEEN.includes(group));
    }
  });

  it('writes out defaultSave() of src/core/save.ts', () => {
    expect(baseSave()).toEqual(defaultSave());
  });

  it.each(withSave)('the save of "%s" is read by loadSave() as it is: no damage, this version, the fields of defaultSave()', (group) => {
    for (const mute of [false, true]) {
      const text = startSave(group, { mute });
      const stored = JSON.parse(text);
      storage.setItem('amw-save', text);
      const s = loadSave();
      expect(storage.getItem('amw-save-damaged')).toBeNull();
      expect(s.v).toBe(SAVE_VERSION);
      expect(stored.v).toBe(SAVE_VERSION);
      // the parents' free pass of a save with the world done (PLAY-36, `played`): a choice the defaults do not have - but in
      // parents-code, the save as the finale played leaves it (the game never turns it on; its section does, in the piece)
      const pass = stored.worlds.fairy?.final === true && group !== 'parents-code';
      expect(stored.freeArches === true).toBe(pass);
      expect(s.freeArches === true).toBe(pass);
      // parents-code also keeps what the tasks of the deer would have: the optional answers and helpers (parentsData)
      // glade also has the reserve's pet found and chosen (`withKhovrashok`): the optional pets and the one chosen
      const lent = group === 'parents-code' ? ['answers', 'helps'] : group === 'glade' ? ['pets', 'pet', 'parts'] : [];
      expect(keys(stored).filter((k) => k !== 'freeArches' && !lent.includes(k))).toEqual(keys(defaultSave()));
      for (const k of lent) expect(s[k], k).toEqual(stored[k]);
      // parents-code has every skill with a task, the late ones too (their field comes with the first task, LATE_SKILLS)
      const late = group === 'parents-code' ? LATE_SKILLS : [];
      expect(keys(stored.skills).filter((k) => !late.includes(k))).toEqual(keys(defaultSave().skills));
      for (const k of late) expect(stored.skills[k].tasks, k).toBeGreaterThan(0);
      expect(keys(stored.vol)).toEqual(keys(defaultSave().vol));
      expect(keys(stored.fixed)).toEqual(keys(defaultSave().fixed));
      expect(keys(stored.gear)).toEqual(keys(defaultSave().gear));
      // the first world; pip2, pip-board and grown the hub too (the cauldron is there);
      // pip-board the forest, been in (a place she stood: no first entry, no first hint) and today with the cat's word of
      // its finds grown again said, as the block pip leaves it
      // glade also has the reserve's state: the babies saved (`withReserve`), and the glade's flags of their pieces' cards seen
      expect(keys(stored.worlds)).toEqual(group === 'pip-board' ? ['fairy', 'forest', 'hub'] : group === 'pip2' || group === 'grown' ? ['fairy', 'hub'] : group === 'glade' ? ['fairy', 'glade', 'reserve'] : ['fairy']);
      if (group === 'pip-board') { expect(stored.worlds.forest.pos).not.toBeNull(); expect(stored.worlds.forest.regrow).toMatchObject({ taken: [], told: true }); }
      // the marks of what she changed (src/game/marks.ts) beside: the unicorn done has its flower bed (PLAY-49); and the
      // day of the find of the day taken (src/game/daily-find.ts) - the fairies' episodes start with it taken today;
      // world1u starts where world1 leaves the world: its short introduction told, its regrowth told today
      const w1uOwn = group === 'world1u' ? ['intro', 'regrow'] : [];
      expect(keys(stored.worlds.fairy).filter((k) => k !== 'marks' && k !== 'daily' && k !== 'regrow' && !w1uOwn.includes(k))).toEqual(keys(defaultWorld()));
      if (group === 'world1u') { expect(stored.worlds.fairy.intro).toBe('short'); expect(stored.worlds.fairy.regrow).toMatchObject({ taken: [], told: true }); }
      expect('daily' in stored.worlds.fairy).toBe(group.startsWith('fairy-ep'));
      expect(!!stored.worlds.fairy.marks?.flowerbed).toBe((stored.worlds.fairy.quests.unicorn ?? 0) > 0);
      // what the game holds is what the save says: nothing replaced by a default
      expect(s).toEqual(stored);
      expect(s.vol.voice).toBe(mute ? 0 : 1);
    }
  });

  it.each(withSave)('the save of "%s" as version 4 wrote it (before Season 2) opens whole in version 5, its text kept in amw-save-v4', (group) => {
    const now = JSON.parse(startSave(group));
    const v4 = structuredClone(now);
    v4.v = 4;
    for (const k of ['recent', 'pip', 'notes', 'words', 'shares', 'english']) delete v4[k];
    for (const k of ['en_words', 'en_phrases', 'read']) { delete v4.skills[k]; delete v4.fixed[k]; }
    storage.setItem('amw-save', JSON.stringify(v4));
    const s = loadSave();
    expect(storage.getItem('amw-save-damaged')).toBeNull();
    expect(storage.getItem('amw-save-v4')).toBe(JSON.stringify(v4));
    // the stars, the skills, the worlds of version 4 as they were, and what version 5 adds as a new player has it - Pip
    // too: met (pip2) is a mark of Season 2, which a save of version 4 cannot hold
    if (now.pip.met) expect(s.pip.met).toBe(false);
    // and the words said once (the cat's word of the boost, A5a): a save of version 4 has none, the piece's save has it said
    if (now.pip.met || now.pip.told) s.pip = now.pip;
    // the skills of Season 2 a save of version 4 cannot hold: as a new player has them (parents-code has them played)
    const fresh = defaultSave();
    for (const k of ['en_words', 'en_phrases', 'read']) { now.skills[k] = fresh.skills[k]; now.fixed[k] = fresh.fixed[k]; }
    expect(s).toEqual(now);
  });

  it.each(withSave)('the save of "%s" has done every friend the group does not play before it, and none it plays', (group) => {
    const { friends } = GROUPS[group];
    const s = JSON.parse(startSave(group));
    // a game not in order (its friends all in the world, src/game/in-order.ts) has the deer begun besides, and nothing else
    const out = NOT_IN_ORDER.includes(group);
    const quests = Object.fromEntries(Object.entries(s.worlds.fairy.quests).filter(([id, n]) => !(out && OUT_OF_ORDER[id] === n)));
    if (out) expect(Object.keys(quests).length).toBe(Object.keys(s.worlds.fairy.quests).length - Object.keys(OUT_OF_ORDER).length);
    const done = Object.keys(quests);
    for (const id of friends) expect(done).not.toContain(id);
    // the friends before the group's own in the order of the world, and every one of them finished
    for (const [id, n] of Object.entries(quests)) expect(n).toBe(QUESTS.find((q) => q.id === id).steps.length);
    // a save done in the order of the world (the first ones) has those and the next one in the world, and its group plays
    // its friends in that order; any other has them all (finale: the deer after the queen) - as NOT_IN_ORDER's
    const seen = shownCharacters(QUESTS, s.worlds.fairy.quests), ids = QUESTS.map((q) => q.id);
    const prefix = !out && done.every((id) => ids.indexOf(id) < done.length);
    if (prefix) {
      expect(seen).toEqual(ids.slice(0, Math.min(ids.length, done.length + 1)));
      expect(friends).toEqual(ids.slice(done.length, done.length + friends.length));
    } else expect(seen).toEqual(ids);
    // a save of the game of now: the first world does not move it on as a save from before the hidden parts
    expect(settleOldParts(structuredClone(s.worlds.fairy))).toBe(false);
    expect(s.played).toBe(true);
    // the skills count at least one task per step finished but the star search's (the check at the end of a walkthrough)
    const tasks = Object.values(s.skills).reduce((n, k) => n + k.tasks, 0);
    expect(tasks).toBeGreaterThanOrEqual(done.length * 3 - (done.includes('deer') ? 1 : 0));
  });

  it('the chains written out are the chains of the world', () => {
    expect(CHAINS).toEqual(Object.fromEntries(QUESTS.map((q) => [q.id, q.steps.length])));
  });

  it('the pieces play every friend once and every block at least once', () => {
    const friends = PIECES.flatMap((p) => GROUPS[p].friends);
    expect([...friends].sort()).toEqual([...FRIENDS].sort());
    const blocks = new Set(PIECES.flatMap((p) => GROUPS[p].blocks));
    expect([...BLOCKS].filter((b) => !blocks.has(b))).toEqual([]);
    for (const g of Object.values(GROUPS)) for (const b of g.blocks) expect(BLOCKS).toContain(b);
    // a piece's save has done exactly the friends of the pieces before it, and the shop the whole world
    expect(GROUPS.world1.save).toBeNull();
    expect(GROUPS.world1.friends).toEqual([]);
    expect(keys(JSON.parse(startSave('world1u')).worlds.fairy.quests)).toEqual([]);
    expect(keys(JSON.parse(startSave('world1b')).worlds.fairy.quests)).toEqual(keys(Object.fromEntries(GROUPS.world1u.friends.map((f) => [f, 1]))));
    // the cat's "go on" after a shard is pressed both ways, a way a piece
    expect([GROUPS.world1u.shard, GROUPS.world1b.shard]).toEqual(['during', 'after']);
    expect(keys(JSON.parse(startSave('world2')).worlds.fairy.quests)).toEqual(keys(Object.fromEntries([...GROUPS.world1u.friends, ...GROUPS.world1b.friends, ...Object.keys(OUT_OF_ORDER)].map((f) => [f, 1]))));
    expect(JSON.parse(startSave('shop')).worlds.fairy.final).toBe(true);
    expect(JSON.parse(startSave('finale')).worlds.fairy.final).toBe(false);
  });

  it('the blocks the whole walkthrough leaves out are each played by a piece; the build without ?debug is not one of them', () => {
    const inPieces = new Set(PIECES.flatMap((p) => GROUPS[p].blocks));
    expect(PIECES_ONLY.length).toBeGreaterThan(0);
    for (const b of PIECES_ONLY) {
      expect(BLOCKS).toContain(b);
      expect(inPieces.has(b), `${b} is left out of the whole walkthrough and played by no piece`).toBe(true);
    }
    expect(PIECES_ONLY).not.toContain('no-debug');
    // the puzzle's level 3 and the twins of level 4 are played in the piece of the puzzle (tools/shot.mjs)
    expect(GROUPS.tasks2.blocks).toContain('puzzle');
  });

  // the customer, 2026-12-05: «Один кусок» - a phone held upright is a tab of the browser, before the installation
  it('a phone held upright plays one piece: a new player\'s start screen, the introduction, the parents\' section; no other size plays it', () => {
    expect(UPRIGHT).toBe('mobile-portrait');
    expect(piecesOf(UPRIGHT)).toEqual(UPRIGHT_PIECES);
    expect(UPRIGHT_PIECES).toEqual(['portrait']);
    for (const size of ['mobile', 'desktop']) expect(piecesOf(size)).toBe(PIECES);
    expect(PIECES).not.toContain('portrait');
    expect(ALL_PIECES).toEqual([...PIECES, 'portrait']);
    expect(GROUPS.portrait).toMatchObject({ save: null, friends: [], blocks: ['story', 'intro', 'parents'] });
    expect(startSave('portrait')).toBe('');
  });

  it('what the parents\' section of the piece portrait shows for its block: more than five hard examples, answers of the save\'s shape, the helpers of the week', () => {
    const d = parentsData('2026-12-05');
    expect(d.hard.list.length).toBeGreaterThan(5);
    expect(d.hard).toEqual(GROUPS.finale.save().hard);
    for (const [skill, list] of Object.entries(d.answers)) {
      expect(list.length, skill).toBeGreaterThan(0);
      for (const a of list) expect(a).toEqual({ t: skill, ok: expect.any(Number), ms: expect.any(Number), d: '2026-12-05' });
      expect(list.some((a) => a.ok === 1) && list.some((a) => a.ok === 0), skill).toBe(true);
    }
    expect(Object.keys(d.helps)).toEqual(['2026-12-05']);
    for (const k of Object.keys(d.helps['2026-12-05'])) expect(['hint', 'owl', 'abacus']).toContain(k);
  });

  it('a new player\'s group has no save, and an unknown group is an error', () => {
    expect(startSave('world1')).toBe('');
    expect(startSave('tasks', { mute: true })).toBe('');
    expect(() => startSave('world4')).toThrow(/unknown group/);
  });
});

describe('tools/e2e-saves.mjs: the flower bed of the unicorn done (PLAY-49)', () => {
  it('is held by the key of the game, with flowers the bed can have', () => {
    expect(BED_MARK).toBe(GAME_BED_MARK);
    expect(BED_KEPT).toBeGreaterThan(0);
    expect(BED_KEPT).toBeLessThanOrEqual(BED_MAX);
  });
});

describe('tools/e2e-saves.mjs: the pieces of the reserve its save gives', () => {
  it('are the game\'s five (src/game/build/reserve-gifts.ts)', () => {
    expect(RESERVE_PIECES).toEqual([...RESERVE_SHAPES]);
  });
});

describe('the shard during the star search (tools/shot.mjs shardInSearch)', () => {
  const chains = QUESTS.map((q) => ({ id: q.id, chain: q.steps.length, last: q.steps.at(-1) }));

  it('the steps in the background are the game\'s own', () => {
    expect([...BACKGROUND_STEPS].sort()).toEqual(TASK_STEPS.filter((s) => !WORLD_TASKS.includes(s)).sort());
  });

  it('every piece that plays the deer has a chain to end again, and it ends in a task or a part', () => {
    const pieces = Object.keys(GROUPS).filter((id) => GROUPS[id].friends.includes('deer') && GROUPS[id].save);
    expect(pieces).toContain('finale');
    for (const id of pieces) {
      const got = shardChain(chains, JSON.parse(startSave(id)).worlds.fairy.quests, 'deer');
      expect(got, id).not.toBeNull();
      expect(got.part ? got.other.last === 'part' : !BACKGROUND_STEPS.includes(got.other.last), id).toBe(true);
    }
  });

  it('a chain that ends in the background is never taken for a task; nobody left - null, and the walkthrough fails', () => {
    const c = (id, last) => ({ id, chain: 1, last });
    const all = { a: 1, b: 1, c: 1 };
    for (const last of BACKGROUND_STEPS.filter((s) => s !== 'part')) expect(shardChain([c('a', last)], all, 'deer'), last).toBeNull();
    expect(shardChain([c('a', 'hide'), c('b', 'part'), c('c', 'tale')], all, 'deer')).toEqual({ other: c('c', 'tale'), part: false });
    expect(shardChain([c('a', 'hide'), c('b', 'part')], all, 'deer')).toEqual({ other: c('b', 'part'), part: true });
    expect(shardChain([c('b', 'part')], all, 'b')).toBeNull();
    expect(shardChain([c('b', 'part')], {}, 'deer')).toBeNull();
  });
});
