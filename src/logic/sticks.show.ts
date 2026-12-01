/**
 * The panel show of the sticks (LEARN-33): the field of nests, each nest a button of 44 x 44 at least that no other
 * nest overlaps (`sqZones`, `eqZones`: the layout in whole pixels, checked by the tests), with its stick drawn over it.
 * A touch goes to the model (./sticks.ts) and the field is drawn again from its state.
 *
 * Squares: every whole square is tinted (one made of several cells - framed), a stick that is a side of no square
 * looks apart, and beside the field stands what is asked without a word to read: a sign of the action and as many
 * stick marks as there are sticks to take, add or move - one goes out with each move made - and "squares now -> squares
 * wanted" in numbers. Held upright, a field 3 x 2 is laid out 2 x 3: the same task turned.
 * Equalities: the three digits, the sign and "=" from sticks, and over them the sample of the digits 0-9, never touched.
 *
 * The hint. Rung 2 of the squares (`lh2_sticks_sq`): the squares as they are now are counted aloud one by one, then the
 * squares to come out are framed. Rung 2 of an equality (`lh2_sticks_eq`): the places that change are framed, and in
 * the sample the digit a place holds and the digit it is to become; by the place itself stands a tab "was -> will be"
 * of two small stick digits (the sign: "+ -> −") - read without a word. Rung 3: the next stick of the way to the goal is
 * lit, and once it is lifted - its nest.
 */
import { el, tap, wait, type PanelCtx } from '../game/taskviews/panel';
import { DIGITS, SEGMENTS, SIGN, gridSquares, looseOf, movesOf, readEq, squaresOf, sticks, type EqualityBody, type SquaresBody, type SticksSpec } from './sticks';
import { BEAT_MS, shownHint, stillOn } from './show';

/** A nest on the field: where its button is and which way its stick lies. */
export interface Zone { id: string; x: number; y: number; w: number; h: number; flat: boolean }
/** px: the side of a cell of the grid of squares, and of the button of a nest. */
export const CELL = 88, NEST = 44;
/**
 * The nests of a grid of squares. A stick lies on a line of the grid; its button is the middle 44 px of it, 44 px
 * across: buttons of neighbours never meet. `turned`: the grid laid out with its rows as columns.
 */
export function sqZones(cols: number, rows: number, turned = false): { zones: Zone[]; w: number; h: number } {
  const zones: Zone[] = [], at = (x: number, y: number) => (turned ? { x: y, y: x } : { x, y });
  for (let y = 0; y <= rows; y++) for (let x = 0; x < cols; x++) zones.push({ id: `h${x}.${y}`, ...at(NEST + x * CELL, y * CELL), w: NEST, h: NEST, flat: !turned });
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++) zones.push({ id: `v${x}.${y}`, ...at(x * CELL, NEST + y * CELL), w: NEST, h: NEST, flat: turned });
  const [w, h] = [cols * CELL + NEST, rows * CELL + NEST];
  return turned ? { zones, w: h, h: w } : { zones, w, h };
}
/** px: the box of a digit - two columns of upright nests and a middle column of three flat ones; the gap between boxes. */
export const DIGIT = { w: 132, h: 176 }, GAP = 8;
/** The nests of the seven sticks of a digit inside its box. */
const SEG_ZONE: Record<string, Omit<Zone, 'id'>> = {
  a: { x: 44, y: 0, w: 44, h: 58, flat: true }, g: { x: 44, y: 59, w: 44, h: 58, flat: true }, d: { x: 44, y: 118, w: 44, h: 58, flat: true },
  f: { x: 0, y: 0, w: 44, h: 88, flat: false }, e: { x: 0, y: 88, w: 44, h: 88, flat: false },
  b: { x: 88, y: 0, w: 44, h: 88, flat: false }, c: { x: 88, y: 88, w: 44, h: 88, flat: false },
};
/** px: the room over an equality for the tabs of the hint. */
export const TAB = 34;
/**
 * The nests of an equality "a ± b = c": the digits, the upright stick of the sign between the first two; `eq` - where
 * "=" stands. `stacked` (a phone held upright): "= c" on a row of its own under "a ± b". `tabs`: where the middle of
 * the tab of each digit and of the sign stands - over its place, in the room left over the equality (TAB); the last
 * digit of a stacked equality has its tab beside it, the first row being right over it.
 */
export function eqZones(stacked = false): { zones: Zone[]; w: number; h: number; sign: { x: number; y: number }; eq: { x: number; y: number }; tabs: { x: number; y: number }[] } {
  const zones: Zone[] = [], x1 = DIGIT.w + GAP, x2 = x1 + NEST + GAP, x3 = x2 + DIGIT.w + GAP, x4 = x3 + NEST + GAP;
  const place = stacked ? [{ x: 0, y: 0 }, { x: x2, y: 0 }, { x: NEST + GAP, y: DIGIT.h + GAP }] : [{ x: 0, y: 0 }, { x: x2, y: 0 }, { x: x4, y: 0 }];
  place.forEach((p, i) => { for (const s of SEGMENTS) { const z = SEG_ZONE[s]; zones.push({ ...z, id: `${i}${s}`, x: p.x + z.x, y: p.y + z.y }); } });
  zones.push({ id: SIGN, x: x1, y: 44, w: NEST, h: 88, flat: false });
  const over = (p: { x: number }) => ({ x: p.x + DIGIT.w / 2, y: -TAB / 2 - 2 });
  const tabs = [over(place[0]), over(place[1]), stacked ? { x: place[2].x + DIGIT.w + 68, y: place[2].y + DIGIT.h / 2 } : over(place[2]), { x: x1 + NEST / 2, y: -TAB / 2 - 2 }];
  return stacked ? { zones, w: x2 + DIGIT.w, h: 2 * DIGIT.h + GAP, sign: { x: x1, y: 44 }, eq: { x: 0, y: DIGIT.h + GAP + 44 }, tabs }
    : { zones, w: x4 + DIGIT.w, h: DIGIT.h, sign: { x: x1, y: 44 }, eq: { x: x3, y: 44 }, tabs };
}
const upright = () => typeof matchMedia === 'function' && matchMedia('(max-aspect-ratio: 5/4)').matches;
const px = (e: HTMLElement, z: { x: number; y: number; w?: number; h?: number }) => {
  e.style.left = `${z.x}px`; e.style.top = `${z.y}px`;
  if (z.w !== undefined) e.style.width = `${z.w}px`;
  if (z.h !== undefined) e.style.height = `${z.h}px`;
};
const MODE_SIGN = { take: '−', add: '+', move: '⇄' } as const;
/** A small digit of sticks, never touched: of the sample, and of a tab of the hint. */
function mini(d: number): HTMLElement {
  const g = el('span', 'lg-digit');
  g.dataset.d = String(d);
  for (const s of DIGITS[d]) g.appendChild(el('i', `s-${s}`));
  return g;
}

export function sticksShow(spec: SticksSpec, c: PanelCtx) {
  const b = spec.body, st = sticks.start(spec), sq = b.family === 'sq';
  c.stage.classList.add('lg-sticks');
  const turned = sq && upright() && b.cols > b.rows;
  const lay = sq ? sqZones(b.cols, b.rows, turned) : eqZones(upright());
  const field = el('div', `lg-field lg-${b.family}`);
  field.style.width = `${lay.w}px`; field.style.height = `${lay.h}px`;
  // what the walkthrough reads the task by
  Object.assign(field.dataset, { family: b.family, mode: b.mode, n: String(b.n) }, sq ? { cols: String(b.cols), rows: String(b.rows), want: String(b.want) } : {});
  /** The tints of the squares lie under the nests; the frames of the hint over them. */
  const under = field.appendChild(el('div', 'lg-under'));
  const nests = new Map<string, HTMLElement>();
  for (const z of lay.zones) {
    const n = el('button', `lg-nest ${z.flat ? 'flat' : 'tall'}`);
    n.dataset.slot = z.id; px(n, z);
    n.appendChild(el('i'));
    tap(n, () => touch(z.id));
    field.appendChild(n); nests.set(z.id, n);
  }
  const over = field.appendChild(el('div', 'lg-over'));
  let now: HTMLElement | null = null;
  const marks: HTMLElement[] = [];
  if (sq) {
    // beside the field: the action and its sticks, the squares now and the squares wanted
    const ask = el('div', 'lg-ask'), row = ask.appendChild(el('div', 'lg-moves'));
    row.appendChild(el('b', '', MODE_SIGN[b.mode]));
    for (let i = 0; i < b.n; i++) marks.push(row.appendChild(el('i')));
    const want = ask.appendChild(el('div', 'lg-want'));
    want.appendChild(el('span', 'lg-box'));
    now = want.appendChild(el('b', 'now'));
    want.appendChild(el('span', 'to', '→'));
    want.appendChild(el('b', 'want', String((b as SquaresBody).want)));
    c.stage.append(field, ask);
  } else {
    // the fixed sticks of the sign and of "=", and the sample of the digits over the equality
    const e = lay as ReturnType<typeof eqZones>, bar = (cls: string, at: { x: number; y: number }) => { const x = field.insertBefore(el('span', `lg-fixed ${cls}`), over); px(x, at); };
    bar('minus', e.sign); bar('equals', e.eq);
    const sample = el('div', 'lg-sample');
    sample.setAttribute('aria-hidden', 'true');
    DIGITS.forEach((_, d) => sample.appendChild(mini(d)));
    c.stage.append(sample, field);
  }
  /** Where the corner of a square of the grid is on the field, px. */
  const corner = (x: number, y: number) => (turned ? { x: NEST / 2 + y * CELL, y: NEST / 2 + x * CELL } : { x: NEST / 2 + x * CELL, y: NEST / 2 + y * CELL });
  /** The box of a square given by the nests of its sides. */
  function boxOf(sides: readonly string[]) {
    const hs = sides.filter((s) => s[0] === 'h').map((s) => s.slice(1).split('.').map(Number)), xs = hs.map((p) => p[0]), ys = hs.map((p) => p[1]);
    const a = corner(Math.min(...xs), Math.min(...ys)), k = Math.max(...ys) - Math.min(...ys);
    return { x: a.x, y: a.y, w: k * CELL, h: k * CELL, k };
  }
  /** Rung 3 was reached: the next touch of the way stays lit as she goes on. */
  let lit = false;
  const pulseNext = () => {
    nests.forEach((n) => n.classList.remove('pulse'));
    const [next] = sticks.solution(spec, st);
    if (next) nests.get(next)?.classList.add('pulse');
  };
  function draw() {
    nests.forEach((n, id) => { n.classList.toggle('on', st.on.has(id)); n.classList.toggle('held', st.held === id); n.classList.remove('loose'); });
    field.classList.toggle('holding', st.held !== null);
    under.replaceChildren();
    if (sq) {
      const s = b as SquaresBody, whole = squaresOf(s.cols, s.rows, st.on);
      for (const sides of whole) { const box = boxOf(sides), t = under.appendChild(el('span', `lg-tint${box.k > 1 ? ' big' : ''}`)); px(t, box); }
      for (const id of looseOf(s.cols, s.rows, st.on)) nests.get(id)?.classList.add('loose');
      now!.textContent = String(whole.length);
      const made = movesOf(b, st) + (st.held !== null && b.start.includes(st.held) ? -1 : 0);
      marks.forEach((m, i) => m.classList.toggle('done', i < made));
    }
    if (lit && c.alive) pulseNext();
  }
  function touch(slot: string) {
    if (!c.alive) return;
    const out = sticks.answer(spec, st, slot);
    if (out === 'wrong') { field.classList.add('no'); setTimeout(() => field.classList.remove('no'), 400); }
    if (out === 'wrong') over.replaceChildren();               // the sticks are back at the start: the next rung shows its own
    draw();
    if (out === 'right') { nests.forEach((n) => n.classList.remove('pulse')); c.right(); } else if (out === 'wrong') c.wrong(); else if (out === 'step') c.hooks.good();
  }
  c.cheat = () => { for (const slot of sticks.solution(spec, st)) nests.get(slot)!.dispatchEvent(new PointerEvent('pointerdown')); };
  draw();

  /** Squares, rung 2: the squares as they are now counted aloud one by one, then the ones to come out framed. */
  const keep = async () => {
    const on = stillOn(c), s = b as SquaresBody;
    over.replaceChildren();
    const whole = squaresOf(s.cols, s.rows, st.on);
    for (const [i, sides] of whole.entries()) {
      const box = boxOf(sides), n = over.appendChild(el('span', 'lg-count', String(i + 1)));
      px(n, { x: box.x + box.w / 2, y: box.y + box.h / 2 });
      c.hooks.number(i + 1);
      await wait(BEAT_MS);
      // a newer mistake: its own rung shows what it shows, the count cut short leaves nothing behind
      if (!on()) { over.querySelectorAll('.lg-count').forEach((x) => x.remove()); return; }
    }
    over.replaceChildren();
    const goal = new Set(s.goal);
    for (const sides of gridSquares(s.cols, s.rows).filter((q) => q.every((x) => goal.has(x)))) { const k = over.appendChild(el('span', 'lg-keep')); px(k, boxOf(sides)); }
  };
  /** An equality, rung 2: the places that change framed, and in the sample what each holds and what it is to become. */
  const swap = () => {
    const e = b as EqualityBody, to = readEq(new Set(e.goal));
    over.replaceChildren();
    c.stage.querySelectorAll('.lg-sample .lg-digit').forEach((g) => g.classList.remove('was', 'will'));
    const tab = (at: { x: number; y: number }, was: Node | string, will: Node | string) => { const x = over.appendChild(el('span', 'lg-swap')); px(x, at); x.append(was, el('b', '', '→'), will); };
    if (!to) return;
    const lay2 = lay as ReturnType<typeof eqZones>, places = [0, 1, 2].map((i) => lay2.zones.find((z) => z.id === `${i}f`)!);
    [to.a, to.b, to.c].forEach((d, i) => {
      if (d === e.digits[i]) return;
      const f = over.appendChild(el('span', 'lg-aim')); px(f, { x: places[i].x, y: places[i].y, w: DIGIT.w, h: DIGIT.h });
      c.stage.querySelector(`.lg-sample .lg-digit[data-d="${e.digits[i]}"]`)?.classList.add('was');
      c.stage.querySelector(`.lg-sample .lg-digit[data-d="${d}"]`)?.classList.add('will');
      tab(lay2.tabs[i], mini(e.digits[i]), mini(d));
    });
    if (to.op !== e.op) {
      const f = over.appendChild(el('span', 'lg-aim')); px(f, { x: lay2.sign.x, y: lay2.sign.y, w: NEST, h: 88 });
      tab(lay2.tabs[3], e.op === '+' ? '+' : '−', to.op === '+' ? '+' : '−');
    }
  };
  c.hint = shownHint(spec.hint, null, {
    keepSquares: () => { void keep(); },
    showSwap: swap,
    pulseNext: () => { lit = true; pulseNext(); },
  });
}
