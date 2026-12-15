// @vitest-environment happy-dom
/**
 * The steps «things → picture → numbers» (src/game/tasks/cpa.ts, the customer's word of 2026-11-27): the step of each
 * world, one lower for a weak skill, the lever of the walkthrough; and the show of "sub" at each step - the picture
 * never gives the answer away before it is given, the hints show the things at every step.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../../core/util';
import type { Spoken } from '../../core/audio';
import { CPA, CPA_LOW } from '../../core/tuning';
import { addStrings } from '../../ui/strings';
import { strings } from '../tasks/strings-cpa';
import { cpaFor, cpaHold, cpaOf, setCpaWorld, worldCpa } from '../tasks/cpa';
import { runTask, type TaskHooks } from './panel';
import { sub } from '../tasks/sub';
import { gap } from '../tasks/gap';
import { measure } from '../tasks/measure';
import { TOP } from '../tasks/count';
import { scatterAt } from './count';

addStrings(strings, false);
const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const realTimeout = setTimeout;
const breathe = () => new Promise<void>((resolve) => { realTimeout(resolve, 0); });
const stage = () => document.getElementById('taskStage')!;
const opts = () => document.getElementById('taskOpts')!;
const all = (sel: string) => [...stage().querySelectorAll<HTMLElement>(sel)];
const down = (e: Element) => e.dispatchEvent(new PointerEvent('pointerdown'));
const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: () => Promise.resolve() as Spoken, hint: () => Promise.resolve() as Spoken };

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; cpaHold.step = null; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; cpaHold.step = null; });

describe('the step of a task', () => {
  it('the world\'s: the fairies 1, the forest and the sea 2, the Sweet Land and the sky 3', () => {
    expect(CPA).toEqual({ fairy: 1, forest: 2, sea: 2, sweet: 3, sky: 3 });
    for (const [w, s] of Object.entries(CPA)) expect(cpaFor(w, CPA_LOW + 1)).toBe(s);
  });
  it('one lower while the skill is at CPA_LOW or under, never below 1', () => {
    expect(CPA_LOW).toBe(2);
    expect(cpaFor('sky', 2)).toBe(2);
    expect(cpaFor('sky', 3)).toBe(3);
    expect(cpaFor('forest', 1)).toBe(1);
    expect(cpaFor('fairy', 1)).toBe(1);
  });
  it('the hub: the highest step of the worlds she has been in', () => {
    expect(worldCpa('hub', [])).toBe(1);
    expect(worldCpa('hub', ['fairy', 'forest'])).toBe(2);
    expect(worldCpa('hub', ['fairy', 'hub', 'sweet', 'sea'])).toBe(3);
  });
  it('read from the world played; the walkthrough\'s lever over it', () => {
    const back = setCpaWorld(() => 'sea', () => []);
    expect(cpaOf(4)).toBe(2);
    cpaHold.step = 3;
    expect(cpaOf(4)).toBe(3);
    back();
    cpaHold.step = null;
    expect(cpaOf(4)).toBe(1);
  });
});

/** Opens "sub" of `level` with `seed` at the step `step`. */
function open(step: 1 | 2 | 3, level = 2, seed = 3) {
  cpaHold.step = step;
  const spec = sub.generate(level, mulberry32(seed));
  void runTask('sub', level, hooks, mulberry32(seed));
  const right = [...opts().querySelectorAll<HTMLElement>('.opt')].find((b) => b.textContent === String(spec.body.answer))!;
  const wrong = [...opts().querySelectorAll<HTMLElement>('.opt')].find((b) => b !== right)!;
  return { spec, right, wrong };
}

describe('"sub" by the step', () => {
  it('1: drawn as step 2 - the things all coloured, "− k" by the basket (greyed things gave the answer away, 2026-12-15)', async () => {
    const { spec, right } = open(1);
    expect(all('.it')).toHaveLength(spec.body.total);
    expect(all('.it.gone')).toHaveLength(0);
    expect(stage().querySelector('.cpa-basket:not(.closed) .cpa-k')!.textContent).toBe(`− ${spec.body.gone}`);
    down(right);
    expect(all('.it.taken')).toHaveLength(spec.body.gone);
  });

  it('2: every thing coloured, "− k" by the basket; the k go into it only after the answer', async () => {
    const { spec, right } = open(2);
    expect(all('.it')).toHaveLength(spec.body.total);
    expect(all('.it.gone')).toHaveLength(0);
    expect(all('.it.taken')).toHaveLength(0);
    expect(stage().querySelector('.cpa-basket:not(.closed) .cpa-k')!.textContent).toBe(`− ${spec.body.gone}`);
    down(right);
    expect(all('.it.taken')).toHaveLength(spec.body.gone);
  });

  it('3: "Було N, k забрали" by a closed basket, no thing seen until the answer', () => {
    const { spec, right } = open(3);
    expect(stage().querySelector('.cpa-line')!.textContent).toBe(`Було ${spec.body.total}, ${spec.body.gone} забрали`);
    expect(stage().querySelector('.cpa-basket.closed')).not.toBeNull();
    expect(stage().querySelector('.cpa-things')!.classList.contains('hid')).toBe(true);
    down(right);
    expect(stage().querySelector('.cpa-things')!.classList.contains('hid')).toBe(false);
    expect(all('.it.taken')).toHaveLength(spec.body.gone);
  });

  it('a mistake opens nothing; the counting rung of the hint shows the picture of the first step at 2 and 3', async () => {
    for (const step of [2, 3] as const) {
      document.body.innerHTML = MARKUP;
      const { spec, wrong } = open(step);
      down(wrong);
      // the first rung of the hint is its words alone (LEARN-10): still nothing given away
      for (let i = 0; i < 10; i++) { await vi.advanceTimersByTimeAsync(500); await breathe(); }
      expect(all('.it.gone')).toHaveLength(0);
      if (step === 3) expect(stage().querySelector('.cpa-things')!.classList.contains('hid')).toBe(true);
      down(wrong);   // the second rung counts the things left
      for (let i = 0; i < 20 && all('.it.gone').length === 0; i++) { await vi.advanceTimersByTimeAsync(500); await breathe(); }
      expect(all('.it.gone'), `step ${step}`).toHaveLength(spec.body.gone);
      expect(stage().querySelector('.cpa-things')!.classList.contains('hid')).toBe(false);
    }
  });
});

// The class of the mistake (the customer, 2026-12-15: "было 5 жуков, 4 улетело... четыре серых жука и один яркий"): no
// thing is marked as gone before the answer or the counting rung of a hint - every show of a take away, every step.
describe('no take away shows its answer before the answer or a hint', () => {
  it('"measure" in litres (a barrel, some poured out): nothing crossed, the pour told by the barrel, crossed by the answer', () => {
    let tried = 0;
    for (let seed = 1; seed <= 60 && tried < 6; seed++) {
      document.body.innerHTML = MARKUP;
      const spec = measure.generate(4, mulberry32(seed));
      if (spec.body.mode !== 'vol' || spec.body.op !== 'sub') continue;
      tried++;
      void runTask('measure', 4, hooks, mulberry32(seed));
      expect(all('.ms-out'), `seed ${seed}`).toHaveLength(0);
      expect(stage().querySelector('.ms-pour')!.textContent).toMatch(new RegExp(`− ${spec.body.parts[1]}\\b`));
      const right = [...opts().querySelectorAll<HTMLElement>('.opt')].find((b) => b.textContent === String(spec.body.answer))!;
      down(right);
      expect(all('.ms-out'), `seed ${seed}: after the answer`).toHaveLength(spec.body.parts[1]);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('"gap" (the missing number of a take away): nothing greyed, the things go grey by the answer', async () => {
    for (const seed of [1, 2, 3, 4]) {
      document.body.innerHTML = MARKUP;
      const spec = gap.generate(1, mulberry32(seed));
      void runTask('gap', 1, hooks, mulberry32(seed));
      expect(all('.gone'), `seed ${seed}`).toHaveLength(0);
      const right = [...opts().querySelectorAll<HTMLElement>('.opt')].find((b) => b.textContent === String(spec.body.answer))!;
      down(right);
      expect(all('.it.gone'), `seed ${seed}: after the answer`).toHaveLength(spec.body.answer);
    }
  });

  it('"sub" at every level (things, ten frames, tens) and every step', () => {
    for (const level of [1, 2, 3, 4, 5, 6, 7, 8]) for (const step of [1, 2, 3] as const) {
      document.body.innerHTML = MARKUP;
      open(step, level, 11);
      expect(all('.gone'), `level ${level}, step ${step}`).toHaveLength(0);
      if (step < 3) expect(stage().querySelector('.cpa-basket'), `level ${level}, step ${step}`).not.toBeNull();
    }
  });
});

/** Opens `type` of `level` with `seed` at `step`; the right and a wrong answer button (none for compare). */
async function openType(type: 'add' | 'count' | 'compare' | 'neighbors' | 'missing', step: 1 | 2 | 3, level = 2, seed = 5) {
  document.body.innerHTML = MARKUP;
  cpaHold.step = step;
  const { generate } = await import('../tasks');
  const spec = generate(type, level, mulberry32(seed));
  void runTask(type, level, hooks, mulberry32(seed));
  const answer = (spec.body as { answer?: number }).answer;
  const right = [...opts().querySelectorAll<HTMLElement>('.opt')].find((b) => b.textContent === String(answer));
  return { spec, right };
}
const shownItems = () => all('.it').filter((e) => !e.closest('.cpa-asnum, .hid'));

describe('the other number tasks by the step', () => {
  it('"add": 1 - two groups of things; 2 - the first group its number; 3 - both numbers; the answer opens the things', async () => {
    const one = await openType('add', 1);
    expect(all('.cpa-asnum')).toHaveLength(0);
    expect(shownItems()).toHaveLength(all('.it').length);
    const two = await openType('add', 2);
    const a = (two.spec.body as { a: number }).a;
    expect(all('.cpa-asnum').map((g) => g.dataset.n)).toEqual([String(a)]);
    expect(shownItems()).toHaveLength(all('.it').length - a);
    const three = await openType('add', 3);
    expect(all('.cpa-asnum')).toHaveLength(2);
    expect(shownItems()).toHaveLength(0);
    down(three.right!);
    expect(all('.cpa-asnum')).toHaveLength(0);
    void one;
  });

  it('"count": 2 - scattered; 3 - shown for a moment, then hidden; «Ще раз» shows them again; the answer opens them', async () => {
    await openType('count', 2);
    expect(stage().classList.contains('cpa-scatter')).toBe(true);
    const three = await openType('count', 3);
    const box = () => stage().querySelector('.cpa-things')!;
    expect(box().classList.contains('hid')).toBe(false);
    await vi.advanceTimersByTimeAsync(2100);
    expect(box().classList.contains('hid')).toBe(true);
    down(stage().querySelector('.cpa-again')!);
    expect(box().classList.contains('hid')).toBe(false);
    await vi.advanceTimersByTimeAsync(2100);
    expect(box().classList.contains('hid')).toBe(true);
    down(three.right!);
    await vi.advanceTimersByTimeAsync(2100);
    expect(box().classList.contains('hid')).toBe(false);
  });

  it('"count" 3: once the hint has opened the things they stay, «Ще раз» does not hide them while the cat counts', async () => {
    const { right } = await openType('count', 3);
    const box = () => stage().querySelector('.cpa-things')!;
    const wrong = [...opts().querySelectorAll<HTMLElement>('.opt')].find((b) => b !== right)!;
    down(wrong); for (let i = 0; i < 10; i++) { await vi.advanceTimersByTimeAsync(500); await breathe(); }
    down(wrong); for (let i = 0; i < 10 && box().classList.contains('hid'); i++) { await vi.advanceTimersByTimeAsync(500); await breathe(); }
    expect(box().classList.contains('hid')).toBe(false);
    down(stage().querySelector('.cpa-again')!);
    await vi.advanceTimersByTimeAsync(2100);
    expect(box().classList.contains('hid')).toBe(false);
  });

  it('"compare": 2 - the bigger number in small things, the smaller in big ones; 3 - the numbers', async () => {
    const two = await openType('compare', 2);
    const sizes = (two.spec.body as { groups: [number, number] }).groups;
    if (sizes[0] !== sizes[1]) {
      const big = sizes[0] > sizes[1] ? 0 : 1;
      const groups = all('.group');
      expect(groups[big].classList.contains('cpa-small')).toBe(true);
      expect(groups[1 - big].classList.contains('cpa-big')).toBe(true);
    }
    await openType('compare', 3);
    expect(all('.group.digits')).toHaveLength(2);
    expect(all('.it')).toHaveLength(0);
  });

  it('"neighbors": 2 - the track without its other numbers; 3 - the number and "?" alone; the hint shows the track', async () => {
    await openType('neighbors', 2, 4);
    expect(all('.cell.cpa-off')).toHaveLength(3);
    await openType('neighbors', 3, 4);
    expect(all('.cell').filter((x) => !x.classList.contains('hidden'))).toHaveLength(2);
  });

  it('"missing": 2 and 3 - the known addend as its number', async () => {
    const two = await openType('missing', 2, 3);
    expect(all('.cpa-asnum').map((g) => g.dataset.n)).toEqual([String((two.spec.body as { a: number }).a)]);
    await openType('missing', 1, 3);
    expect(all('.cpa-asnum')).toHaveLength(0);
  });

  it('the panel kept from task to task: a task at step 1 after one at step 3 carries no mark of step 3', async () => {
    await openType('add', 3);
    expect(stage().dataset.cpa).toBe('3');
    // ("sub" is drawn at step 2 at the least: its step 1 is gone, see the class test below)
    for (const type of ['add', 'count', 'compare', 'neighbors', 'missing'] as const) {
      await openType(type, 3);
      cpaHold.step = 1;
      void runTask(type, type === 'neighbors' ? 4 : 2, hooks, mulberry32(3));
      expect(stage().dataset.cpa, type).toBeUndefined();
    }
  });

  it('no step limits the time of an answer or counts a mistake: an hour open at every step (LEARN-14)', async () => {
    for (const type of ['sub', 'add', 'count', 'compare', 'neighbors', 'missing'] as const) {
      for (const step of [1, 2, 3] as const) {
        document.body.innerHTML = MARKUP;
        cpaHold.step = step;
        let done = false;
        void runTask(type, type === 'neighbors' ? 4 : 3, hooks, mulberry32(7)).then(() => { done = true; });
        await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
        expect(done, `${type} ${step}`).toBe(false);
        expect(opts().querySelectorAll('.opt.no').length + stage().querySelectorAll('.no').length, `${type} ${step}`).toBe(0);
      }
    }
  });
});

/**
 * The scatter of the step of the picture (count) moves its things past their margins: its stage keeps the moves inside
 * its own box, so the buttons on the panel's edge ("close", the help), which stop at the stage's top, never lie over a
 * thing. The walkthrough sees a move over the stage's top only when the rows fill the stage - ten things on the runner,
 * not on a Mac, whose emoji are narrower - so the room is held here by the numbers themselves (2026-12-05).
 */
describe('the scatter stays inside its stage', () => {
  it('the padding of a scatter\'s stage covers the moves past the things\' margins and the number counted on a thing', () => {
    const css = readFileSync(join(__dirname, 'cpa.css'), 'utf8'), main = readFileSync(join(__dirname, '../../style.css'), 'utf8');
    const margin = /\.cpa-scatter \.it \{[^}]*margin: (\d+)px (\d+)px;/.exec(css), pad = /\.t-stage\.cpa-scatter \{ padding: (\d+)px (\d+)px (\d+)px;/.exec(css);
    const badge = /\.it i, \.group em \{[^}]*right: -(\d+)px; top: -(\d+)px;/.exec(main);
    expect([margin, pad, badge].every(Boolean)).toBe(true);
    const [my, mx] = [Number(margin![1]), Number(margin![2])], [top, side, bottom] = [Number(pad![1]), Number(pad![2]), Number(pad![3])];
    const [bx, by] = [Number(badge![1]), Number(badge![2])];
    const moves = Array.from({ length: TOP }, (_, i) => scatterAt(i));
    const up = Math.max(...moves.map(([, dy]) => -dy)), down = Math.max(...moves.map(([, dy]) => dy)), across = Math.max(...moves.map(([dx]) => Math.abs(dx)));
    expect(top, `up ${up} px past a margin of ${my}, the counted number ${by} px over the thing`).toBeGreaterThanOrEqual(up - my + by);
    expect(bottom, `down ${down} px past a margin of ${my}`).toBeGreaterThanOrEqual(down - my);
    expect(side, `across ${across} px past a margin of ${mx}, the counted number ${bx} px out at the side`).toBeGreaterThanOrEqual(across - mx + bx);
  });

  it('no rule of the main sheet takes the top of a scatter\'s stage away: the line of the condition over it did (2026-12-12)', () => {
    // `.t-cond + .t-stage { padding-top: 0 }` of a low window outweighed `.t-stage.cpa-scatter` (the same weight, a later
    // sheet): the things of a count of level 3 moved 14 px over the stage's top on the phone
    const main = readFileSync(join(__dirname, '../../style.css'), 'utf8');
    const zeroing = [...main.matchAll(/([^{}]*\.t-stage[^{}]*)\{[^}]*padding(?:-top)?: 0[;\s}]/g)].map((m) => m[1].trim());
    expect(zeroing.filter((sel) => sel.includes('+') && !sel.includes(':not(.cpa-scatter)'))).toEqual([]);
  });

  it('no thing of a scatter lies over another: the gaps of its stage take the moves of two neighbours toward each other', () => {
    // Wherever the rows break (the width of the screen and of its emoji decide it: ten things of a count went in two rows
    // on the runner and in one on a Mac, 2026-12-05), two neighbours of a row and two things of rows one over the other
    // may move toward each other by all the moves have between them. Their margins and the stage's gaps take it.
    const css = readFileSync(join(__dirname, 'cpa.css'), 'utf8');
    const margin = /\.cpa-scatter \.it \{[^}]*margin: (\d+)px (\d+)px;/.exec(css), gap = /\.t-stage\.cpa-scatter \{[^}]*gap: (\d+)px (\d+)px;/.exec(css);
    expect([margin, gap].every(Boolean)).toBe(true);
    const [my, mx] = [Number(margin![1]), Number(margin![2])], [rows, cols] = [Number(gap![1]), Number(gap![2])];
    const moves = Array.from({ length: TOP }, (_, i) => scatterAt(i));
    const dxs = moves.map(([dx]) => dx), dys = moves.map(([, dy]) => dy);
    const across = Math.max(...dxs) - Math.min(...dxs), down = Math.max(...dys) - Math.min(...dys);
    expect(2 * mx + cols, `neighbours of a row: ${across} px toward each other, margins 2 x ${mx}, the gap ${cols}`).toBeGreaterThanOrEqual(across);
    expect(2 * my + rows, `rows one over the other: ${down} px toward each other, margins 2 x ${my}, the gap ${rows}`).toBeGreaterThanOrEqual(down);
  });
});
