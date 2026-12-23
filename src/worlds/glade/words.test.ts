import { describe, expect, it } from 'vitest';
import type { Game } from '../../game/context';
import { dayKey } from '../../game/playtime';
import { MORNING_S, firstMorning, gladeWords, type GladeWord } from './words';

/** The words over a queue of the game's speech that only records what was asked of it. */
function setup(save?: unknown, flags: Record<string, unknown> = {}, first: readonly GladeWord[] = []) {
  const asked: { key: string; then: (said: boolean) => void; still?: unknown }[] = [];
  let inside = false;
  const g = {
    ws: { flags }, persist: () => {}, save,
    speech: { later: (key: string, _hold: number, o: { then: (said: boolean) => void; still?: unknown }) => { asked.push({ key, then: o.then, still: o.still }); } },
  } as unknown as Game;
  return { words: gladeWords(g, () => inside, first), asked, flags: g.ws.flags, enter: () => { inside = true; }, leave: () => { inside = false; } };
}

describe('the words of the glade indoors', () => {
  it('waits for her to come out with a word asked for indoors', () => {
    const t = setup();
    t.enter();
    t.words.say('glade_hello_2');
    t.words.update();
    expect(t.asked).toHaveLength(0);
    expect(t.words.said('glade_hello_2')).toBe(true);
    t.leave();
    t.words.update();
    expect(t.asked.map((a) => a.key)).toEqual(['glade_hello_2']);
  });

  it('keeps a word the queue dropped as she came in, and asks for it again outside', () => {
    const t = setup();
    t.words.say('glade_hello_1');
    // one of the few that may wait: the queue may crowd it out, as every word of a moment
    expect(t.asked[0].still).toBeUndefined();
    t.enter();
    t.asked[0].then(false);
    t.leave();
    t.words.update();
    expect(t.asked.map((a) => a.key)).toEqual(['glade_hello_1', 'glade_hello_1']);
    t.asked[1].then(true);
    expect(t.flags.said_glade_hello_1).toBe(true);
  });
});

describe('the first morning of the game (the audit of 2026-12-15)', () => {
  const day = dayKey(new Date());
  it('says neither hello of the building: the road goes on to the Tree; another day asks again', () => {
    const morning = setup({ home: { day, first: true } });
    morning.words.say('glade_hello_1'); morning.words.say('glade_hello_2'); morning.words.say('glade_domino_intro');
    expect(morning.asked.map((a) => a.key)).toEqual(['glade_domino_intro']);
    expect(morning.flags.said_glade_hello_1).toBeUndefined();
    const later = setup({ home: { day: '2000-01-01', first: true } });
    later.words.say('glade_hello_1'); later.words.say('glade_hello_2');
    expect(later.asked.map((a) => a.key)).toEqual(['glade_hello_1', 'glade_hello_2']);
  });

  it('is the first day of a new game only: its mark, and that day', () => {
    expect(firstMorning({ home: { day, first: true } } as never)).toBe(true);
    expect(firstMorning({ home: { day } } as never)).toBe(false);
    expect(firstMorning({ home: { day: '2000-01-01', first: true } } as never)).toBe(false);
    expect(firstMorning({} as never)).toBe(false);
  });
});

describe('the morning on the glade (the audit of 2026-12-22)', () => {
  it('says two words of its own in the first seconds; the rest wait for the next visit', () => {
    const t = setup();
    for (const key of ['glade_domino_intro', 'glade_pet', 'glade_house_found', 'glade_guest_mouse'] as const) t.words.say(key);
    expect(t.asked.map((a) => a.key)).toEqual(['glade_domino_intro', 'glade_pet']);
    // held, not lost: nothing marks them said, and a guest's word, which nothing asks again, is kept in the save
    expect(t.words.said('glade_house_found')).toBe(true);
    expect(t.flags).toEqual({ held_glade_guest_mouse: true });
    t.words.update(MORNING_S);
    t.words.say('glade_house_found');
    expect(t.asked).toHaveLength(2);
  });
  it('answers what she does at any time, and says what was held over on the next visit', () => {
    const t = setup();
    t.words.say('glade_domino_intro'); t.words.say('glade_pet'); t.words.say('glade_first_piece');
    expect(t.asked.map((a) => a.key)).toEqual(['glade_domino_intro', 'glade_pet', 'glade_first_piece']);
    const next = setup(undefined, { held_glade_guest_mouse: true });
    expect(next.asked.map((a) => a.key)).toEqual(['glade_guest_mouse']);
    next.asked[0].then(true);
    expect(next.flags).toEqual({ said_glade_guest_mouse: true });
  });
  it('never puts off a word of Vushko\'s story, which takes a place of its own', () => {
    const full = setup();
    full.words.say('glade_domino_intro'); full.words.say('glade_pet');
    full.words.say('glade_vushko_2');
    expect(full.asked.at(-1)!.key).toBe('glade_vushko_2');
    const first = setup();
    first.words.say('glade_vushko_2'); first.words.say('glade_domino_intro'); first.words.say('glade_pet');
    expect(first.asked.map((a) => a.key)).toEqual(['glade_vushko_2', 'glade_domino_intro']);
  });
  it('is over after its seconds: a word then is said', () => {
    const t = setup();
    t.words.say('glade_domino_intro'); t.words.say('glade_pet');
    t.words.update(MORNING_S);
    t.words.say('glade_sprout');
    expect(t.asked.at(-1)!.key).toBe('glade_sprout');
  });
});

describe('the wicket of a new world (the audit of 2026-12-23)', () => {
  it('its word has a place among the two of the entry: the word held over and the lesser ones give way', () => {
    const t = setup(undefined, { held_glade_guest_mouse: true }, ['glade_hello_1', 'glade_reserve_open']);
    for (const key of ['glade_hello_2', 'glade_domino_intro'] as const) t.words.say(key);
    expect(t.asked.map((a) => a.key)).toEqual(['glade_hello_1', 'glade_reserve_open']);
    expect(t.flags.held_glade_guest_mouse).toBe(true);           // not lost: the next visit
  });
  it('it is a word of something that lasts: not crowded out of the queue; said once, a visit cut short asks again', () => {
    const t = setup(undefined, {}, ['glade_reserve_open']);
    expect((t.asked[0].still as () => boolean)()).toBe(true);
    t.asked[0].then(false);                                        // she left before it began
    expect(setup(undefined, t.flags, ['glade_reserve_open']).asked.map((a) => a.key)).toEqual(['glade_reserve_open']);
    const said = setup(undefined, { said_glade_reserve_open: true }, ['glade_reserve_open']);
    expect(said.asked).toEqual([]);
  });
  it('the glade gives it a place whenever the wicket stands', () => {
    const src = (import.meta.glob('./index.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['./index.ts'];
    expect(src).toMatch(/gladeWords\([^;]*toReserve \? \['glade_reserve_open'/);
  });
});
