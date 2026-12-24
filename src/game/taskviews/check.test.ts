// @vitest-environment happy-dom
/**
 * «Перевір мене!» on the panel (./check.ts): the cat's number on its card and the two buttons; his mistake mended, his
 * right answer confirmed, either pressed amiss - a mistake with the task's own true hint; his thanks heard to the end.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../../core/util';
import type { Spoken } from '../../core/audio';
import type { SpokenKey } from '../../ui/strings';
import { catCheckOf } from '../cat-check';
import { generate } from '../tasks/index';
import type { AddSpec } from '../tasks/add';
import type { SubSpec } from '../tasks/sub';
import { THANKS_MAX, answerOf, cheatTask, showTask, type TaskHooks, type TaskResult } from './panel';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

const $ = (s: string) => document.querySelector<HTMLElement>(s);
const opts = () => [...document.querySelectorAll<HTMLElement>('#taskOpts .opt')];
const press = (e: HTMLElement | null | undefined) => { e!.dispatchEvent(new PointerEvent('pointerdown')); };
const number = (v: number) => opts().find((b) => b.textContent === String(v));
const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);

function open(type: 'add' | 'sub', level: number, how: 'right' | 'wrong', thanksMs = 0, extra: Partial<TaskHooks> = {}) {
  const spec = generate(type, level, mulberry32(7)) as AddSpec | SubSpec;
  spec.check = catCheckOf(spec, mulberry32(3), how);
  const said: string[] = [], hints: SpokenKey[] = [];
  let tried = 0, res: TaskResult | null = null;
  const hooks: TaskHooks = {
    face: '🦊', prompt: () => { said.push('prompt'); }, number: () => {}, good: () => {},
    wrong: () => { tried++; return Promise.resolve() as Spoken; },
    hint: (k) => { hints.push(k); return Promise.resolve() as Spoken; },
    cat: (k, thanks) => { said.push(k); return (thanks ? new Promise<void>((r) => { setTimeout(r, thanksMs); }) : Promise.resolve()) as Spoken; },
    ...extra,
  };
  void showTask(spec, hooks).then((r) => { res = r; });
  return { spec, check: spec.check, answer: spec.body.answer, said, hints, tried: () => tried, res: () => res };
}

for (const type of ['add', 'sub'] as const) for (const level of [1, 3, 5]) {
  describe(`${type}, level ${level}`, () => {
    it('the cat asks himself, whoever gives the task: his face, his line, his number, two buttons', () => {
      const t = open(type, level, 'wrong');
      expect($('#taskFace')!.dataset.face).toBe('🐱');
      expect(t.said).toEqual([t.check.ask]);
      expect($('.claim')!.textContent).toBe(String(t.check.claim));
      expect(opts().map((b) => b.className)).toEqual(['opt ck ck-yes', 'opt ck ck-fix']);
      expect($('.sign.q')).toBeNull();
    });

    // (a wide emoji - Android's, the runner's - had "= 9" parted by a line: "=" at the end of one, the card below)
    it('his number and its "=" are one piece in the row of the show, one "=" only', () => {
      open(type, level, 'wrong');
      const row = $('.claim')!.parentElement!, signs = [...document.querySelectorAll('#taskStage .sign')].filter((e) => e.textContent === '=');
      expect(row.className).toBe('claim-row'); expect($('#taskStage')!.contains(row)).toBe(true);
      expect(signs).toEqual([$('.claim')!.previousElementSibling]);
    });

    it('his mistake mended: his number off, the right one chosen, his thanks, a clean solve', async () => {
      const t = open(type, level, 'wrong');
      press($('.ck-fix'));
      expect($('.claim')!.classList.contains('off')).toBe(true);
      expect(t.said.at(-1)).toBe('check_found');
      expect(opts().map((b) => Number(b.textContent))).toEqual(t.check.options);
      press(number(t.answer));
      await after(400);
      expect($('.claim')!.textContent).toBe(String(t.answer)); expect($('.claim')!.classList.contains('got')).toBe(true);
      expect(opts()).toHaveLength(0);
      await after(1500);
      expect(t.said.at(-1)).toBe('check_fixed');
      expect(t.res()).toEqual({ solved: true, wrong: 0 });
    });

    it('he is right and she says so: his thanks, a clean solve', async () => {
      const t = open(type, level, 'right');
      press($('.ck-yes'));
      await after(1500);
      expect(t.said).toEqual([t.check.ask, 'check_right']);
      expect($('.claim')!.textContent).toBe(String(t.answer));
      expect(t.res()).toEqual({ solved: true, wrong: 0 });
    });

    it('his mistake taken for right: a mistake - "count again together", the way of the task; then mended', async () => {
      const t = open(type, level, 'wrong');
      press($('.ck-yes'));
      await after(950);
      expect(t.said.at(-1)).toBe('check_again'); expect(t.tried()).toBe(0);
      expect(t.hints).toHaveLength(1);
      expect($('.pulse')).toBeNull();
      press($('.ck-fix')); press(number(t.answer));
      await after(1600);
      expect(t.res()).toEqual({ solved: true, wrong: 1 });
    });

    it('his right answer taken for a mistake: a mistake, and he is right still', async () => {
      const t = open(type, level, 'right');
      press($('.ck-fix'));
      await after(950);
      expect(t.said.at(-1)).toBe('check_again');
      expect($('.claim')!.classList.contains('off')).toBe(false);
      press($('.ck-yes'));
      await after(1600);
      expect(t.res()).toEqual({ solved: true, wrong: 1 });
    });

    it('a wrong number chosen in the mending: the hint goes on, the third lights the right number', async () => {
      const t = open(type, level, 'wrong');
      press($('.ck-fix'));
      for (const v of t.check.options.filter((x) => x !== t.answer).slice(0, 3)) { press(number(v)); await after(950); }
      if (t.check.options.length > 3) expect(number(t.answer)!.classList.contains('pulse')).toBe(true);
      expect(t.said.filter((k) => k === 'check_again').length).toBeGreaterThan(0);
    });
  });
}

it('the numbers to 100: the right number is typed, and flies into his card', async () => {
  document.head.innerHTML = '<style>.np-win:not(.empty) .np-q, .np-win:not(.empty) .np-ans, .np-ans:not(.pulse) { display: none; }</style>';
  const t = open('add', 7, 'wrong');
  press($('.ck-fix'));
  expect($('#taskOpts')!.classList.contains('typed')).toBe(true);
  for (const d of String(t.answer)) press($(`.np-key[data-key="${d}"]`));
  press($('.np-key[data-key="✓"]'));
  // the window holds a "?" and the lit answer hidden by its style (numpad.css): what lands on the card is the number alone
  await after(400);
  expect($('.claim')!.textContent).toBe(String(t.answer));
  await after(1200);
  expect(t.res()).toEqual({ solved: true, wrong: 0 });
});

it('the panel waits for the end of his thanks, but not for ever', async () => {
  let t = open('add', 3, 'right', 2500);
  press($('.ck-yes'));
  await after(2400); expect(t.res()).toBeNull();
  await after(200); expect(t.res()).not.toBeNull();
  document.body.innerHTML = MARKUP;
  t = open('add', 3, 'right', 60_000);
  press($('.ck-yes'));
  await after(1100 + THANKS_MAX + 10); expect(t.res()).toEqual({ solved: true, wrong: 0 });
});

it('mended while a hint is still said: what it had to show does not come over her choice', async () => {
  let end = () => {};
  const t = open('add', 5, 'wrong', 0, { hint: () => new Promise<void>((r) => { end = r; }) as Spoken });
  press($('.ck-yes')); await after(950);   // rung 1
  press($('.ck-fix')); end(); await after(10);
  expect($('#taskStage')!.dataset.shown).toBeUndefined();
  expect(opts().map((b) => Number(b.textContent))).toEqual(t.check.options);
});

it('the abacus taken while she mends: the example drawn again, she is still choosing', () => {
  const t = open('add', 2, 'wrong', 0, { helpers: { has: (id) => id === 'abacus', use: () => true } as TaskHooks['helpers'] });
  press($('.ck-fix')); press($('#taskAbacus'));
  expect($('.claim')!.classList.contains('off')).toBe(true);
  expect(opts().map((b) => Number(b.textContent))).toEqual(t.check.options);
});

it('the walkthrough\'s cheat solves both; the time to read his request is counted', async () => {
  for (const how of ['right', 'wrong'] as const) for (const level of [3, 5, 8]) {
    document.body.innerHTML = MARKUP;
    const t = open('add', level, how);
    cheatTask(); await after(1700);
    expect(t.res(), `${how} ${level}`).toEqual({ solved: true, wrong: 0 });
    expect(answerOf(t.res()!).words).toBeGreaterThan(6);
  }
});
