// @vitest-environment happy-dom
/**
 * The shows of the two kinds of row (LEARN-33) on a panel of the test's own: what is drawn, how a touch is answered,
 * and what each rung of the hint puts on screen - rung 1 nothing, rung 2 the steps or the links and no light, rung 3
 * the right answer lit alone.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import type { PanelCtx, TaskHooks } from '../game/taskviews/panel';
import { seq } from './seq';
import { rowfix } from './rowfix';
import { seqShow } from './seq.show';
import { rowfixShow, SECOND_MS } from './rowfix.show';

const spoken = () => Promise.resolve() as Spoken;
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = '<div id="task"><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>'; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

const stage = () => document.getElementById('taskStage')!;
const opts = () => document.getElementById('taskOpts')!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tap = (e: HTMLElement) => { e.dispatchEvent(new PointerEvent('pointerdown')); };

/** A panel as the shows see it: it counts the mistakes and the right answer, and says the numbers it is asked to. */
function panel() {
  const said: number[] = [];
  let solved = 0;
  const hooks: TaskHooks = { prompt: () => {}, number: (n) => { said.push(n); }, good: () => {}, wrong: () => spoken(), hint: () => spoken() };
  const c: PanelCtx = {
    stage: stage(), opts: opts(), hooks, wrongs: 0, alive: true, own: -1, hint: null, cheat: () => {}, cond: () => {},
    right() { solved++; c.alive = false; }, wrong() { c.wrongs++; },
  };
  return { c, said, solved: () => solved };
}
/** Mistake `k` has run its course: the rung of the hint shows what it shows. */
const rung = async (c: PanelCtx, k: number) => { c.hint!.show(k); await vi.advanceTimersByTimeAsync(20_000); };
const find = <T>(make: (i: number) => T, want: (t: T) => boolean) => { for (let i = 0; i < 500; i++) { const t = make(i); if (want(t)) return t; } throw new Error('no such task in 500 seeds'); };
const seqTask = (stage: number, want: (s: ReturnType<typeof seq.generate>) => boolean) => find((i) => seq.generate(stage, mulberry32(stage * 1000 + i)), want);
const rowTask = (stage: number) => rowfix.generate(stage, mulberry32(stage * 1000 + 3));

describe('the show of a row of numbers', () => {
  it.each(['next', 'gap'] as const)('"%s": the numbers and a "?", four answers, the three rungs', async (form) => {
    const s = seqTask(2, (t) => t.body.form === form), b = s.body, { c, said, solved } = panel();
    seqShow(s, c);
    const tiles = all('#taskStage .lg-n');
    // the row with a "?" at the asked place; no number of it is a button
    expect(tiles.map((t) => t.textContent)).toEqual(form === 'next' ? [...b.row.map(String), '?'] : b.row.map((v) => (v === null ? '?' : String(v))));
    expect(tiles.findIndex((t) => t.classList.contains('q'))).toBe(b.at);
    expect(all('#taskStage button').length).toBe(0);
    const buttons = all('#taskOpts .opt');
    expect(buttons.map((x) => Number(x.textContent))).toEqual(b.options);
    // rung 1: the way is said, nothing is shown
    await rung(c, 1);
    expect(all('#task .arc, #task .pulse').length).toBe(0);
    expect(said).toEqual([]);
    // rung 2: the step between every two neighbours, said one by one; nothing lit
    c.wrongs = 2; await rung(c, 2);
    const whole = b.row.map((v) => v ?? b.answer); if (form === 'next') whole.push(b.answer);
    const steps = whole.slice(1).map((v, i) => v - whole[i]);
    expect(all('#taskStage .arc').map((a) => a.textContent)).toEqual(steps.map((d) => (d > 0 ? `+${d}` : `−${-d}`)));
    expect(said).toEqual(steps.map(Math.abs));
    expect(all('#task .pulse').length).toBe(0);
    // rung 3: the right answer lit alone
    c.wrongs = 3; await rung(c, 3);
    expect(all('#task .pulse').map((x) => x.textContent)).toEqual([String(b.answer)]);
    // a wrong answer is a mistake, the right one ends the task; `cheat` gives the right one
    tap(buttons.find((x) => Number(x.textContent) !== b.answer)!);
    expect([c.wrongs, solved()]).toEqual([4, 0]);
    c.cheat();
    expect(solved()).toBe(1);
  });

  it('a wrong number: every number is a button, the wrong one is the answer, the steps shown are the wrong row\'s', async () => {
    const s = seqTask(3, () => true), b = s.body, { c, said, solved } = panel();
    seqShow(s, c);
    const tiles = all('#taskStage button.lg-n');
    expect(tiles.map((t) => Number(t.textContent))).toEqual(b.row);
    expect(all('#taskOpts *').length).toBe(0);
    await rung(c, 1);
    expect(all('#task .arc, #task .pulse').length).toBe(0);
    c.wrongs = 2; await rung(c, 2);
    const shown = b.row as number[], steps = shown.slice(1).map((v, i) => v - shown[i]);
    expect(all('#taskStage .arc').map((a) => a.textContent)).toEqual(steps.map((d) => (d > 0 ? `+${d}` : `−${-d}`)));
    // the wrong number is seen by its steps: they are not all the same, though the right row's are
    expect(new Set(steps).size).toBeGreaterThan(1);
    expect(said).toEqual(steps.map(Math.abs));
    expect(all('#task .pulse').length).toBe(0);
    c.wrongs = 3; await rung(c, 3);
    expect(all('#task .pulse')).toEqual([tiles[b.at]]);
    // a right number touched is a mistake; the wrong one touched is mended and ends the task
    tap(tiles[(b.at + 1) % tiles.length]);
    expect([c.wrongs, solved()]).toEqual([4, 0]);
    tap(tiles[b.at]);
    expect([solved(), tiles[b.at].textContent]).toEqual([1, String(b.answer)]);
  });

  it('two rows through one: rung 2 underlines the two rows apart, each number shows its step from the number two before', async () => {
    const s = seqTask(5, (t) => t.body.rule === 'two'), b = s.body, { c } = panel();
    seqShow(s, c);
    c.wrongs = 2; await rung(c, 2);
    const whole = [...(b.row as number[]), b.answer], tiles = all('#taskStage .lg-n');
    expect(stage().classList.contains('units')).toBe(true);
    expect(tiles.map((t) => t.dataset.u)).toEqual(whole.map((_, i) => String(i % 2)));
    expect(tiles.map((t) => t.querySelector('.arc')?.textContent ?? '')).toEqual(whole.map((v, i) => (i < 2 ? '' : (v - whole[i - 2] > 0 ? `+${v - whole[i - 2]}` : `−${whole[i - 2] - v}`))));
  });

  it('a newer mistake stops the steps of the one before: its own round shows them from the start', async () => {
    const s = seqTask(2, (t) => t.body.form === 'next'), { c } = panel();
    seqShow(s, c);
    c.wrongs = 2; c.hint!.show(2);
    await vi.advanceTimersByTimeAsync(800);
    const before = all('#taskStage .arc').length;
    expect(before).toBeGreaterThan(0);
    c.wrongs = 3;                                  // a newer mistake: rung 3 lights the answer, the count of rung 2 stops
    await vi.advanceTimersByTimeAsync(20_000);
    expect(all('#taskStage .arc').length).toBeLessThanOrEqual(before + 1);
    expect(all('#taskStage .arc').length).toBeLessThan(s.body.row.length);
  });
});

describe('the show of a row of figures', () => {
  it.each([1, 3])('stage %i, a hole: the figures and a "?", three figures to choose from, the three rungs', async (st) => {
    const s = rowTask(st), b = s.body, { c, solved } = panel();
    rowfixShow(s, c);
    const cells = all('#taskStage .it');
    expect(cells.map((x) => (x.classList.contains('q') ? '' : x.querySelector('svg')!.dataset.fig))).toEqual(b.row);
    expect(cells[b.at].textContent).toBe('?');
    expect(all('#taskStage button').length).toBe(0);
    const buttons = all('#taskOpts .opt');
    expect(buttons.map((x) => x.querySelector('svg')!.dataset.fig)).toEqual(b.options);
    await rung(c, 1);
    expect([stage().classList.contains('units'), all('#task .pulse').length]).toEqual([false, 0]);
    // rung 2: the links of the colour; with two features the links of the shape take their place after a while
    const [cu, su] = b.unit.split('/');
    c.wrongs = 2; c.hint!.show(2);
    await vi.advanceTimersByTimeAsync(10);
    expect(stage().classList.contains('units')).toBe(true);
    expect(cells.map((x) => x.dataset.u)).toEqual(cells.map((_, i) => String(i % cu.length)));
    await vi.advanceTimersByTimeAsync(SECOND_MS + 10);
    expect(cells.map((x) => x.dataset.u)).toEqual(cells.map((_, i) => String(i % (su.length > 1 ? su.length : cu.length))));
    expect(all('#task .pulse').length).toBe(0);
    c.wrongs = 3; await rung(c, 3);
    expect(all('#task .pulse').map((x) => x.querySelector('svg')!.dataset.fig)).toEqual([b.answer]);
    tap(buttons.find((x) => x.querySelector('svg')!.dataset.fig !== b.answer)!);
    expect([c.wrongs, solved()]).toEqual([4, 0]);
    c.cheat();
    expect(solved()).toBe(1);
  });

  it.each([2, 4])('stage %i, a wrong figure: every figure is a button, the wrong one is the answer and is mended', async (st) => {
    const s = rowTask(st), b = s.body, { c, solved } = panel();
    rowfixShow(s, c);
    const cells = all('#taskStage button.it');
    expect(cells.map((x) => x.querySelector('svg')!.dataset.fig)).toEqual(b.row);
    expect(all('#taskOpts *').length).toBe(0);
    await rung(c, 1);
    expect([stage().classList.contains('units'), all('#task .pulse').length]).toEqual([false, 0]);
    c.wrongs = 2; await rung(c, 2);
    expect([stage().classList.contains('units'), all('#task .pulse').length]).toEqual([true, 0]);
    c.wrongs = 3; await rung(c, 3);
    expect(all('#task .pulse')).toEqual([cells[b.at]]);
    tap(cells[b.at === 1 ? 2 : 1]);
    expect([c.wrongs, solved()]).toEqual([4, 0]);
    tap(cells[b.at]);
    expect([solved(), cells[b.at].querySelector('svg')!.dataset.fig]).toEqual([1, b.answer]);
    // a touch after the end changes nothing
    tap(cells[0]);
    expect(c.wrongs).toBe(4);
  });
});
