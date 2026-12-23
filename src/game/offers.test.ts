/**
 * The guard of the offers the game makes by itself (./offers.ts): the rule, the window counted in game time, and that a
 * word the guard holds is not lost - whatever marks it as told is set only when it really starts (the lead's word of
 * 2026-12-15: «придержанное нельзя терять»).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OFFER_WINDOW_S } from '../core/tuning';
import { clearLater, laterLog, sayLater, tickLater, waitingLines } from '../core/voice';
import { defaultSave, defaultWorld } from '../core/save';
import { mayOffer, offers } from './offers';

const calm = { since: OFFER_WINDOW_S, finale: true, busy: false };

describe('the rule (mayOffer)', () => {
  it('a card or a calling word: only after the finale, in a free window, with nothing on', () => {
    for (const kind of ['card', 'word'] as const) {
      expect(mayOffer(kind, calm)).toBe(true);
      expect(mayOffer(kind, { ...calm, finale: false }), `${kind} before the finale`).toBe(false);
      expect(mayOffer(kind, { ...calm, since: OFFER_WINDOW_S - 1 }), `${kind} inside the window`).toBe(false);
      expect(mayOffer(kind, { ...calm, busy: true }), `${kind} while a scene is on`).toBe(false);
    }
  });
  it('a word of the world: silent before the finale, no window; a gift she earned: always (it waits for a calm screen itself)', () => {
    expect(mayOffer('world', { ...calm, finale: false })).toBe(false);
    expect(mayOffer('world', { ...calm, since: 0 })).toBe(true);
    for (const s of [calm, { ...calm, finale: false, since: 0, busy: true }]) expect(mayOffer('gift', s)).toBe(true);
  });
});

describe('the word of the way on (path)', () => {
  it('waits for no window, only for the finale and the end of a scene; while it is due no card and no word goes', () => {
    expect(mayOffer('path', { ...calm, since: 0, path: true })).toBe(true);
    expect(mayOffer('path', { ...calm, finale: false })).toBe(false);
    expect(mayOffer('path', { ...calm, busy: true })).toBe(false);
    for (const kind of ['card', 'word'] as const) expect(mayOffer(kind, { ...calm, path: true }), kind).toBe(false);
    for (const kind of ['world', 'gift'] as const) expect(mayOffer(kind, { ...calm, path: true }), kind).toBe(true);
  });
});

describe('the guard in the game: the window is game time, one offer takes it', () => {
  const save = defaultSave();
  let busy = false;
  beforeEach(() => {
    save.worlds.fairy = { ...defaultWorld(), final: true }; busy = false;
    offers.on = true; offers.reset(); offers.read({ save: () => save, busy: () => busy });
  });
  afterEach(() => { offers.on = true; });

  it('one offer a window: after it nothing comes until OFFER_WINDOW_S of play have passed; a pause is not counted', () => {
    expect(offers.may('card')).toBe(true);
    offers.took('card');
    expect([offers.may('card'), offers.may('word')]).toEqual([false, false]);
    offers.tick(OFFER_WINDOW_S - 1, true);
    offers.tick(500, false);            // paused, a menu, a hidden page: not counted
    expect(offers.may('word')).toBe(false);
    offers.tick(1, true);
    expect(offers.may('word')).toBe(true);
  });
  it('the word of the way on takes the window: the others come after it', () => {
    offers.took('path');
    expect([offers.may('path'), offers.may('card'), offers.may('word')]).toEqual([true, false, false]);
  });
  it('a word of the world takes no window; a gift does, and is never refused', () => {
    offers.took('world');
    expect(offers.may('card')).toBe(true);
    offers.took('gift');
    expect(offers.may('card')).toBe(false);
    expect(offers.may('gift')).toBe(true);
  });
  it('none before the first world\'s finale, none while a scene is on', () => {
    save.worlds.fairy.final = false;
    expect([offers.may('card'), offers.may('word'), offers.may('world'), offers.may('gift')]).toEqual([false, false, false, true]);
    save.worlds.fairy.final = true; busy = true;
    expect(offers.may('card')).toBe(false);
  });
  it('under ?debug (off) it lets everything through', () => {
    save.worlds.fairy.final = false; offers.on = false;
    expect(offers.may('card')).toBe(true);
  });
});

describe('a word the guard holds is not lost', () => {
  let allowed = false;
  const told: string[] = [];
  beforeEach(() => { clearLater(); allowed = false; told.length = 0; laterLog.said.length = 0; });
  const ask = (id: string, life = Infinity) => sayLater({ id, life, may: () => allowed, start: () => { told.push(`start ${id}`); }, then: (said) => { if (said) told.push(`marked ${id}`); } });
  const run = (s: number) => { for (let i = 0; i < s * 10; i++) tickLater(0.1, true); };

  it('waits in the queue marked by nothing; said and marked once, when the guard lets it', () => {
    ask('regrow_hi');
    run(30);
    expect(told).toEqual([]);
    expect(waitingLines()).toEqual(['regrow_hi']);
    allowed = true;
    run(30);
    expect(told).toEqual(['marked regrow_hi', 'start regrow_hi']);
    expect(waitingLines()).toEqual([]);
  });
  it('a word that may goes before an older one that may not', () => {
    ask('first'); allowed = false;
    sayLater({ id: 'second', may: () => true, start: () => { told.push('start second'); } });
    run(30);
    expect(told).toEqual(['start second']);
    expect(waitingLines()).toEqual(['first']);
  });
  it('a word that waited its whole life is dropped unmarked, and may be asked again', () => {
    ask('mystery_day', 5);
    run(10);
    expect(told).toEqual([]);
    expect(waitingLines()).toEqual([]);
    allowed = true; ask('mystery_day', 5); run(10);
    expect(told).toEqual(['marked mystery_day', 'start mystery_day']);
  });
});

describe('on the road to what has just opened (./arch.ts roadOn)', () => {
  it('a card, a calling word, a gift and a request wait; the word of the way and the world\'s own do not', () => {
    for (const kind of ['card', 'word', 'gift', 'ask'] as const) {
      expect(mayOffer(kind, { ...calm, road: true }), kind).toBe(false);
      expect(mayOffer(kind, { ...calm, road: false }), kind).toBe(true);
    }
    for (const kind of ['path', 'world'] as const) expect(mayOffer(kind, { ...calm, road: true }), kind).toBe(true);
  });
  it('a request asked at a talk needs no window and takes none', () => {
    expect(mayOffer('ask', { ...calm, since: 0, busy: true })).toBe(true);
    offers.on = true; offers.reset(); offers.took('ask');
    expect(offers.state().since).toBe(OFFER_WINDOW_S);
    offers.reset();
  });
  it('the owlet and Imbir do not offer their hide-and-seek on it', () => {
    const src = import.meta.glob(['../worlds/forest/owlet-play.ts', '../worlds/sweet/hide-play.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(src)).toHaveLength(2);
    for (const [file, s] of Object.entries(src)) expect(s, file).toMatch(/const offerDue = .*offers\.may\('ask'\);/);
  });
  it('the frame reads the road of the place she is in', () => {
    const loop = (import.meta.glob('./loop.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['./loop.ts'];
    expect(loop).toContain('road: () => roadOn(g.save, g.worldId)');
  });
});
