// @vitest-environment happy-dom
/**
 * "Read it to the guest" (Season 2, step 3, part A; LEARN-38): the sign is Ukrainian whatever the language of the game,
 * its pictures have one right one; the cat asks it, Pip says its word in English once it is shown; the hint is the note's
 * (the words lit, then the key words after "read it again, slowly", then "look at what glows"); recorded to `read`,
 * noted for the English words.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { defaultSave } from '../../core/save';
import { setEnVoice, WORDS } from '../../s2/types';
import { SUBJECT_OF } from '../../s2/subjects';
import { TELLS, TELL_IDS, type TellId } from '../../s2/tells';
import { EN } from '../../s2/strings-en';
import { PICTURE, type Picture } from '../../s2/pictures';
import { setLang, type Key } from '../../ui/strings';
import { alsoOf, createPlanner } from '../planner';
import { generate, picturesAt, tellExample, tellsFor } from '../tasks/tell';
import type { ScreenAsk } from '../tasks/types';
import { SKILL, cheatTask, showTask, type TaskHooks } from './panel';
import { WON_MAX_MS } from './fly';
import { SHAKE_MS } from './flow';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const said: string[][] = [];
beforeEach(() => {
  vi.useFakeTimers(); document.body.innerHTML = MARKUP; said.length = 0;
  setEnVoice({ say: (id) => { said.push(typeof id === 'string' ? [id] : [...id]); return Promise.resolve(); }, has: () => true });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); setLang('uk'); });

const stage = () => document.getElementById('taskStage')!;
const pics = () => [...stage().querySelectorAll<HTMLElement>('.tell-pic')];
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
const emoji = (w: string) => ((PICTURE as Readonly<Record<string, Picture>>)[w] as { emoji?: string } | undefined)?.emoji;

describe('the signs (src/s2/tells.ts)', () => {
  it('each: a word of the book Pip can say, its phrase recorded; the key words are words of the sign; the right picture once, the wrong ones different', () => {
    for (const id of TELL_IDS) {
      const d = TELLS[id];
      expect(WORDS, id).toContain(d.word);
      expect(EN.has(`wb_p_${d.word}`), id).toBe(true);
      for (const k of d.key) expect(d.uk.split(/[\s,]+/), `${id}: ${k}`).toContain(k);
      expect(new Set([d.right, ...d.wrong]).size, id).toBe(1 + d.wrong.length);
      expect(d.wrong.length, id).toBeGreaterThanOrEqual(3);
      expect(d.uk, id).not.toMatch(/\d/);                 // numbers in words, as in every note
      expect(d.ru.trim(), id).not.toBe('');
      // a sign of one word is its own picture
      if (d.level <= 2) expect(d.right, id).toBe(emoji(d.word));
    }
  });

  it('every level and every world of Pip\'s requests of step 3 has its signs', () => {
    for (const level of [1, 2, 3, 4, 5]) expect(tellsFor(level).length).toBeGreaterThanOrEqual(5);
    for (const world of ['sea', 'sweet', 'sky']) expect(tellsFor(5, world).length).toBeGreaterThanOrEqual(3);
  });
});

describe('"read it to the guest" (tell): the task', () => {
  it('trains reading and is reading; the English words are noted besides', () => {
    expect(SKILL.tell).toBe('read');
    expect(SUBJECT_OF.tell).toBe('read');
    expect(alsoOf(generate(2, createRng('a')))).toBe('en_words');
  });

  it.each([1, 2, 3, 4, 5])('level %i: a sign of its level or below, 3 pictures on level 1 and 4 above, the right one among them once', (level) => {
    for (let i = 0; i < 1000; i++) {
      const s = generate(level, createRng(`t${level}-${i}`));
      const d = TELLS[s.body.id as TellId];
      expect(d.level).toBeLessThanOrEqual(Math.max(1, level));
      expect(s.body.options).toHaveLength(picturesAt(level));
      expect(s.body.options.filter((o) => o === d.right)).toHaveLength(1);
      expect(s.body.options[s.body.answer]).toBe(d.right);
      expect(s.prompt).toBe('q_tell');
    }
  });
});

describe('"read it to the guest" (tell): on the panel', () => {
  it('the sign is Ukrainian, with the Russian game a small caption under it; the cat asks; Pip says the word and thanks her, the panel ending as ever', async () => {
    setLang('ru');
    const { hooks, heard } = listen();
    const s = tellExample(3, 'tell_crab_lives', createRng('ru'));
    const done = showTask(s, hooks);
    expect(heard.prompts).toEqual(['q_tell']);
    expect(heard.screens).toEqual([]);
    expect(stage().querySelector('.tell-read')!.textContent).toBe('Тут живе краб');
    expect(stage().querySelector('.tell-ru')!.textContent).toBe('Здесь живёт краб');
    tap(pics()[s.body.answer]);
    expect(said.at(-1)).toEqual(['wb_p_crab', 'pip_tell_thanks']);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 0 });
  });

  it('the hint: rung 1 lights the words one by one and says nothing; rung 2 "read it again, slowly" and the key words; rung 3 "look at what glows" and the right picture pulses', async () => {
    const { hooks, heard } = listen();
    const s = tellExample(4, 'tell_two_fish', createRng('hint'));
    void showTask(s, hooks);
    const wrong = () => pics().find((_, i) => i !== s.body.answer)!;
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual([]);
    expect(stage().querySelectorAll('.tell-w.lit')).toHaveLength(1);
    expect(stage().querySelector('.key, .pulse')).toBeNull();
    await vi.advanceTimersByTimeAsync(5000);
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h2_note']);
    expect([...stage().querySelectorAll('.tell-w.key')].map((e) => e.textContent)).toEqual(['Дві', 'рибки', 'один', 'краб']);
    expect(stage().querySelector('.pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h2_note', 'h3_show']);
    expect([...stage().querySelectorAll('.pulse')]).toEqual([pics()[s.body.answer]]);
  });

  it('solved, the planner notes it for the English words as well', async () => {
    const save = defaultSave(), planner = createPlanner(save), { hooks } = listen();
    const done = planner.runTask('tell', 2, hooks, createRng('note'));
    cheatTask();
    vi.advanceTimersByTime(WON_MAX_MS);
    expect((await done).solved).toBe(true);
    expect(save.answers?.en_words?.at(-1)?.t).toBe('tell');
    expect(save.recent.at(-1)).toBe('read');
  });
});
