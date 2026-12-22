import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, loadSave, storeSave, worldState } from '../../core/save';
import { foundPets } from '../../game/pets';
import { cropsOf } from './harvest';
import { treatsOf } from './kitchen-rules';
import { growBeds, type BedState } from './plot-rules';
import { guestsOf } from './visitor-rules';
import { askDue, askOn, endAsk, takeAsk } from './ask-rules';
import { vushkoOf, vushkoVisit } from './vushko-rules';

/**
 * What she made at home stays (the lead's check before Вушко, 2026-12-21): the building of both plots, the beds, the store,
 * the treats, the guests, the pets found and Вушко's step - through a store and a load, a new day, and a save of the
 * version before moved up. Only the save's own functions and the place's rules: nothing of the scene.
 */
const KEY = 'amw-save';
function memoryStorage() {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); }, get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null };
}
let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('localStorage', storage); });
afterEach(() => { vi.unstubAllGlobals(); });

/** A game played at home: a house and a bed on the first plot, a bench on the second, crops, treats, guests, two pets. */
function played() {
  const s = defaultSave();
  s.played = true; s.stars = 140;
  s.pets = ['fawn', 'owlet'];
  s.worlds.fairy = { quests: {}, final: true, starsTaken: [], flags: { bed_seed: true }, pos: null } as never;
  const glade = worldState(s, 'glade') as unknown as Record<string, unknown>;
  Object.assign(glade, {
    build: { v: 1, w: 8, d: 8, h: 3, kinds: ['wall', 'door', 'bed'], cells: 'A0'.repeat(64) },
    edges: { '1,1,n': 'fence' },
    beds: { '3,7': { plant: 'carrot', steps: 1, day: '2026-12-20' }, '4,7': { plant: 'pumpkin', steps: 2, day: '2026-12-19' } },
    crops: { carrot: 2, sunflower: 1 }, first: { carrot: '2026-12-18' }, treats: 3,
    guests: ['rabbit', 'mouse'], flags: { bed_moved: true, said_glade_hello_1: true },
    north: { build: { v: 1, w: 8, d: 8, h: 3, kinds: ['bench'], cells: 'B0'.repeat(64) }, beds: {} },
    vushko: { step: 2, day: '2026-12-20' },
  });
  return s;
}
const gladeOf = (s: ReturnType<typeof defaultSave>) => s.worlds.glade as unknown as Record<string, unknown>;

describe('what she made at home stays', () => {
  it('through a store and a load: every field of the place as it was, the pets found', () => {
    const s = played(), before = JSON.parse(JSON.stringify(gladeOf(s)));
    storeSave(s);
    const back = loadSave();
    expect(gladeOf(back)).toEqual(before);
    expect(foundPets(back)).toEqual(foundPets(s));
    expect(back.stars).toBe(140);
  });
  it('a new day: the beds grow, Вушко comes a step nearer, nothing else changes; stored and loaded again, the same', () => {
    const s = played(), g = gladeOf(s), before = JSON.parse(JSON.stringify(g));
    expect(growBeds(g.beds as Record<string, BedState>, '2026-12-21')).toBe(true);
    expect(vushkoVisit(g, guestsOf(g).includes('rabbit'), '2026-12-21')).toEqual({ step: 3, moved: true });
    expect(cropsOf(g)).toEqual(before.crops);
    expect(treatsOf(g)).toBe(3);
    expect(g.build).toEqual(before.build); expect(g.north).toEqual(before.north); expect(g.guests).toEqual(before.guests);
    storeSave(s);
    const back = gladeOf(loadSave());
    expect(back).toEqual(JSON.parse(JSON.stringify(g)));
    expect(vushkoOf(back)).toEqual({ step: 3, day: '2026-12-21' });
  });
  it('Вушко\'s asks: the one that is hers and those done, through a store and a load and a later day', () => {
    const s = played(), g = gladeOf(s);
    g.vushko = { step: 4, day: '2026-12-15', gift: true, ask: { n: 1, day: '2026-12-16' } };
    expect(askDue(g, '2026-12-17')).toEqual({ kind: 'path', n: 3 });
    takeAsk(g, 2);
    storeSave(s);
    const back = gladeOf(loadSave());
    expect(back.vushko).toEqual({ step: 4, day: '2026-12-15', gift: true, ask: { n: 1, day: '2026-12-16', on: true, base: 2 } });
    vushkoVisit(back, true, '2027-01-09');                                // days missed: still hers
    expect(askOn(back)).toEqual({ kind: 'path', n: 3 });
    endAsk(back, '2027-01-09');
    const s2 = loadSave();
    s2.worlds.glade = back as never;
    storeSave(s2);
    expect(vushkoOf(gladeOf(loadSave()))!.ask).toEqual({ n: 2, day: '2027-01-09' });
    expect(loadSave().v).toBe(5);                                         // the format as it was
  });
  it('a damaged field of the asks in a stored save: his step and everything of hers stay', () => {
    const s = played(), g = gladeOf(s);
    g.vushko = { step: 4, day: '2026-12-15', gift: true, ask: { n: 'x', day: 7, on: true } };
    const before = JSON.parse(JSON.stringify(g));
    storeSave(s);
    const back = gladeOf(loadSave());
    expect(vushkoOf(back)).toEqual({ step: 4, day: '2026-12-15', gift: true });
    delete before.vushko; delete back.vushko;
    expect(back).toEqual(before);
  });
  it('a save of version 4 moved up: the place and the pets as they were', () => {
    const s = played(), before = JSON.parse(JSON.stringify(gladeOf(s)));
    const v4 = JSON.parse(JSON.stringify(s));
    for (const k of ['recent', 'pip', 'notes', 'words', 'shares', 'english']) delete v4[k];
    v4.v = 4;
    storage.setItem(KEY, JSON.stringify(v4));
    const back = loadSave();
    expect(back.v).toBe(5);
    expect(gladeOf(back)).toEqual(before);
    expect(foundPets(back)).toEqual(['fawn', 'owlet']);
  });
  it('a damaged save comes back from the save of the last launch, the place whole', () => {
    const s = played(), before = JSON.parse(JSON.stringify(gladeOf(s)));
    storeSave(s);
    loadSave();                                      // the launch: this text kept as the last one read
    storage.setItem(KEY, '{"v":5,');                 // broken as the tab fell
    expect(gladeOf(loadSave())).toEqual(before);
  });
});
