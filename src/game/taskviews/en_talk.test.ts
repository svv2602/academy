// @vitest-environment happy-dom
/**
 * "Answer the guest" (Season 2, step 3, part A; LEARN-37): Pip asks with his clip, the answers are cards with a picture
 * and English words, each with its own button to hear it (a hearing chooses nothing); one answer right; no question asks
 * her name. The hint: the question again; what it is about outlined (a greeting: the question written in the language
 * of the game), 👍 / 👎 by a yes / no, dots by a number; the right answer pulses.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { setEnVoice } from '../../s2/types';
import { SUBJECT_OF } from '../../s2/subjects';
import { EN } from '../../s2/strings-en';
import { setLang, type Key } from '../../ui/strings';
import { TALK, answersAt, enTalkExample, generate, pairsFor, type TalkId } from '../tasks/en_talk';
import type { ScreenAsk } from '../tasks/types';
import { SKILL, showTask, type TaskHooks } from './panel';
import { WON_MAX_MS } from './fly';
import { SHAKE_MS } from './flow';
import { ANSWER_PIC } from './en_talk';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const said: string[][] = [];
beforeEach(() => {
  vi.useFakeTimers(); document.body.innerHTML = MARKUP; said.length = 0;
  setEnVoice({ say: (id) => { said.push(typeof id === 'string' ? [id] : [...id]); return Promise.resolve(); }, has: () => true });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); setLang('uk'); });

const stage = () => document.getElementById('taskStage')!;
const all = (sel: string) => [...stage().querySelectorAll<HTMLElement>(sel)];
const tap = (e: Element) => { e.dispatchEvent(new PointerEvent('pointerdown')); };
function listen() {
  const heard = { prompts: [] as Key[], screens: [] as ScreenAsk[], hints: [] as Key[], wrong: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, screen: (a) => { heard.screens.push(a); },
    number: () => {}, good: () => {}, wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const IDS = Object.keys(TALK) as TalkId[];

describe('"answer the guest" (en_talk): the pairs', () => {
  it('each: its question and every answer recorded, every answer drawn; the right one is not among the wrong ones; never a question of her name', () => {
    for (const id of IDS) {
      const p = TALK[id];
      expect(EN.has(p.q), id).toBe(true);
      expect(EN.get(p.q)!.text, id).not.toMatch(/name/i);
      for (const a of [p.right, ...p.wrong]) {
        expect(EN.has(a.clip), `${id}: ${a.clip}`).toBe(true);
        expect(Object.hasOwn(ANSWER_PIC, a.clip), `${id}: ${a.clip} has no picture entry`).toBe(true);
      }
      expect(p.wrong.map((a) => a.clip), id).not.toContain(p.right.clip);
      expect(p.wrong.length, id).toBeGreaterThanOrEqual(2);
      if (p.about?.word) expect(EN.has(`wb_w_${p.about.word}`), id).toBe(true);
    }
  });

  it('every level has its questions of Pip', () => {
    for (const level of [1, 2, 3, 4, 5]) expect(pairsFor(level).length).toBeGreaterThanOrEqual(2);
  });
});

describe('"answer the guest" (en_talk): the task', () => {
  it('trains the English phrases and is English', () => {
    expect(SKILL.en_talk).toBe('en_phrases');
    expect(SUBJECT_OF.en_talk).toBe('en');
  });

  it.each([1, 2, 3, 4, 5])('level %i: a question of its level or below, two answers to level 3 and three above, the right one once', (level) => {
    for (let i = 0; i < 300; i++) {
      const s = generate(level, createRng(`t${level}-${i}`)), p = TALK[s.body.pair];
      expect(p.level).toBeLessThanOrEqual(Math.max(1, level));
      expect(s.body.options).toHaveLength(answersAt(level));
      expect(s.body.options.filter((a) => a.clip === p.right.clip)).toHaveLength(1);
      expect(s.body.options[s.body.answer]).toBe(p.right);
      expect(s.screen).toEqual({ key: 'q_en_talk', en: [p.q] });
    }
  });
});

describe('"answer the guest" (en_talk): on the panel', () => {
  it('asked by his clip on the screen; hearing an answer chooses nothing; a tap on the card does, and the book reads it', async () => {
    const { hooks, heard } = listen();
    const s = enTalkExample(4, 'many_stars', createRng('panel'));
    const done = showTask(s, hooks);
    expect(heard.prompts).toEqual([]);
    expect(heard.screens).toEqual([{ key: 'q_en_talk', en: ['talk_stars'] }]);
    expect(all('.talk-about .en-pic')).toHaveLength(3);
    const cards = all('.talk-card'), hear = all('.talk-hear');
    expect(cards.map((c) => c.querySelector('.talk-words')!.textContent)).toEqual(s.body.options.map((a) => EN.get(a.clip)!.text));
    for (const h of hear) tap(h);
    expect(said).toEqual(s.body.options.map((a) => [a.clip]));
    expect(heard.wrong).toBe(0);
    expect(all('.yes, .no')).toEqual([]);
    tap(cards[s.body.answer]);
    expect(said.at(-1)).toEqual(['wb_w_three']);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 0 });
  });

  it('the hint: rung 1 asks again and shows nothing; rung 2 outlines what it is about, 👍 / 👎 by yes and no; rung 3 the right answer pulses', async () => {
    const { hooks, heard } = listen();
    const s = enTalkExample(3, 'fish_no', createRng('hint'));
    void showTask(s, hooks);
    const wrong = () => all('.talk-card').find((_, i) => i !== s.body.answer)!;
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(said.at(-1)).toEqual(['talk_fish']);
    expect(stage().querySelector('.talk-mark, .outline, .pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(stage().querySelector('.talk-about')!.classList.contains('outline')).toBe(true);
    const marks = all('.talk-card').map((c) => c.querySelector('.talk-mark')?.textContent ?? '');
    expect(marks).toEqual(s.body.options.map((a) => (a.means === 'yes' ? '👍' : a.means === 'no' ? '👎' : '')));
    expect(stage().querySelector('.pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h3_show']);
    expect(all('.pulse')).toEqual([all('.talk-card')[s.body.answer]]);
  });

  it('rung 2 of a greeting writes the question in the language of the game; of a number, the dots', async () => {
    setLang('ru');
    const { hooks } = listen();
    void showTask(enTalkExample(1, 'hello', createRng('g')), hooks);
    const w = () => all('.talk-card').find((c) => c.dataset.clip !== 'wb_w_hello')!;
    tap(w()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    tap(w()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(stage().querySelector('.talk-q')!.textContent).toBe('Привет!');
    document.body.innerHTML = MARKUP;
    const s = enTalkExample(4, 'many_stars', createRng('n'));
    void showTask(s, hooks);
    const n = () => all('.talk-card').find((_, i) => i !== s.body.answer)!;
    tap(n()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    tap(n()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(all('.talk-dots').map((d) => d.textContent!.length).sort()).toEqual(s.body.options.map((a) => (a.means as { n: number }).n).sort());
  });
});
