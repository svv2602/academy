import { describe, expect, it } from 'vitest';
import type { Game } from '../../game/context';
import { gladeWords } from './words';

/** The words over a queue of the game's speech that only records what was asked of it. */
function setup() {
  const asked: { key: string; then: (said: boolean) => void; still?: unknown }[] = [];
  let inside = false;
  const g = {
    ws: { flags: {} as Record<string, unknown> }, persist: () => {},
    speech: { later: (key: string, _hold: number, o: { then: (said: boolean) => void; still?: unknown }) => { asked.push({ key, then: o.then, still: o.still }); } },
  } as unknown as Game;
  return { words: gladeWords(g, () => inside), asked, flags: g.ws.flags, enter: () => { inside = true; }, leave: () => { inside = false; } };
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
