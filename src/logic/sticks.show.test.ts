// @vitest-environment happy-dom
/**
 * The show of the sticks (LEARN-33) on a panel of the test's own: the nests as buttons that never meet, what a touch
 * does to the field, what is asked shown in marks and numbers, and what each rung of the hint puts on screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import type { PanelCtx, TaskHooks } from '../game/taskviews/panel';
import { sticks, type EqualityBody, type SquaresBody, type SticksSpec } from './sticks';
import { CELL, DIGIT, NEST, TAB, eqZones, sqZones, sticksShow, type Zone } from './sticks.show';

const spoken = () => Promise.resolve() as Spoken;
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = '<div id="task"><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>'; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const nest = (id: string) => document.querySelector<HTMLElement>(`.lg-nest[data-slot="${id}"]`)!;
const tap = (id: string) => { nest(id).dispatchEvent(new PointerEvent('pointerdown')); };
const lying = () => all('.lg-nest.on').map((n) => n.dataset.slot!).sort();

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
const rung = async (c: PanelCtx, k: number) => { c.wrongs = Math.max(c.wrongs, k); c.hint!.show(k); await vi.advanceTimersByTimeAsync(30_000); };
const find = (stage: number, want: (s: SticksSpec) => boolean = () => true) => { for (let i = 0; i < 400; i++) { const s = sticks.generate(stage, mulberry32(stage * 500 + i)); if (want(s)) return s; } throw new Error('no such task'); };
const overlap = (a: Zone, b: Zone) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the nests of the sticks', () => {
  it.each([[2, 2, false], [3, 1, false], [3, 2, false], [3, 2, true], [3, 1, true]] as const)('a grid %i x %i (turned: %s): every nest 44 x 44, none meets another, all inside the field', (cols, rows, turned) => {
    const { zones, w, h } = sqZones(cols, rows, turned);
    expect([CELL, NEST]).toEqual([88, 44]);
    expect(zones.length).toBe(cols * (rows + 1) + rows * (cols + 1));
    expect(new Set(zones.map((z) => z.id)).size).toBe(zones.length);
    for (const z of zones) {
      expect(z.w >= 44 && z.h >= 44, z.id).toBe(true);
      expect(z.x >= 0 && z.y >= 0 && z.x + z.w <= w && z.y + z.h <= h, z.id).toBe(true);
    }
    for (const [i, a] of zones.entries()) for (const b of zones.slice(i + 1)) expect(overlap(a, b), `${a.id} and ${b.id}`).toBe(false);
    // the field of 3 x 2 is 308 x 220, as the card says; turned - 220 x 308
    expect([w, h]).toEqual(turned ? [rows * 88 + 44, cols * 88 + 44] : [cols * 88 + 44, rows * 88 + 44]);
    // a stick laid along a row of the grid lies flat; turned, it stands
    expect(zones.find((z) => z.id === 'h0.0')!.flat).toBe(!turned);
    expect(zones.find((z) => z.id === 'v0.0')!.flat).toBe(turned);
  });

  it.each([false, true])('an equality (stacked: %s): 22 nests of 44 px at least, none meets another; side by side it is 516 px wide, stacked 324', (stacked) => {
    const { zones, w, h, sign, eq, tabs } = eqZones(stacked);
    expect(zones.length).toBe(22);
    for (const z of zones) {
      expect(z.w >= 44 && z.h >= 44, z.id).toBe(true);
      expect(z.x >= 0 && z.y >= 0 && z.x + z.w <= w && z.y + z.h <= h, z.id).toBe(true);
    }
    for (const [i, a] of zones.entries()) for (const b of zones.slice(i + 1)) expect(overlap(a, b), `${a.id} and ${b.id}`).toBe(false);
    expect(DIGIT).toEqual({ w: 132, h: 176 });
    expect([w, h]).toEqual(stacked ? [324, 360] : [516, 176]);
    // "=" stands off every nest; the sign's fixed stick stands on its own nest
    const mark = { id: '=', x: eq.x, y: eq.y, w: 44, h: 88, flat: false };
    expect(zones.some((z) => overlap(z, mark))).toBe(false);
    expect([sign.x, sign.y]).toEqual([zones.find((z) => z.id === 'op')!.x, zones.find((z) => z.id === 'op')!.y]);
    // the tabs of the hint: one a digit and one for the sign, over the equality - or beside the last digit when stacked - off every nest
    expect(tabs.length).toBe(4);
    for (const p of tabs) expect(zones.some((z) => overlap(z, { id: 'tab', x: p.x - 40, y: p.y - TAB / 2, w: 80, h: TAB, flat: true })), JSON.stringify(p)).toBe(false);
  });
});

describe('the show of the squares', () => {
  it('taking: the sticks of the start lie, what is asked stands in marks and numbers, a touch takes a stick and gives it back', () => {
    const s = find(2, (t) => t.body.n === 2 && (t.body as SquaresBody).cols === 3), b = s.body as SquaresBody, { c, solved, good } = panel();
    sticksShow(s, c);
    const field = document.querySelector<HTMLElement>('.lg-field')!;
    expect([field.dataset.family, field.dataset.mode, field.dataset.n, field.dataset.want, field.dataset.cols, field.dataset.rows]).toEqual(['sq', 'take', '2', String(b.want), '3', '2']);
    expect(all('.lg-nest').length).toBe(b.slots.length);
    expect(lying()).toEqual([...b.start].sort());
    // "- | |" and "8 -> want": the sign of the action, as many marks as sticks, the squares now and wanted
    expect([document.querySelector('.lg-moves b')!.textContent, all('.lg-moves i').length, document.querySelector('.lg-want .now')!.textContent, document.querySelector('.lg-want .want')!.textContent])
      .toEqual(['−', 2, String(b.now), String(b.want)]);
    expect(all('.lg-tint').length).toBe(b.now);
    expect(all('.lg-tint.big').length).toBe(2);
    expect(all('#taskOpts *').length).toBe(0);
    const [one, two] = b.start.filter((x) => !b.goal.includes(x));
    tap(one);
    expect([nest(one).classList.contains('on'), all('.lg-moves i.done').length, good()]).toEqual([false, 1, 1]);
    // the count of the squares follows the sticks, and a stick left a side of no square looks apart
    expect(Number(document.querySelector('.lg-want .now')!.textContent)).toBeLessThan(b.now);
    tap(one);
    expect([lying(), all('.lg-moves i.done').length, document.querySelector('.lg-want .now')!.textContent, all('.lg-nest.loose').length]).toEqual([[...b.start].sort(), 0, String(b.now), 0]);
    tap(one); tap(two);
    expect([solved(), c.wrongs, lying()]).toEqual([1, 0, [...b.goal].sort()]);
    expect(document.querySelector('.lg-want .now')!.textContent).toBe(String(b.want));
    // a touch after the end changes nothing
    tap(b.goal[0]);
    expect(lying()).toEqual([...b.goal].sort());
  });

  it('a wrong last stick is a mistake: the sticks lie as at the start again', () => {
    const s = find(2, (t) => t.body.n === 1 && (t.body as SquaresBody).cols === 2), b = s.body as SquaresBody, { c, solved } = panel();
    sticksShow(s, c);
    // an outer stick of a grid 2 x 2 leaves a loose one: not taken
    tap('h0.0');
    expect([c.wrongs, solved(), lying()]).toEqual([1, 0, [...b.start].sort()]);
    c.cheat();
    expect([solved(), c.wrongs]).toEqual([1, 1]);
  });

  it('moving: a stick lifted is shown lifted, the empty nests show where it may go, `cheat` moves them all', () => {
    const s = find(5), b = s.body as SquaresBody, { c, solved } = panel();
    sticksShow(s, c);
    const from = b.start.filter((x) => !b.goal.includes(x))[0];
    tap(from);
    expect([nest(from).classList.contains('held'), nest(from).classList.contains('on'), document.querySelector('.lg-field')!.classList.contains('holding')]).toEqual([true, false, true]);
    // lifted is half a move: no mark goes out yet
    expect(all('.lg-moves i.done').length).toBe(0);
    tap(from);
    expect([all('.lg-nest.held').length, lying()]).toEqual([0, [...b.start].sort()]);
    c.cheat();
    expect([solved(), c.wrongs, lying()]).toEqual([1, 0, [...b.goal].sort()]);
    expect(document.querySelector('.lg-moves b')!.textContent).toBe('⇄');
  });

  it.each([1, 2, 3, 5])('stage %i: rung 1 shows nothing, rung 2 counts the squares and frames the ones to come out, rung 3 lights the next touch', async (stage) => {
    const s = find(stage), b = s.body as SquaresBody, { c, said, solved } = panel();
    sticksShow(s, c);
    await rung(c, 1);
    expect(all('.lg-count, .lg-keep, .pulse').length).toBe(0);
    expect(said).toEqual([]);
    // rung 2: the squares as they are now counted aloud, then as many frames as squares are wanted; nothing lit
    c.wrongs = 2; c.hint!.show(2);
    await vi.advanceTimersByTimeAsync(10);
    expect(all('.lg-count').map((x) => x.textContent)).toEqual(['1']);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(said).toEqual(Array.from({ length: b.now }, (_, i) => i + 1));
    expect([all('.lg-count').length, all('.lg-keep').length, all('.pulse').length]).toEqual([0, b.want, 0]);
    // rung 3: the first touch of the way lit; once made, the next one
    const way = sticks.solution(s, sticks.start(s));
    await rung(c, 3);
    expect(all('.pulse').map((x) => x.dataset.slot)).toEqual([way[0]]);
    for (const [k, slot] of way.entries()) {
      tap(slot);
      expect(all('.pulse').map((x) => x.dataset.slot), `after touch ${k}`).toEqual(k + 1 < way.length ? [way[k + 1]] : []);
    }
    expect([solved(), c.wrongs]).toEqual([1, 3]);
  });

  it('a newer mistake cuts the count of rung 2 short and leaves no number behind', async () => {
    const s = find(2), { c } = panel();
    sticksShow(s, c);
    c.wrongs = 2; c.hint!.show(2);
    await vi.advanceTimersByTimeAsync(800);
    expect(all('.lg-count').length).toBeGreaterThan(0);
    c.wrongs = 3;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(all('.lg-count, .lg-keep').length).toBe(0);
  });

  it('held upright a field wider than high is laid out turned: its width is that of two cells', () => {
    const real = globalThis.matchMedia;
    globalThis.matchMedia = ((q: string) => ({ matches: q.includes('max-aspect-ratio') })) as unknown as typeof matchMedia;
    try {
      const s = find(2, (t) => (t.body as SquaresBody).cols === 3), { c } = panel();
      sticksShow(s, c);
      const field = document.querySelector<HTMLElement>('.lg-field')!;
      expect([field.style.width, field.style.height]).toEqual(['220px', '308px']);
      c.cheat();
      expect(lying()).toEqual([...s.body.goal].sort());
    } finally { globalThis.matchMedia = real; }
  });
});

describe('the show of an equality', () => {
  it.each([4, 6, 7, 8])('stage %i: the digits, the sign and the sample; a stick lifted and put; the three rungs', async (stage) => {
    const s = find(stage), b = s.body as EqualityBody, { c, solved } = panel();
    sticksShow(s, c);
    expect(document.querySelector<HTMLElement>('.lg-field')!.dataset.family).toBe('eq');
    expect(all('.lg-nest').length).toBe(22);
    expect(lying()).toEqual([...b.start].sort());
    // the sample: the ten digits, each with as many sticks as the digit has; nothing of it is a button
    expect(all('.lg-sample .lg-digit').map((g) => g.children.length)).toEqual([6, 2, 5, 5, 4, 5, 6, 3, 7, 6]);
    expect(all('.lg-sample button').length).toBe(0);
    expect(all('.lg-fixed').length).toBe(2);
    expect(all('.lg-ask, #taskOpts *').length).toBe(0);
    await rung(c, 1);
    expect(all('.lg-aim, .lg-swap, .was, .will, .pulse').length).toBe(0);
    // rung 2: every place that changes framed; in the sample what it holds and what it becomes; nothing lit
    await rung(c, 2);
    const from = b.start.find((x) => !b.goal.includes(x))!, to = b.goal.find((x) => !b.start.includes(x))!;
    const places = new Set([from, to].map((x) => (x === 'op' ? 'op' : x[0])));
    expect(all('.lg-aim').length).toBe(places.size);
    // by every place that changes - a tab "was -> will be": two small digits, or the two signs; no word in it
    const tabs = all('.lg-swap');
    expect(tabs.length).toBe(places.size);
    const digitTabs = tabs.filter((x) => x.querySelector('.lg-digit'));
    for (const x of digitTabs) {
      const [was, will] = [...x.querySelectorAll<HTMLElement>('.lg-digit')].map((g) => Number(g.dataset.d));
      expect(b.digits.includes(was) && was !== will).toBe(true);
      expect(x.textContent).toBe('→');
    }
    if (places.has('op')) expect(tabs.find((x) => !x.querySelector('.lg-digit'))!.textContent).toBe(b.op === '+' ? '+→−' : '−→+');
    const digits = [...places].filter((p) => p !== 'op').length;
    expect([all('.lg-digit.was').length >= 1, all('.lg-digit.will').length >= 1]).toEqual([digits > 0, digits > 0]);
    expect(all('.lg-digit.was').map((g) => Number(g.dataset.d)).every((d) => b.digits.includes(d))).toBe(true);
    expect(all('.pulse').length).toBe(0);
    // rung 3: the stick to lift is lit; lifted - its nest
    await rung(c, 3);
    expect(all('.pulse').map((x) => x.dataset.slot)).toEqual([from]);
    tap(from);
    expect([nest(from).classList.contains('held'), all('.pulse').map((x) => x.dataset.slot)]).toEqual([true, [to]]);
    tap(to);
    expect([solved(), c.wrongs, lying(), all('.pulse').length]).toEqual([1, 3, [...b.goal].sort(), 0]);
  });

  it('a stick put where the equality does not come true is a mistake, and the sticks lie as at the start', () => {
    const s = find(4), b = s.body as EqualityBody, { c, solved } = panel();
    sticksShow(s, c);
    const from = b.start.find((x) => !b.goal.includes(x))!, to = b.goal.find((x) => !b.start.includes(x))!;
    const other = b.slots.find((x) => !b.start.includes(x) && x !== to && x[0] !== from[0])!;
    tap(from); tap(other);
    expect([c.wrongs, solved(), lying(), all('.lg-nest.held').length]).toEqual([1, 0, [...b.start].sort(), 0]);
    c.cheat();
    expect([solved(), c.wrongs]).toEqual([1, 1]);
  });
});
