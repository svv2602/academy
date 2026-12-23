/**
 * "The feed on the scales" (./weigh.ts, WORLD-32): the generator on the rungs of «Маса» (two weights together to 5 kg,
 * two to 10, two or three to 20, the missing one beside a weight already on, grams by hundreds) - each balances
 * and has a weight that cannot be part of any way; the rule and what may still balance; the course of the task over a
 * view - weights go on and come off, the scales rock at a weight that leaves no way, the hint in three rungs, the
 * walkthrough's door.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import type { Spoken } from '../../core/audio';
import type { Key, SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import type { TaskHooks } from '../taskviews/panel';
import {
  WALK_MISTAKES, balanced, generateWeigh, nextMove, rightSide, showWeighInWorld, wayFrom, weighAngle, weighLevel, type WeighBody, type WeighSpec, type WeighView,
} from './weigh';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

const many = (level: number, n = 400) => Array.from({ length: n }, (_, i) => generateWeigh(level, createRng(`weigh-${level}-${i}`)));
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('the scales with the feed by the rungs of «Маса» (WORLD-32)', () => {
  it.each([1, 2, 3, 4, 5])('level %i: the answer balances, some weight cannot be part of any way, the numbers of the rung', (level) => {
    for (const s of many(level)) {
      const b = s.body;
      expect(s.level).toBe(level);
      expect(balanced(b, b.answer)).toBe(true);
      expect(new Set(b.answer).size).toBe(b.answer.length);
      expect(b.weights.some((_, i) => wayFrom(b, [i]) === null), JSON.stringify(b)).toBe(true);
      expect(b.weights.every((w) => w > 0)).toBe(true);
      if (level <= 2) { expect(b.answer).toHaveLength(2); expect(b.weights, 'no weight with the number of the bowl').not.toContain(b.bowl); }
      if (level === 1) { expect(b.weights).toHaveLength(3); expect(b.bowl).toBeLessThanOrEqual(5); }
      if (level === 2) { expect(b.weights).toHaveLength(4); expect(b.bowl).toBeLessThanOrEqual(10); expect(Math.max(...b.weights)).toBeLessThanOrEqual(10); }
      if (level === 3) { expect(b.answer.length).toBeGreaterThanOrEqual(2); expect(b.answer.length).toBeLessThanOrEqual(3); expect(b.bowl).toBeLessThanOrEqual(20); }
      if (level === 4) { expect(b.fixed).toHaveLength(1); expect(b.bowl).toBeLessThanOrEqual(20); expect(b.weights[b.answer[0]]).toBe(b.bowl - b.fixed[0]); }
      if (level === 5) {
        expect(b.unit).toBe('g');
        expect(b.bowl % 100).toBe(0);
        expect(b.bowl).toBeGreaterThanOrEqual(300); expect(b.bowl).toBeLessThanOrEqual(900);
        expect([...b.weights].sort((x, y) => x - y)).toEqual([100, 200, 200, 500, 1000]);
      } else {
        expect(b.unit).toBe('kg');
        expect(b.fixed.length).toBe(level === 4 ? 1 : 0);
      }
    }
  });

  it('every rung comes up with different bowls (not one fixed task)', () => {
    for (const level of [1, 2, 3, 4, 5]) expect(new Set(many(level, 60).map((s) => s.body.bowl)).size).toBeGreaterThan(2);
  });

  it('the level outside 1-5 is held to it', () => {
    expect(weighLevel(0)).toBe(1);
    expect(weighLevel(7)).toBe(5);
    expect(generateWeigh(9, createRng('top')).level).toBe(5);
  });
});

describe('the rule: what balances and what may still balance', () => {
  const b: WeighBody = { unit: 'kg', bowl: 12, fixed: [], weights: [5, 4, 3, 9, 10], answer: [0, 1, 2] };
  it('the right side and the balance', () => {
    expect(rightSide(b, [0, 1])).toBe(9);
    expect(balanced(b, [3, 2])).toBe(true);
    expect(balanced(b, [0, 1])).toBe(false);
  });
  it('a way keeps what is on and adds to it; none once the pan is too heavy or nothing more fits', () => {
    expect(wayFrom(b, [])).not.toBeNull();
    expect(sum(wayFrom(b, [0])!.map((i) => b.weights[i]))).toBe(12);
    expect(wayFrom(b, [0])!.slice(0, 1)).toEqual([0]);
    expect(wayFrom(b, [0, 3])).toBeNull();               // 14 kg: too heavy
    expect(wayFrom(b, [0, 1])).toEqual([0, 1, 2]);       // 9 kg: the 3 kg makes it 12
    expect(wayFrom(b, [1, 3])).toBeNull();               // 13 kg: too heavy
    expect(wayFrom(b, [4])).toBeNull();                  // 10 kg: no 2 kg weight
  });
  it('a fixed weight counts on the right side', () => {
    const f: WeighBody = { unit: 'kg', bowl: 15, fixed: [8], weights: [5, 7, 10], answer: [1] };
    expect(rightSide(f, [])).toBe(8);
    expect(wayFrom(f, [])).toEqual([1]);
    expect(wayFrom(f, [2])).toBeNull();
  });
  it('the beam: the bowl heavier - its pan down; balanced - level; grams by hundreds as kilograms', () => {
    expect(weighAngle(b, [])).toBeGreaterThan(0);
    expect(weighAngle(b, [3, 2])).toBe(0);
    expect(weighAngle(b, [3, 0])).toBeLessThan(0);
    const g: WeighBody = { unit: 'g', bowl: 300, fixed: [], weights: [100, 200], answer: [0, 1] };
    const kg: WeighBody = { unit: 'kg', bowl: 3, fixed: [], weights: [1, 2], answer: [0, 1] };
    expect(weighAngle(g, [0])).toBeCloseTo(weighAngle(kg, [0]));
  });
  it('the next move: a weight of the way; with a wrong one on, that one (to take off)', () => {
    expect(b.weights[nextMove(b, [])]).toBeDefined();
    expect(nextMove(b, [0, 3])).toBe(0 /* 5 off leaves 9 + 3 */);
  });
});

function listen() {
  const heard = { prompts: [] as Key[], hints: [] as SpokenKey[], wrong: 0, good: 0, tips: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'> = {
    prompt: (k) => { heard.prompts.push(k); }, good: () => { heard.good++; },
    wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}

/** A view that only records what the task asks of it: weight i at x = i. */
function fakeView() {
  const calls: string[] = [];
  const view: WeighView = {
    center: new THREE.Vector3(), facing: 0, extent: { side: 2, depth: 2 },
    weight: (i) => ({ pos: new THREE.Vector3(i, 0, 0), r: 0.2 }),
    move: (i, on, a) => { calls.push(`${on ? 'on' : 'off'} ${i} ${Math.sign(a)}`); },
    rock: () => { calls.push('rock'); },
    dots: (on) => { calls.push(`dots ${on}`); },
    glow: (i) => { calls.push(`glow ${i}`); },
    clear: (solved) => { calls.push(`clear ${solved}`); },
  };
  return { view, calls };
}
const at = (x: number) => (p: THREE.Vector3) => Math.abs(p.x - x) * 10;

describe('the scales in the world: weights on and off, the rocking, the hint, the door of the walkthrough', () => {
  // the bowl of 12 kg; 5 + 4 + 3 or 9 + 3 balance it; 9 + 5 is too heavy; the 10 goes with none
  const s: WeighSpec = { ...generateWeigh(3, createRng('x')), body: { unit: 'kg', bowl: 12, fixed: [], weights: [5, 4, 3, 9, 10], answer: [3, 2] } };
  const open = () => {
    const { hooks, heard } = listen(), { view, calls } = fakeView();
    const show = showWeighInWorld(s, view, hooks, { reach: 40, scope: createWorldScope(new THREE.Scene()), tip: () => { heard.tips++; } });
    return { show, heard, calls };
  };

  it('opened: the question; weights go on one by one, the beam by the sides; balanced - the task ends solved', async () => {
    const { show, heard, calls } = open();
    expect(heard.prompts).toEqual(['task_go_2']);
    expect(show.state()).toMatchObject({ kind: 'weigh', phase: 'input', wrongs: 0, moves: 0, rung: 0, progress: [] });
    show.tap(at(0));                                    // 5: the bowl still heavier
    show.tap(at(1));                                    // 5 + 4
    expect(calls).toEqual(['on 0 1', 'on 1 1']);
    expect(show.state()).toMatchObject({ phase: 'input', moves: 2, wrongs: 0 });
    show.tap(at(2));                                    // 5 + 4 + 3 = 12
    expect(calls.slice(-3)).toEqual(['on 2 0', 'dots false', 'glow null']);
    expect(heard.good).toBe(1);
    expect(show.state()).toMatchObject({ phase: 'solved', moves: 3 });
    expect(show.tap(at(3))).toBe(false);                // no more input while it settles
    expect(calls.filter((c) => c.startsWith('on 3'))).toEqual([]);
    await vi.runAllTimersAsync();
    expect(await show.done).toEqual({ solved: true, wrong: 0 });
    expect(calls.at(-1)).toBe('clear true');
  });

  it('a tap on a weight on the pan takes it off; that is no mistake', async () => {
    const { show, calls } = open();
    show.tap(at(3)); show.tap(at(3));
    expect(calls).toEqual(['on 3 1', 'off 3 1']);
    expect(show.state()).toMatchObject({ wrongs: 0, moves: 0 });
  });

  it('a weight that leaves no way: the scales rock, the weight stays, the tip and the course of a mistake; one more on it is no second mistake', async () => {
    const { show, heard, calls } = open();
    show.tap(at(3)); show.tap(at(0));                   // 9 + 5 = 14: too heavy
    expect(calls).toEqual(['on 3 1', 'on 0 -1', 'rock']);
    expect(heard.tips).toBe(1);
    expect(show.state()).toMatchObject({ wrongs: 1, moves: 2 });
    await vi.runAllTimersAsync();
    expect(heard.wrong).toBe(1);
    expect(heard.hints).toEqual(['h1_missing']);
    show.tap(at(1));                                    // 18: still wrong, no new mistake
    expect(show.state()).toMatchObject({ wrongs: 1, moves: 3 });
    show.tap(at(1)); show.tap(at(0));                   // both off: 9
    show.tap(at(2));                                    // 9 + 3
    await vi.runAllTimersAsync();
    expect(await show.done).toEqual({ solved: true, wrong: 1 });
  });

  it('three mistakes: the way, the masses as dots, a weight of the way lit', async () => {
    const { show, heard, calls } = open();
    for (let k = 1; k <= 3; k++) { show.tap(at(3)); show.tap(at(0)); await vi.runAllTimersAsync(); show.tap(at(0)); show.tap(at(3)); }
    expect(heard.hints).toEqual(['h1_missing', 'h2_missing', 'h3_show']);
    expect(calls).toContain('dots true');
    const lit = calls.filter((c) => c.startsWith('glow ')).at(-1)!;
    expect(lit).not.toBe('glow null');
    expect(show.targets().find((t) => t.lit)?.right).toBe(true);
    expect(show.state()).toMatchObject({ wrongs: 3, rung: 3 });
  });

  it('the door of the walkthrough: wrong moves leave the pan empty again, solve puts the way; closed - all taken away', async () => {
    const { show, calls } = open();
    expect(show.mistakes).toBe(WALK_MISTAKES);
    for (let k = 1; k <= WALK_MISTAKES; k++) {
      expect(show.wrong()).toBe(true);
      await vi.runAllTimersAsync();
      expect(show.state()).toMatchObject({ wrongs: k, rung: k, phase: 'input', moves: 0 });
    }
    show.close();
    expect(await show.done).toEqual({ solved: false, wrong: WALK_MISTAKES });
    expect(calls.at(-1)).toBe('clear false');
    expect(show.wrong()).toBe(false);
    expect(show.targets()).toEqual([]);
    const again = open();
    again.show.tap(at(0));                              // a weight not of the answer on: solve takes it off first
    again.show.solve();
    await vi.runAllTimersAsync();
    expect(await again.show.done).toEqual({ solved: true, wrong: 0 });
  });

  it.each([1, 2, 3, 4, 5])('level %i: the walkthrough can always make its mistakes and then solve', async (level) => {
    for (let k = 0; k < 40; k++) {
      const spec = generateWeigh(level, createRng(`door-${level}-${k}`));
      const { hooks } = listen(), { view } = fakeView();
      const show = showWeighInWorld(spec, view, hooks, { reach: 40, scope: createWorldScope(new THREE.Scene()) });
      for (let m = 0; m < WALK_MISTAKES; m++) { expect(show.wrong()).toBe(true); await vi.runAllTimersAsync(); }
      show.solve();
      await vi.runAllTimersAsync();
      expect(await show.done).toEqual({ solved: true, wrong: WALK_MISTAKES });
    }
  });
});
