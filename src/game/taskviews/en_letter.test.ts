// @vitest-environment happy-dom
/**
 * "The first letter" (Season 2, step 3, part A; LEARN-35): only words whose first letter sounds as written, each with its
 * picture and its "O — owl!"; two letters on level 1 of `en_read`, three above, never two alike to the ear; asked on
 * the screen in English; the hint says it again, then writes the word with its first letter outlined, then the right
 * letter pulses.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { setEnVoice } from '../../s2/types';
import { SUBJECT_OF } from '../../s2/subjects';
import { EN } from '../../s2/strings-en';
import { PICTURE } from '../../s2/pictures';
import type { Key } from '../../ui/strings';
import { alsoOf } from '../planner';
import { LETTER_WORDS, enLetterExample, firstLetter, generate, letterClip, lettersAt } from '../tasks/en_letter';
import type { ScreenAsk } from '../tasks/types';
import { SKILL, showTask, type TaskHooks } from './panel';
import { WON_MAX_MS } from './fly';
import { SHAKE_MS } from './flow';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const said: string[][] = [];
beforeEach(() => {
  vi.useFakeTimers(); document.body.innerHTML = MARKUP; said.length = 0;
  setEnVoice({ say: (id) => { said.push(typeof id === 'string' ? [id] : [...id]); return Promise.resolve(); }, has: () => true });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

const stage = () => document.getElementById('taskStage')!;
const letters = () => [...stage().querySelectorAll<HTMLElement>('.letter-it')];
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

describe('"the first letter" (en_letter): the words', () => {
  it('each has its picture, its word and its "O — owl!" recorded; none whose first letter is not heard as written', () => {
    for (const w of LETTER_WORDS) {
      expect(Object.hasOwn(PICTURE, w), w).toBe(true);
      expect(EN.has(`wb_w_${w}`), w).toBe(true);
      expect(EN.get(letterClip(w))?.text, w).toBe(`${firstLetter(w)} — ${w}!`);
    }
    for (const w of ['one', 'two', 'hedgehog', 'sheep', 'shell', 'ice_cream']) expect(LETTER_WORDS as readonly string[], w).not.toContain(w);
  });
});

describe('"the first letter" (en_letter): the task', () => {
  it('trains reading English and is English; nothing is noted besides', () => {
    expect(SKILL.en_letter).toBe('en_read');
    expect(SUBJECT_OF.en_letter).toBe('en');
    expect(alsoOf(generate(1, createRng('a')))).toBeNull();
  });

  it.each([1, 2, 3, 4, 5])('level %i: two letters on level 1, three above, the right one once, never C and K together', (level) => {
    for (let i = 0; i < 1000; i++) {
      const s = generate(level, createRng(`l${level}-${i}`)), where = `${level}/${i} ${JSON.stringify(s.body)}`;
      expect(s.body.letters, where).toHaveLength(lettersAt(level));
      expect(new Set(s.body.letters).size, where).toBe(s.body.letters.length);
      expect(s.body.letters[s.body.answer], where).toBe(firstLetter(s.body.word));
      expect(s.body.letters.includes('C') && s.body.letters.includes('K'), where).toBe(false);
      expect(s.screen, where).toEqual({ key: 'q_en_letter', en: ['wb_letter', `wb_w_${s.body.word}`] });
    }
  });
});

describe('"the first letter" (en_letter): on the panel', () => {
  it('asked on the screen in English, never by the cat; the letters capital and small; the right one says "O — owl!"', async () => {
    const { hooks, heard } = listen();
    const s = enLetterExample(2, 'owl', createRng('panel'));
    const done = showTask(s, hooks);
    expect(heard.prompts).toEqual([]);
    expect(heard.screens).toEqual([{ key: 'q_en_letter', en: ['wb_letter', 'wb_w_owl'] }]);
    expect(letters().map((e) => e.textContent)).toEqual(s.body.letters.map((l) => `${l}${l.toLowerCase()}`));
    tap(letters()[s.body.answer]);
    expect(said.at(-1)).toEqual(['wb_lw_owl']);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 0 });
  });

  it('the hint: rung 1 says it again and shows nothing; rung 2 the word under the picture, its first letter outlined; rung 3 the right letter pulses', async () => {
    const { hooks, heard } = listen();
    const s = enLetterExample(2, 'rabbit', createRng('hint'));
    void showTask(s, hooks);
    const wrong = () => letters().find((e, i) => i !== s.body.answer && !e.classList.contains('no'))!;
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(said.at(-1)).toEqual(['wb_letter', 'wb_w_rabbit']);
    expect(stage().querySelector('.letter-word, .pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(stage().querySelector('.letter-word')!.textContent).toBe('rabbit');
    expect(stage().querySelector('.letter-first')!.textContent).toBe('r');
    expect(stage().querySelector('.pulse')).toBeNull();
    expect(heard.hints).toEqual([]);
  });

  it('rung 3: "look at what glows", and the right letter pulses', async () => {
    const { hooks, heard } = listen();
    const s = enLetterExample(2, 'frog', createRng('three'));
    void showTask(s, hooks);
    const wrong = letters().find((_, i) => i !== s.body.answer)!;
    for (let k = 0; k < 3; k++) { tap(wrong); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50); }
    expect(heard.hints).toEqual(['h3_show']);
    expect([...stage().querySelectorAll('.pulse')]).toEqual([letters()[s.body.answer]]);
  });
});
