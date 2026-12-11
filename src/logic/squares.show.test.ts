// @vitest-environment happy-dom
/**
 * The shows of "how many figures", of the table of two rules and of the square of pictures (LEARN-33) on a panel of
 * the test's own: what is drawn, how a touch is answered, what each rung of the hint puts on screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import type { PanelCtx, TaskHooks } from '../game/taskviews/panel';
import { figcount } from './figcount';
import { matrix } from './matrix';
import { latin } from './latin';
import { figcountShow } from './figcount.show';
import { matrixShow, SECOND_MS } from './matrix.show';
import { latinShow } from './latin.show';

const spoken = () => Promise.resolve() as Spoken;
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = '<div id="task"><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>'; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tap = (e: Element) => { e.dispatchEvent(new PointerEvent('pointerdown')); };

function panel() {
  const said: number[] = [];
  let solved = 0, good = 0;
  const hooks: TaskHooks = { prompt: () => {}, number: (n) => { said.push(n); }, good: () => { good++; }, wrong: () => spoken(), hint: () => spoken() };
  const c: PanelCtx = {
    stage: document.getElementById('taskStage')!, opts: document.getElementById('taskOpts')!, hooks, wrongs: 0, alive: true, own: -1, hint: null, cheat: () => {}, cond: () => {},
    right() { solved++; c.alive = false; }, wrong() { c.wrongs++; },
  };
  return { c, said, solved: () => solved, good: () => good };
}
const rung = async (c: PanelCtx, k: number, ms = 30_000) => { c.wrongs = Math.max(c.wrongs, k); c.hint!.show(k); await vi.advanceTimersByTimeAsync(ms); };

describe('the show of "how many figures"', () => {
  it.each([1, 2, 3, 4, 5])('stage %i: the picture by its lines, four numbers, the count of rung 2 up to the answer', async (st) => {
    const s = figcount.generate(st, mulberry32(st * 77)), b = s.body, { c, said, solved } = panel();
    figcountShow(s, c);
    const svg = document.querySelector('#taskStage svg') as unknown as SVGSVGElement & { dataset: DOMStringMap };
    expect([svg.dataset.family, svg.dataset.ask, JSON.parse(svg.dataset.lines!)]).toEqual([b.family, b.ask, b.lines]);
    expect(svg.querySelectorAll('line').length).toBe(b.lines.length);
    expect(svg.querySelectorAll('polygon').length).toBe(b.answer);
    expect(all('#taskOpts .opt').map((x) => Number(x.textContent))).toEqual(b.options);
    expect(all('#taskStage button').length).toBe(0);
    await rung(c, 1);
    expect([svg.querySelectorAll('.on').length, all('#task em, #task .pulse').length, said.length]).toEqual([0, 0, 0]);
    // rung 2: one figure filled at a time, the count goes up to the answer and stays there; nothing lit
    c.wrongs = 2; c.hint!.show(2);
    await vi.advanceTimersByTimeAsync(10);
    expect([svg.querySelectorAll('.on').length, document.querySelector('#taskStage em')!.textContent]).toEqual([1, '1']);
    await vi.advanceTimersByTimeAsync(30_000);
    expect([svg.querySelectorAll('.on').length, document.querySelector('#taskStage em')!.textContent]).toEqual([1, String(b.answer)]);
    expect(svg.querySelectorAll('polygon')[b.answer - 1].classList.contains('on')).toBe(true);
    expect(said).toEqual(Array.from({ length: b.answer }, (_, i) => i + 1));
    expect(all('#task .pulse').length).toBe(0);
    await rung(c, 3);
    expect(all('#task .pulse').map((x) => x.textContent)).toEqual([String(b.answer)]);
    tap(all('#taskOpts .opt').find((x) => Number(x.textContent) !== b.answer)!);
    expect([c.wrongs, solved()]).toEqual([4, 0]);
    c.cheat();
    expect(solved()).toBe(1);
  });
});

describe('the show of a table of two rules', () => {
  it.each([1, 2, 3, 4])('stage %i: the cells, a "?" in the empty one, four pictures; rung 2 frames the row, then the column', async (st) => {
    const s = matrix.generate(st, mulberry32(st * 31)), b = s.body, { c, solved } = panel();
    matrixShow(s, c);
    const cells = all('#taskStage .lg-cell');
    expect(cells.map((x) => x.dataset.cell ?? '')).toEqual(b.cells);
    expect([cells[b.at].textContent, cells[b.at].classList.contains('q')]).toEqual(['?', true]);
    // a cell draws as many figures as its key says
    cells.forEach((x, i) => { if (i !== b.at) expect(x.querySelectorAll('svg').length).toBe(Number(b.cells[i].split('*')[1])); });
    const picks = all('#taskOpts .opt');
    expect(picks.map((x) => x.dataset.cell)).toEqual(b.options);
    expect(all('#taskStage button').length).toBe(0);
    await rung(c, 1);
    expect(all('#task .line, #task .pulse').length).toBe(0);
    const r = Math.floor(b.at / b.size), col = b.at % b.size;
    c.wrongs = 2; c.hint!.show(2);
    await vi.advanceTimersByTimeAsync(10);
    expect(cells.map((x) => x.classList.contains('line'))).toEqual(cells.map((_, i) => Math.floor(i / b.size) === r));
    await vi.advanceTimersByTimeAsync(SECOND_MS + 10);
    expect(cells.map((x) => x.classList.contains('line'))).toEqual(cells.map((_, i) => i % b.size === col));
    expect(all('#task .pulse').length).toBe(0);
    await rung(c, 3);
    expect(all('#task .pulse').map((x) => x.dataset.cell)).toEqual([b.answer]);
    tap(picks.find((x) => x.dataset.cell !== b.answer)!);
    expect([c.wrongs, solved()]).toEqual([4, 0]);
    c.cheat();
    expect(solved()).toBe(1);
  });
});

describe('the show of the square of pictures', () => {
  const make = (st: number) => { const s = latin.generate(st, mulberry32(st * 13)), p = panel(); latinShow(s, p.c); return { s, ...p }; };

  it.each([1, 2, 3, 4])('stage %i: given cells are no buttons, empty ones are; the palette has every picture; `cheat` fills the square', (st) => {
    const { s, c, solved, good } = make(st), b = s.body, cells = all('#taskStage .lg-lc');
    expect(cells.map((x) => x.textContent)).toEqual(b.given.map((v) => (v === null ? '' : b.pics[v])));
    expect(cells.map((x) => x.tagName === 'BUTTON')).toEqual(b.given.map((v) => v === null));
    expect(all('#taskOpts .opt').map((x) => x.textContent)).toEqual(b.pics);
    c.cheat();
    expect([solved(), c.wrongs]).toEqual([1, 0]);
    expect(cells.map((x) => x.textContent)).toEqual(b.solved.map((v) => b.pics[v]));
    // every cell filled but the last one rang as a right step
    expect(good()).toBe(b.given.filter((v) => v === null).length - 1);
  });

  it('a cell first and then a picture, or a picture first and then a cell; a picture that does not belong is a mistake', () => {
    const { s, c, solved } = make(3), b = s.body, cells = all('#taskStage .lg-lc'), picks = all('#taskOpts .opt');
    const [one, two] = latin.solution(s, latin.start(s));
    tap(cells[one.cell]);
    expect(cells[one.cell].classList.contains('sel')).toBe(true);
    tap(cells[one.cell]);                               // touched again: let go
    expect(all('#task .sel').length).toBe(0);
    tap(cells[one.cell]); tap(picks[(one.pic + 1) % b.n]);
    expect([c.wrongs, cells[one.cell].textContent, all('#task .sel').length]).toEqual([1, '', 0]);
    tap(cells[one.cell]); tap(picks[one.pic]);
    expect([c.wrongs, cells[one.cell].textContent, solved()]).toEqual([1, b.pics[one.pic], 0]);
    // a full cell takes no touch; a picture first, then its cell
    tap(cells[one.cell]);
    expect(all('#task .sel').length).toBe(0);
    tap(picks[two.pic]);
    expect(picks[two.pic].classList.contains('sel')).toBe(true);
    tap(cells[two.cell]);
    expect([c.wrongs, cells[two.cell].textContent]).toEqual([1, b.pics[two.pic]]);
    c.cheat();
    expect([solved(), c.wrongs]).toEqual([1, 1]);
  });

  it('rung 2 frames the cell told now with its row and column and dims the pictures that are there; rung 3 lights the one left', async () => {
    const { s, c } = make(4), b = s.body, cells = all('#taskStage .lg-lc'), picks = all('#taskOpts .opt');
    const [next] = latin.solution(s, latin.start(s)), r = Math.floor(next.cell / b.n), col = next.cell % b.n;
    await rung(c, 1);
    expect(all('#task .aim, #task .line, #task .used, #task .pulse').length).toBe(0);
    await rung(c, 2);
    expect(cells.map((x) => x.classList.contains('aim'))).toEqual(cells.map((_, i) => i === next.cell));
    expect(cells.map((x) => x.classList.contains('line'))).toEqual(cells.map((_, i) => i !== next.cell && (Math.floor(i / b.n) === r || i % b.n === col)));
    // dimmed: exactly the pictures of its row and column; the one left is the answer, and it is not lit
    const there = new Set(b.given.filter((v, i) => v !== null && i !== next.cell && (Math.floor(i / b.n) === r || i % b.n === col)));
    expect(picks.map((x) => x.classList.contains('used'))).toEqual(b.pics.map((_, k) => there.has(k)));
    expect(picks.filter((x) => !x.classList.contains('used')).map((x) => x.textContent)).toEqual([b.pics[next.pic]]);
    expect(all('#task .pulse').length).toBe(0);
    await rung(c, 3);
    expect(all('#task .pulse')).toEqual([picks[next.pic]]);
    expect(all('#task .used').length).toBe(0);
    // the cell filled: the marks of the hint go, the next mistake is about the next cell
    tap(cells[next.cell]); tap(picks[next.pic]);
    expect(all('#task .aim, #task .line, #task .used, #task .pulse').length).toBe(0);
  });
});
