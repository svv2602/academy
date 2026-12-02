// @vitest-environment happy-dom
/**
 * "Give me what I ask" (Season 2, step 3, part A; LEARN-34): what Pip asks for lies out - more of it than he asks, never
 * more than five of a thing - and only that goes into his basket; the voice is the frame and the words apart, singular
 * for one; the hint has no line of the cat until rung 3 (R25): he says it again, the card of the ask, the next thing
 * pulses; the task is recorded to `en_phrases` and noted for counting.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { defaultSave } from '../../core/save';
import { setEnVoice } from '../../s2/types';
import { SUBJECT_OF } from '../../s2/subjects';
import type { Key } from '../../ui/strings';
import { alsoOf, createPlanner, sameness } from '../planner';
import { COLOURED, GIVE_COLOURS, GIVE_THINGS, MOST, MOST_OF_ONE, en_give, generate, giveClips, nounClip, type EnGiveSpec } from '../tasks/en_give';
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
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

const stage = () => document.getElementById('taskStage')!;
const things = () => [...stage().querySelectorAll<HTMLElement>('.give-row .give-it')];
const basket = () => stage().querySelector<HTMLElement>('.give-basket')!;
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
/** How many of the panel's things fit part `k` of the ask. */
const fitting = (s: EnGiveSpec, k: number) => s.body.items.filter((it) => it.word === s.body.word && (s.body.parts[k].colour === null || it.colour === s.body.parts[k].colour)).length;

describe('"give me what I ask" (en_give): the task', () => {
  it('trains the English phrases and is English; counting is noted besides, its level never moved', () => {
    expect(SKILL.en_give).toBe('en_phrases');
    expect(SUBJECT_OF.en_give).toBe('en');
    expect(alsoOf(generate(3, createRng('a')))).toBe('count');
  });

  it.each([1, 2, 3, 4, 5])('level %i: more of what is asked lies out than asked, never more than five of a thing nor nine in all', (level) => {
    for (let i = 0; i < 1000; i++) {
      const s = generate(level, createRng(`g${level}-${i}`));
      const where = `${level}/${i} ${JSON.stringify(s.body)}`;
      expect(GIVE_THINGS, where).toContain(s.body.word);
      expect(s.body.items.length, where).toBeLessThanOrEqual(MOST);
      const counts = new Map<string, number>();
      for (const it of s.body.items) counts.set(`${it.word}${it.colour}`, (counts.get(`${it.word}${it.colour}`) ?? 0) + 1);
      expect(Math.max(...counts.values()), where).toBeLessThanOrEqual(MOST_OF_ONE);
      s.body.parts.forEach((p, k) => expect(fitting(s, k), where).toBeGreaterThan(p.n));
      // the shape of each level
      const colours = s.body.parts.map((p) => p.colour);
      if (level <= 2) expect([s.body.parts.length, s.body.parts[0].n, colours[0], new Set(s.body.items.map((it) => it.word)).size], where).toEqual([1, 1, null, 3]);
      if (level === 3) { expect([s.body.parts.length, colours[0]], where).toEqual([1, null]); expect(s.body.parts[0].n, where).toBeGreaterThanOrEqual(2); }
      if (level >= 4) {
        expect(COLOURED, where).toContain(s.body.word);
        for (const c of colours) expect(GIVE_COLOURS, where).toContain(c);
        expect(s.body.parts.length, where).toBe(level === 4 ? 1 : 2);
        expect(new Set(colours).size, where).toBe(colours.length);
      }
      // the solution gives exactly what is asked
      const st = en_give.start(s), sol = en_give.solution(s, st);
      expect(sol.length, where).toBe(s.body.parts.reduce((a, p) => a + p.n, 0));
      const outs = sol.map((j) => en_give.answer(s, st, j));
      expect(outs.at(-1), where).toBe('right');
      expect(outs.slice(0, -1).every((o) => o === 'step'), where).toBe(true);
    }
  });

  it('the voice: "Give me…", the number, its colour, the thing - singular for one, plural for more (fish is its own plural); "and…" between two parts', () => {
    expect(giveClips('fish', [{ n: 1, colour: null }])).toEqual(['wb_give', 'wb_w_one', 'wb_w_fish']);
    expect(giveClips('shell', [{ n: 3, colour: null }])).toEqual(['wb_give', 'wb_w_three', 'wb_pl_shell']);
    expect(giveClips('fish', [{ n: 2, colour: null }])).toEqual(['wb_give', 'wb_w_two', 'wb_w_fish']);
    expect(giveClips('sweet', [{ n: 2, colour: 'red' }, { n: 1, colour: 'green' }])).toEqual(['wb_give', 'wb_w_two', 'wb_w_red', 'wb_pl_sweet', 'wb_and', 'wb_w_one', 'wb_w_green']);
    expect(nounClip('star', 1)).toBe('wb_w_star');
  });

  it('a thing not asked, or of the colour not asked, is a mistake; a thing given is no tap; the same ask is the same task', () => {
    const s = generate(5, createRng('m'));
    const st = en_give.start(s);
    const other = s.body.items.findIndex((it) => it.colour !== s.body.parts[0].colour && it.colour !== s.body.parts[1].colour);
    expect(en_give.answer(s, st, other)).toBe('wrong');
    const first = en_give.solution(s, st)[0];
    expect(en_give.answer(s, st, first)).not.toBe('wrong');
    expect(en_give.answer(s, st, first)).toBe('ignored');
    const again = generate(5, createRng('m'));
    expect(sameness(again)).toBe(sameness(s));
  });
});

describe('"give me what I ask" (en_give): on the panel', () => {
  it('asked on the screen in English, never by the cat; what was asked goes into the basket as a picture, the rest shakes and stays', async () => {
    const { hooks, heard } = listen();
    const s = generate(4, createRng('panel'));
    const done = showTask(s, hooks);
    expect(heard.prompts).toEqual([]);
    expect(heard.screens).toEqual([{ key: 'q_en_give', en: giveClips(s.body.word, s.body.parts) }]);
    const wrong = things().find((e) => e.dataset.word !== s.body.word || e.dataset.colour !== s.body.parts[0].colour)!;
    tap(wrong);
    expect(wrong.classList.contains('no')).toBe(true);
    expect(things()).toContain(wrong);
    vi.advanceTimersByTime(SHAKE_MS + 10);
    expect(basket().querySelectorAll('.give-pic').length).toBe(0);
    const right = () => things().filter((e) => e.dataset.word === s.body.word && e.dataset.colour === s.body.parts[0].colour);
    const n = s.body.parts[0].n, before = right().length;
    for (let i = 0; i < n; i++) tap(right()[0]);
    expect(right().length).toBe(before - n);
    expect(basket().querySelectorAll('.give-pic').length).toBe(n);
    expect(basket().querySelectorAll('button').length).toBe(0);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 1 });
  });

  it('the hint: rung 1 says the ask again and shows nothing, rung 2 the card of the ask, rung 3 "look at what glows" and the next thing pulses', async () => {
    const { hooks, heard } = listen();
    const s = generate(4, createRng('hint'));
    void showTask(s, hooks);
    const wrong = () => things().find((e) => e.dataset.word !== s.body.word)!;
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(said.at(-1)).toEqual(giveClips(s.body.word, s.body.parts));
    expect(stage().querySelector('.give-card, .pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    const card = stage().querySelector('.give-card')!;
    expect(card.querySelector('.give-dots')!.textContent).toBe('●'.repeat(s.body.parts[0].n));
    expect(card.querySelector('.give-spot')).not.toBeNull();
    // the thing on the card is drawn in the colour asked, not as itself (a red apple when yellow ones are asked)
    expect([...card.querySelectorAll<HTMLElement>('.give-pic')].map((e) => [e.dataset.word, e.dataset.colour]))
      .toEqual(s.body.parts.map((p) => [s.body.word, p.colour]));
    expect(stage().querySelector('.pulse')).toBeNull();
    tap(wrong()); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h3_show']);
    const lit = stage().querySelectorAll<HTMLElement>('.pulse');
    expect(lit.length).toBe(1);
    expect([lit[0].dataset.word, lit[0].dataset.colour]).toEqual([s.body.word, s.body.parts[0].colour]);
  });

  it('solved, the planner notes it for counting as well', async () => {
    const save = defaultSave(), planner = createPlanner(save), { hooks } = listen();
    const done = planner.runTask('en_give', 3, hooks, createRng('note'));
    cheatTask();
    vi.advanceTimersByTime(WON_MAX_MS);
    expect((await done).solved).toBe(true);
    expect(save.answers?.count?.at(-1)?.t).toBe('en_give');
    expect(save.recent.at(-1)).toBe('en');
  });
});
