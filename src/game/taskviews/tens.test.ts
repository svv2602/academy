// @vitest-environment happy-dom
/**
 * Numbers to 100 drawn (LEARN-44, ./tens.ts): on levels 6-8 the shows of the six numerical skills draw no things - a ten
 * is a strip, a one a dot - and the second rung of the hint plays on them: the strips counted by tens and the dots on
 * (to the answer), a ten filled up across it, a strip broken to take away across it, the tens and then the ones matched,
 * the missing tens and ones counted up. The first rung shows nothing. A count is tapped on the picture: 10, 20, ... 31.
 * happy-dom lays nothing out: the sizes on the screen are the walkthrough's (its block of levels 6-8).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../../core/util';
import type { Spoken } from '../../core/audio';
import { runTask, type TaskHooks } from './panel';
import { cpaHold } from '../tasks/cpa';
import { tensPic } from './tens';
import { add } from '../tasks/add';
import { sub } from '../tasks/sub';
import { count } from '../tasks/count';
import { missing } from '../tasks/missing';
import { signs } from '../tasks/signs';
import { order } from '../tasks/order';
import { neighbors } from '../tasks/neighbors';
import type { TaskType } from '../tasks/types';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const LONG = 120_000;             // longer than counting a hundred by tens and ones

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; cpaHold.step = 1; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; cpaHold.step = null; });

const stage = () => document.getElementById('taskStage')!;
const all = (parent: Element, selector: string) => [...parent.querySelectorAll<HTMLElement>(selector)];
const spoken = () => Promise.resolve() as Spoken;
function listen() {
  const numbers: number[] = [];
  const hooks: TaskHooks = { prompt: () => {}, number: (n) => { numbers.push(n); }, good: () => {}, wrong: spoken, hint: spoken };
  return { hooks, numbers };
}
/** The value of the strips and dots on the stage that are still there (not gone, not taken away). */
const shown = (root: Element = stage()) => 10 * all(root, '.tn-bar:not(.away):not(.gone)').length + all(root, '.tn-dot:not(.away):not(.gone)').length;
/** A wrong answer: a wrong number typed and given on the panel of digits (./numpad.ts), else a wrong choice. */
function wrongOnce(answer: string) {
  const opts = document.getElementById('taskOpts')!, down = (e: HTMLElement) => e.dispatchEvent(new PointerEvent('pointerdown'));
  if (opts.querySelector('.np')) {
    for (const d of answer === '1' ? '2' : '1') down(opts.querySelector<HTMLElement>(`.np-key[data-key="${d}"]`)!);
    down(opts.querySelector<HTMLElement>('.np-key[data-key="✓"]')!);
    return;
  }
  down(all(opts, '.opt').find((o) => o.textContent !== answer)!);
}
/** Two wrong answers: rung 1, then rung 2 played to its end. */
async function twoMistakes(answer: string) {
  wrongOnce(answer);
  await vi.advanceTimersByTimeAsync(LONG);
  const afterOne = { badges: all(stage(), '.tn i').length, lit: all(stage(), '.tn .hit, .tn .pair, .tn .extra, .tn .up, .track').length };
  wrongOnce(answer);
  await vi.advanceTimersByTimeAsync(LONG);
  return afterOne;
}
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

describe('the picture of a number', () => {
  it('34: three strips and four dots; told two strips, the rest dots (2 and 14)', () => {
    const p = document.createElement('div');
    const a = tensPic(p, 34);
    expect([a.bars.length, a.dots.length]).toEqual([3, 4]);
    expect(a.box.className).toBe('tn');
    const b = tensPic(p, 34, 2);
    expect([b.bars.length, b.dots.length]).toEqual([2, 14]);
    expect(all(p, 'button')).toEqual([]);                    // nothing of it is a button
  });
});

describe('levels 6-8 draw strips and dots, never things', () => {
  const kinds: [TaskType, number[]][] = [['add', [6, 7, 8]], ['sub', [6, 7, 8]], ['count', [6, 7, 8]], ['missing', [6, 7, 8]], ['signs', [6, 7, 8]], ['order', [6]], ['neighbors', [7, 8]]];
  it.each(kinds)('%s on levels %j', (type, levels) => {
    for (const level of levels) for (const seed of SEEDS) {
      document.body.innerHTML = MARKUP;
      void runTask(type, level, listen().hooks, mulberry32(seed));
      expect(all(stage(), '.it, .tf, .tens'), `${type} ${level} #${seed}`).toEqual([]);
      if (['add', 'sub', 'count', 'missing'].includes(type)) expect(all(stage(), '.tn').length, `${type} ${level} #${seed}`).toBeGreaterThan(0);
      vi.clearAllTimers();
    }
  });

  it('add: each number its own picture; sub: the part taken away greyed (strips or dots), none across a ten', () => {
    for (const level of [6, 7, 8]) for (const seed of SEEDS) {
      document.body.innerHTML = MARKUP;
      const s = add.generate(level, mulberry32(seed));
      void runTask('add', level, listen().hooks, mulberry32(seed));
      expect(all(stage(), '.tn').map((x) => Number(x.dataset.n))).toEqual([s.body.a, s.body.b]);
      expect(shown()).toBe(s.body.a + s.body.b);
      vi.clearAllTimers();
      document.body.innerHTML = MARKUP;
      const t = sub.generate(level, mulberry32(seed));
      void runTask('sub', level, listen().hooks, mulberry32(seed));
      expect(shown(), `sub ${level} #${seed}`).toBe(level === 8 ? t.body.total : t.body.answer);
      vi.clearAllTimers();
    }
  });
});

describe('the second rung plays on the strips (the first shows nothing)', () => {
  it.each([6, 7, 8])('add, level %i: the count goes on to the sum; across a ten a strip is made of ten dots', async (level) => {
    for (const seed of SEEDS.slice(0, 4)) {
      document.body.innerHTML = MARKUP;
      const s = add.generate(level, mulberry32(seed)), { hooks, numbers } = listen();
      void runTask('add', level, hooks, mulberry32(seed));
      const one = await twoMistakes(String(s.body.answer));
      expect(one, `#${seed}: rung 1 shows nothing`).toEqual({ badges: 0, lit: 0 });
      expect(numbers.at(-1), `#${seed}`).toBe(s.body.answer);
      expect(all(stage(), '.tn i').map((x) => x.textContent), `#${seed}: the number moves on with the count`).toEqual([String(s.body.answer)]);
      if (level === 8) { expect(numbers[0]).toBe(s.body.a); expect(all(stage(), '.tn-bar.made').length).toBe(1); }
      else expect(numbers.slice(0, Math.floor(s.body.a / 10))).toEqual(Array.from({ length: Math.floor(s.body.a / 10) }, (_, i) => 10 * (i + 1)));
      vi.clearAllTimers();
    }
  });

  it.each([6, 7, 8])('sub, level %i: what is left is counted to the answer; across a ten a strip breaks', async (level) => {
    for (const seed of SEEDS.slice(0, 4)) {
      document.body.innerHTML = MARKUP;
      const s = sub.generate(level, mulberry32(seed)), { hooks, numbers } = listen();
      void runTask('sub', level, hooks, mulberry32(seed));
      expect(await twoMistakes(String(s.body.answer))).toEqual({ badges: 0, lit: 0 });
      expect(numbers.at(-1), `#${seed}`).toBe(s.body.answer);
      expect(shown(), `#${seed}`).toBe(s.body.answer);
      vi.clearAllTimers();
    }
  });

  it.each([6, 7, 8])('count, level %i: the strips by tens, then the dots, to the number', async (level) => {
    for (const seed of SEEDS.slice(0, 4)) {
      document.body.innerHTML = MARKUP;
      const s = count.generate(level, mulberry32(seed)), { hooks, numbers } = listen();
      void runTask('count', level, hooks, mulberry32(seed));
      expect(await twoMistakes(String(s.body.answer))).toEqual({ badges: 0, lit: 0 });
      expect(numbers.at(-1)).toBe(s.body.n);
      expect(numbers.slice(0, s.body.tens)).toEqual(Array.from({ length: s.body.tens! }, (_, i) => 10 * (i + 1)));
      vi.clearAllTimers();
    }
  });

  it.each([6, 7, 8])('missing, level %i: counted up to the sum, then what came is counted - the answer', async (level) => {
    for (const seed of SEEDS.slice(0, 4)) {
      document.body.innerHTML = MARKUP;
      const s = missing.generate(level, mulberry32(seed)), { hooks, numbers } = listen();
      void runTask('missing', level, hooks, mulberry32(seed));
      expect(await twoMistakes(String(s.body.answer))).toEqual({ badges: 0, lit: 0 });
      expect(numbers).toContain(s.body.sum);
      expect(numbers.at(-1)).toBe(s.body.answer);
      expect(10 * all(stage(), '.tn-bar.up').length + all(stage(), '.tn-dot.up').length).toBe(s.body.answer);
      vi.clearAllTimers();
    }
  });

  it.each([6, 7, 8])('signs, level %i: the tens matched, then the ones; what is over belongs to the larger number', async (level) => {
    for (const seed of SEEDS) {
      document.body.innerHTML = MARKUP;
      const s = signs.generate(level, mulberry32(seed)), { a, b } = s.body;
      void runTask('signs', level, listen().hooks, mulberry32(seed));
      expect(await twoMistakes(s.body.answer)).toEqual({ badges: 0, lit: 0 });
      const sides = all(stage(), '.side');
      const over = sides.map((x) => all(x, '.extra').length);
      if (a === b) expect(over).toEqual([0, 0]);
      else expect(over[a > b ? 1 : 0], `#${seed}: ${a} ? ${b}`).toBe(0);
      if (a !== b) expect(over[a > b ? 0 : 1], `#${seed}: ${a} ? ${b}`).toBeGreaterThan(0);
      expect(sides.map((x) => shown(x))).toEqual([a, b]);
      vi.clearAllTimers();
    }
  });

  it('order, level 6: the track of the tens, 10..100, walked by tens', async () => {
    const s = order.generate(6, mulberry32(4)), { hooks, numbers } = listen();
    void runTask('order', 6, hooks, mulberry32(4));
    const wrong = all(stage(), '.opt').find((o) => Number(o.textContent) !== s.body.sorted[0])!;
    wrong.dispatchEvent(new PointerEvent('pointerdown'));
    await vi.advanceTimersByTimeAsync(LONG);
    wrong.dispatchEvent(new PointerEvent('pointerdown'));
    await vi.advanceTimersByTimeAsync(LONG);
    expect(all(stage(), '.track span').map((x) => Number(x.textContent))).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(numbers.every((n) => n % 10 === 0)).toBe(true);
    expect(all(stage(), '.track span.mark').map((x) => Number(x.textContent))).toEqual(s.body.sorted.filter((v) => v <= s.body.sorted.at(-1)!));
  });

  it('neighbours, levels 7-8: the cells are two-digit numbers, the empty one the answer', () => {
    for (const level of [7, 8]) {
      document.body.innerHTML = MARKUP;
      const s = neighbors.generate(level, mulberry32(9));
      void runTask('neighbors', level, listen().hooks, mulberry32(9));
      expect(stage().textContent).toContain(String(s.body.n));
      vi.clearAllTimers();
    }
  });
});

describe('a count to 100 is tapped on the picture', () => {
  it('each tap counts on: the strips by tens, then the dots; the number moves on; past the last nothing more', () => {
    const s = count.generate(7, mulberry32(2)), { hooks, numbers } = listen();
    void runTask('count', 7, hooks, mulberry32(2));
    const pad = stage().querySelector<HTMLElement>('button.tn-tap')!;
    expect(pad).not.toBeNull();
    for (let i = 0; i < s.body.n; i++) pad.dispatchEvent(new PointerEvent('pointerdown'));
    const t = s.body.tens!;
    expect(numbers).toEqual([...Array.from({ length: t }, (_, i) => 10 * (i + 1)), ...Array.from({ length: s.body.n - 10 * t }, (_, i) => 10 * t + i + 1)]);
    expect(all(stage(), '.tn i').map((x) => x.textContent)).toEqual([String(s.body.n)]);
  });
});
