// @vitest-environment happy-dom
/**
 * The reserve's steps of «Міри» (./measure.ts, modes `cm` and `weigh`; docs/worlds/world-6.md, the rows «Довжина» and
 * «Маса»): given by the reserve's deeds alone - never by the kind given apart, never in the lesson of the sea; each level
 * what its row asks; the description in data for the deeds of the world (the scales, the tracks, the sapling).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { t } from '../../ui/strings';
import { showTask, type TaskHooks } from '../taskviews/panel';
import { SHAKE_MS } from '../taskviews/flow';
import { CM_THINGS, FEED_THINGS, GRAMS, MEASURE_MODES, RESERVE_KG, generate, measure, measureOf } from './measure';

const SEEDS = Array.from({ length: 300 }, (_, i) => `rs${i}`);
const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

describe('the reserve\'s modes of «Міри»', () => {
  it('are never given apart: the kind given by the board or the planner keeps the modes of the sea', () => {
    for (let level = 1; level <= 5; level++) {
      for (const seed of SEEDS) expect(MEASURE_MODES as readonly string[]).toContain(generate(level, createRng(seed)).body.mode);
    }
  });

  it('centimetres: which is longer, a ruler to 10 and to 20, the difference to 20, decimetres in centimetres', () => {
    for (const seed of SEEDS) {
      const one = measureOf('cm', 1, createRng(seed)).body;
      expect([one.op, one.unit]).toEqual(['cmp', 'none']);
      expect(one.parts[0]).toBeGreaterThanOrEqual(one.parts[1] + 2);
      expect(one.answer).toBe(one.more ? one.thing : one.other);
      expect([...one.choices].sort()).toEqual([one.thing, one.other].sort());
      for (const [level, top] of [[2, 10], [3, 20]] as const) {
        const b = measureOf('cm', level, createRng(seed)).body;
        expect([b.op, b.unit, b.answer]).toEqual(['one', 'cm', b.parts[0]]);
        expect(b.parts[0]).toBeLessThanOrEqual(top);
        expect(CM_THINGS as readonly string[]).toContain(b.thing);
      }
      const d = measureOf('cm', 4, createRng(seed)).body;
      expect([d.op, d.answer]).toEqual(['sub', d.parts[0] - d.parts[1]]);
      expect(d.parts[0]).toBeLessThanOrEqual(20);
      expect(d.other).not.toBe(d.thing);
      const dm = measureOf('cm', 5, createRng(seed)).body;
      expect([dm.op, dm.unit, dm.answer]).toEqual(['dm', 'cm', dm.parts[0] * 10]);
      expect(dm.answer).toBeLessThanOrEqual(100);
      expect(dm.choices).toContain(dm.parts[0]);       // the decimetres taken for centimetres: the mistake offered
    }
  });

  it('the mass: which is heavier, one weight to 10 kg, two or three to 20, the difference to 20, grams in round hundreds', () => {
    for (const seed of SEEDS) {
      const one = measureOf('weigh', 1, createRng(seed)).body;
      expect([one.op, one.unit]).toEqual(['cmp', 'none']);
      expect(FEED_THINGS as readonly string[]).toContain(one.thing);
      const w1 = measureOf('weigh', 2, createRng(seed)).body;
      expect([w1.op, w1.unit, w1.parts.length, w1.answer]).toEqual(['one', 'kg', 1, w1.parts[0]]);
      expect(w1.answer).toBeLessThanOrEqual(10);
      const w3 = measureOf('weigh', 3, createRng(seed)).body;
      expect([2, 3]).toContain(w3.parts.length);
      w3.parts.forEach((w) => expect(RESERVE_KG as readonly number[]).toContain(w));
      expect(w3.answer).toBe(sum(w3.parts));
      expect(w3.answer).toBeLessThanOrEqual(20);
      const d = measureOf('weigh', 4, createRng(seed)).body;
      expect([d.op, d.unit, d.answer]).toEqual(['sub', 'kg', d.parts[0] - d.parts[1]]);
      expect(d.parts[0]).toBeLessThanOrEqual(20);
      const g = measureOf('weigh', 5, createRng(seed)).body;
      expect(g.unit).toBe('g');
      g.parts.forEach((w) => expect(GRAMS as readonly number[]).toContain(w));
      expect([g.answer, (g.answer as number) % 100]).toEqual([sum(g.parts), 0]);
      expect(g.answer).toBeLessThanOrEqual(1000);
    }
  });

  it('every task has four distinct choices (two of which-is), the answer once among them and right by the model', () => {
    for (const mode of ['cm', 'weigh'] as const) {
      for (let level = 1; level <= 5; level++) {
        for (const seed of SEEDS) {
          const s = measureOf(mode, level, createRng(seed));
          expect(s.body.choices).toHaveLength(level === 1 ? 2 : 4);
          expect(new Set(s.body.choices).size).toBe(s.body.choices.length);
          expect(s.body.choices.filter((c) => c === s.body.answer)).toHaveLength(1);
          expect(measure.answer(s, null, s.body.answer)).toBe('right');
          expect(t(s.prompt)).not.toBe(s.prompt);
        }
      }
    }
  });
});

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';

describe('on the panel', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });
  const tap = (e: Element) => { e.dispatchEvent(new PointerEvent('pointerdown')); };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: quick, hint: quick };
  const wrongs = (answer: unknown) => [...document.querySelectorAll<HTMLElement>('#taskOpts .opt')].filter((o) => o.textContent !== String(answer));

  it('a ruler of the level\'s marks, the thing\'s strip along it; rung 2 counts the marks of its length', async () => {
    const s = measureOf('cm', 3, createRng('ruler'));
    void showTask(s, hooks);
    expect(document.querySelectorAll('#taskStage .ms-mark')).toHaveLength(20);
    expect(document.querySelector('#taskStage .ms-ask')!.textContent).toBe(`? ${t('u_cm')}`);
    const w = wrongs(s.body.answer);
    tap(w[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(w[1]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10 + 750 * 21);
    expect(document.querySelectorAll('#taskStage .ms-mark.hit')).toHaveLength(s.body.parts[0]);
  });

  it('decimetres: rung 2 counts the marks by tens', async () => {
    const s = measureOf('cm', 5, createRng('dm'));
    void showTask(s, hooks);
    const w = wrongs(s.body.answer);
    tap(w[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(w[1]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10 + 750 * 11);
    const badges = [...document.querySelectorAll('#taskStage .ms-mark > i')].map((e) => Number(e.textContent));
    expect(badges.at(-1)).toBe(s.body.answer);
  });

  it('which is heavier: the balance tilted to it, the two things the answers; rung 2 outlines its pan', async () => {
    const s = measureOf('weigh', 1, createRng('tilt'));
    void showTask(s, hooks);
    const stage = document.getElementById('taskStage')!;
    const left = s.body.choices[0] === s.body.thing;           // the heavier one drawn on the left pan
    expect(stage.classList.contains(left ? 'ms-tilt-l' : 'ms-tilt-r')).toBe(true);
    expect(document.querySelector('#taskStage .ms-ask')).toBeNull();
    const w = wrongs(s.body.answer);
    tap(w[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(w[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    expect(document.querySelector('#taskStage .ms-pan.glow .ms-thing')!.textContent).toBe(s.body.answer);
  });

  it('by how many kilograms heavier: rung 2 lays the weights that level the beam, counted on to the heavier one', async () => {
    const s = measureOf('weigh', 4, createRng('more'));
    void showTask(s, hooks);
    const w = wrongs(s.body.answer);
    tap(w[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(w[1]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10 + 750 * 6);
    const laid = [...document.querySelectorAll<HTMLElement>('#taskStage .ms-w')];
    expect(sum(laid.map((e) => Number.parseInt(e.textContent!, 10)))).toBe(s.body.answer);
    expect(Number(laid.at(-1)!.querySelector('i')!.textContent)).toBe(s.body.parts[0]);
    expect(document.getElementById('taskStage')!.className).not.toMatch(/ms-tilt/);
  });
});
