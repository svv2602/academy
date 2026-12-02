// @vitest-environment happy-dom
/**
 * "A word under a picture" (Season 2, step 3, part A; LEARN-36): levels 3-5 of reading English - read the word and find
 * its picture, name the picture by a word, put the word together from tiles (one more than its letters). The choices are
 * of one kind; the word is not said before the answer, the book says it after; a tile tapped too early is a mistake and
 * stays usable. The hint: the letters lit one by one, then the word said and the first letters outlined (in "build" the
 * word faint in its places), then the right choice or the next tile pulses.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { setEnVoice, type WordId } from '../../s2/types';
import { SUBJECT_OF } from '../../s2/subjects';
import { EN } from '../../s2/strings-en';
import { PICTURE } from '../../s2/pictures';
import type { Key } from '../../ui/strings';
import { kindOf } from '../tasks/en_tap';
import { BUILD, READ_3, READ_4, en_word, enWordExample, generate, modeAt, wordsAt } from '../tasks/en_word';
import type { ScreenAsk } from '../tasks/types';
import { SKILL, showTask, type TaskHooks } from './panel';
import { WON_MAX_MS } from './fly';
import { SHAKE_MS } from './flow';
import { LETTER_MS } from './en_word';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const said: string[][] = [];
beforeEach(() => {
  vi.useFakeTimers(); document.body.innerHTML = MARKUP; said.length = 0;
  setEnVoice({ say: (id) => { said.push(typeof id === 'string' ? [id] : [...id]); return Promise.resolve(); }, has: () => true });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

const stage = () => document.getElementById('taskStage')!;
const all = (sel: string) => [...stage().querySelectorAll<HTMLElement>(sel)];
const tap = (e: Element) => { e.dispatchEvent(new PointerEvent('pointerdown')); };
function listen() {
  const heard = { prompts: [] as Key[], screens: [] as ScreenAsk[], hints: [] as Key[] };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, screen: (a) => { heard.screens.push(a); },
    number: () => {}, good: () => {}, wrong: quick, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}

describe('"a word under a picture" (en_word): the words', () => {
  it('every word read or put together has its picture and its recorded word; level 3 short ones, level 5 three to five letters', () => {
    for (const w of READ_4) {
      expect(Object.hasOwn(PICTURE, w), w).toBe(true);
      expect(EN.has(`wb_w_${w}`), w).toBe(true);
      expect(kindOf(w), w).not.toBeNull();
      expect(w, w).toMatch(/^[a-z]+$/);
    }
    for (const w of READ_3) expect(w.length, w).toBeLessThanOrEqual(4);
    for (const w of BUILD) expect([w.length >= 3, w.length <= 5], w).toEqual([true, true]);
    expect([modeAt(1), modeAt(3), modeAt(4), modeAt(5)]).toEqual(['read', 'read', 'name', 'build']);
  });
});

describe('"a word under a picture" (en_word): the task', () => {
  it('trains reading English and is English', () => {
    expect(SKILL.en_word).toBe('en_read');
    expect(SUBJECT_OF.en_word).toBe('en');
  });

  it.each([3, 4, 5])('level %i: a word of its level; three choices of one kind with the right one once, or the tiles of its letters and one more', (level) => {
    for (let i = 0; i < 1000; i++) {
      const s = generate(level, createRng(`w${level}-${i}`)), b = s.body, where = `${level}/${i} ${JSON.stringify(b)}`;
      expect(wordsAt(level) as readonly WordId[], where).toContain(b.word);
      expect(s.screen.en, where).not.toContain(`wb_w_${b.word}`);
      if (b.mode === 'build') {
        expect(b.tiles, where).toHaveLength(b.word.length + 1);
        const extra = [...b.tiles];
        for (const l of b.word) extra.splice(extra.indexOf(l), 1);
        expect(extra, where).toHaveLength(1);
        expect(b.word, where).not.toContain(extra[0]);
        // solved by the tiles of the solution, each a step but the last
        const st = en_word.start(s), sol = en_word.solution(s, st);
        const outs = sol.map((t) => en_word.answer(s, st, t));
        expect(outs.at(-1), where).toBe('right');
        expect(outs.slice(0, -1).every((o) => o === 'step'), where).toBe(true);
      } else {
        expect(b.options, where).toHaveLength(3);
        expect(new Set(b.options).size, where).toBe(3);
        expect(new Set(b.options.map(kindOf)).size, where).toBe(1);
        expect(b.options[b.answer], where).toBe(b.word);
        if (b.mode === 'name') for (const o of b.options) expect(READ_4 as readonly WordId[], where).toContain(o);
      }
    }
  });

  it('"build": a letter out of turn is a mistake that uses nothing; a tile used is no tap', () => {
    const s = enWordExample(5, 'frog', createRng('b'));
    const st = en_word.start(s);
    const at = (l: string) => s.body.tiles.indexOf(l);
    expect(en_word.answer(s, st, at('o'))).toBe('wrong');
    expect(st).toEqual({ next: 0, used: [] });
    expect(en_word.answer(s, st, at('f'))).toBe('step');
    expect(en_word.answer(s, st, at('f'))).toBe('ignored');
    expect(en_word.answer(s, st, at('r'))).toBe('step');
    expect(en_word.answer(s, st, at('o'))).toBe('step');
    expect(en_word.answer(s, st, at('g'))).toBe('right');
  });
});

describe('"a word under a picture" (en_word): on the panel', () => {
  it('"read": the word written, never said before the answer; the button says the frame; found, the book says the word', async () => {
    const { hooks, heard } = listen();
    const s = enWordExample(3, 'fox', createRng('read'));
    const done = showTask(s, hooks);
    expect(heard.prompts).toEqual([]);
    expect(heard.screens).toEqual([{ key: 'q_en_word_read', en: ['wb_read'] }]);
    expect(stage().querySelector('.word-written')!.textContent).toBe('fox');
    tap(stage().querySelector('.en-again')!);
    expect(said).toEqual([['wb_read']]);
    tap(all('.en-pic')[s.body.answer]);
    expect(said.at(-1)).toEqual(['wb_w_fox']);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 0 });
  });

  it('"name": the picture and three words written; the right word chosen', async () => {
    const { hooks } = listen();
    const s = enWordExample(4, 'cake', createRng('name'));
    const done = showTask(s, hooks);
    expect(all('.word-opt').map((e) => e.textContent)).toEqual(s.body.options);
    tap(all('.word-opt')[s.body.answer]);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 0 });
  });

  it('"build": a tile tapped too early shakes and stays; in turn the letters go to their places and the word is made', async () => {
    const { hooks } = listen();
    const s = enWordExample(5, 'frog', createRng('build'));
    const done = showTask(s, hooks);
    const tile = (l: string) => all('.word-tile').find((t) => t.dataset.letter === l)!;
    tap(tile('g'));
    vi.advanceTimersByTime(SHAKE_MS + 50);
    expect(tile('g')).toBeDefined();
    expect(tile('g').classList.contains('no')).toBe(false);
    for (const l of 'frog') tap(tile(l));
    expect(all('.word-slot.set').map((e) => e.textContent).join('')).toBe('frog');
    expect(all('.word-tile')).toHaveLength(1);
    expect(said.at(-1)).toEqual(['wb_w_frog']);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 1 });
  });

  it('the hint of "read": rung 1 lights the letters one by one and says nothing; rung 2 says the word and outlines its first letter; rung 3 the right picture pulses', async () => {
    const { hooks, heard } = listen();
    const s = enWordExample(3, 'crab', createRng('hint'));
    void showTask(s, hooks);
    const wrong = () => all('.en-pic').find((_, i) => i !== s.body.answer)!;
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(all('.wl.lit')).toHaveLength(1);
    expect(said).toEqual([]);
    expect(stage().querySelector('.first, .pulse')).toBeNull();
    await vi.advanceTimersByTimeAsync(LETTER_MS * 5);
    expect(all('.wl.lit')).toHaveLength(0);
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(said).toEqual([['wb_w_crab']]);
    expect(all('.wl.first').map((e) => e.textContent)).toEqual(['c']);
    expect(stage().querySelector('.pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h3_show']);
    expect(all('.pulse')).toEqual([all('.en-pic')[s.body.answer]]);
  });

  it('the hint of "build": rung 2 the word faint in the places not filled; rung 3 the next tile pulses', async () => {
    const { hooks } = listen();
    const s = enWordExample(5, 'cake', createRng('hint5'));
    void showTask(s, hooks);
    const tile = (l: string) => all('.word-tile').find((t) => t.dataset.letter === l)!;
    tap(tile('c'));
    const wrong = () => all('.word-tile').find((t) => t.dataset.letter !== 'a')!;
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(all('.word-slot').map((p) => p.dataset.ghost ?? '').join('')).toBe('ake');
    expect(stage().querySelector('.pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(all('.pulse')).toEqual([tile('a')]);
  });
});
