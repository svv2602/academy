// @vitest-environment happy-dom
/**
 * The answer typed in digits (LEARN-29, ./numpad.ts): on levels 6-8 a numerical answer is typed - the window, 1-9, 0, ⌫,
 * ✓ - and not chosen; a right number solves the task, a wrong one is a mistake and the window empties; ⌫ takes a digit
 * back, ✓ on nothing does nothing, a leading 0 gives way, three digits at most; rung 3 lights the answer in the window.
 * Below level 6, for an answer that is no number (the signs) and for a task in breadth (its numbers to 20 on level 8), the
 * choices stay. A typed answer has its own bound of
 * a long answer (src/game/answers.ts TYPED_BOUND), the rule itself the same.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../../core/util';
import type { Spoken } from '../../core/audio';
import { answerOf, runTask, type TaskHooks, type TaskResult } from './panel';
import { KEYS, MAX_DIGITS } from './numpad';
import { cpaHold } from '../tasks/cpa';
import { add } from '../tasks/add';
import { count } from '../tasks/count';
import { paceOf, SLOW_BOUND, TYPED_BOUND } from '../answers';
import type { TaskType } from '../tasks/types';
import { WIDE } from '../skills';

const MARKUP = '<div id="task" class="hidden"><div class="t-card"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div></div>';
const LONG = 120_000;

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; cpaHold.step = 1; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; cpaHold.step = null; });

const opts = () => document.getElementById('taskOpts')!;
const spoken = () => Promise.resolve() as Spoken;
const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: spoken, hint: spoken };
const key = (k: string) => opts().querySelector<HTMLElement>(`.np-key[data-key="${k}"]`)!;
const type = (text: string) => { for (const d of text) key(d).dispatchEvent(new PointerEvent('pointerdown')); };
const done = () => key('✓').dispatchEvent(new PointerEvent('pointerdown'));
const shown = () => opts().querySelector('.np-typed')!.textContent;

describe('the panel of digits takes the place of the choices on levels 6-8', () => {
  it.each([['add', 6], ['add', 8], ['sub', 7], ['count', 8], ['missing', 6], ['neighbors', 7]] as [TaskType, number][])('%s, level %i: the window and 1-9, 0, ⌫, ✓; no choice', (t, level) => {
    void runTask(t, level, hooks, mulberry32(3));
    expect(opts().querySelectorAll('.opt').length).toBe(0);
    expect([...opts().querySelectorAll<HTMLElement>('.np-key')].map((b) => b.textContent)).toEqual([...KEYS]);
    expect(opts().querySelector('.np-win.empty')).not.toBeNull();
    expect(opts().classList.contains('typed')).toBe(true);
  });

  it('below level 6, and for the signs and the numbers in order, the choices stay', () => {
    for (const [t, level] of [['add', 5], ['count', 4], ['signs', 7], ['order', 6]] as [TaskType, number][]) {
      document.body.innerHTML = MARKUP;
      void runTask(t, level, hooks, mulberry32(3));
      expect(opts().querySelector('.np'), `${t} ${level}`).toBeNull();
      expect(opts().classList.contains('typed'), `${t} ${level}`).toBe(false);
      vi.clearAllTimers();
    }
  });

  it('a task in breadth comes on the top level 8 with its numbers to 20: its answers stay to choose', () => {
    const kinds = [...new Set(Object.values(WIDE).flat())] as TaskType[];
    expect(kinds.length).toBeGreaterThan(0);
    for (const t of kinds) {
      document.body.innerHTML = MARKUP;
      void runTask(t, 8, hooks, mulberry32(3));
      expect(opts().querySelector('.np'), t).toBeNull();
      expect(opts().querySelectorAll('.opt').length, t).toBeGreaterThan(1);
      vi.clearAllTimers();
    }
  });
});

describe('typing an answer', () => {
  it('the right number solves the task at the first try; the answer is noted as typed', async () => {
    const s = add.generate(7, mulberry32(5));
    const res = runTask('add', 7, hooks, mulberry32(5));
    type(String(s.body.answer));
    expect(shown()).toBe(String(s.body.answer));
    done();
    await vi.advanceTimersByTimeAsync(LONG);
    const r: TaskResult = await res;
    expect(r).toEqual({ solved: true, wrong: 0 });
    expect(answerOf(r)).toMatchObject({ type: 'add', typed: true });
  });

  it('a wrong number is a mistake: the window shakes and empties; then the right one solves it', async () => {
    const s = count.generate(7, mulberry32(2));
    const res = runTask('count', 7, hooks, mulberry32(2));
    type(String(s.body.answer + 1)); done();
    await vi.advanceTimersByTimeAsync(500);
    expect(shown()).toBe('');
    type(String(s.body.answer)); done();
    await vi.advanceTimersByTimeAsync(LONG);
    expect(await res).toEqual({ solved: true, wrong: 1 });
  });

  it('⌫ takes the last digit back; ✓ on an empty window does nothing; a leading 0 gives way; three digits at most', async () => {
    void runTask('add', 6, hooks, mulberry32(1));
    done();
    await vi.advanceTimersByTimeAsync(1000);
    expect(opts().querySelector('.np-win.no')).toBeNull();
    type('45'); key('⌫').dispatchEvent(new PointerEvent('pointerdown'));
    expect(shown()).toBe('4');
    key('⌫').dispatchEvent(new PointerEvent('pointerdown')); key('⌫').dispatchEvent(new PointerEvent('pointerdown'));
    expect(shown()).toBe('');
    type('07');
    expect(shown()).toBe('7');
    type('1234');
    expect(shown()!.length).toBe(MAX_DIGITS);
  });

  it('rung 3 lights the answer in the window, in the place of "?"', async () => {
    const s = add.generate(6, mulberry32(4));
    void runTask('add', 6, hooks, mulberry32(4));
    const wrongNumber = String(s.body.answer === 10 ? 20 : 10);
    for (let i = 0; i < 3; i++) { type(wrongNumber); done(); await vi.advanceTimersByTimeAsync(LONG); }
    const ans = opts().querySelector('.np-ans')!;
    expect(ans.classList.contains('pulse')).toBe(true);
    expect(ans.textContent).toBe(String(s.body.answer));
  });

  it('the walkthrough\'s cheat types the answer and gives it', async () => {
    const res = runTask('missing', 8, hooks, mulberry32(6));
    const { cheatTask } = await import('./panel');
    cheatTask();
    await vi.advanceTimersByTimeAsync(LONG);
    expect((await res).solved).toBe(true);
  });
});

describe('a typed answer has its own bound of a long one (LEARN-15 table)', () => {
  it('the bound of the panel is TYPED_BOUND, never less than the type\'s own', () => {
    expect(TYPED_BOUND).toBeGreaterThan(SLOW_BOUND.add);
    const s = { answers: {} };
    const ms = (SLOW_BOUND.add + TYPED_BOUND) / 2;
    expect(paceOf(s, 'add', { type: 'add', ms })).toBe('slow');
    expect(paceOf(s, 'add', { type: 'add', ms, typed: true })).toBe('quick');
    expect(paceOf(s, 'add', { type: 'add', ms: TYPED_BOUND + 1, typed: true })).toBe('slow');
  });
});
