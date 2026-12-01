/**
 * The sticks (LEARN-33, the skills of patterns and of putting together): one field of nests, some of them holding a
 * stick, and sticks to take away, to add or to move. Two families on the same field and the same touches.
 *
 * Squares on a grid (`sq`, a grid of 3 x 2 cells at most, or a strip of up to 4 cells): take, add or move `n` sticks so that `want` squares are
 * left. A square of any size counts. A layout is taken when it has exactly `want` squares and every stick is a side of
 * some square (`squaresOf`, `looseOf`) - any such layout, not one in particular.
 * Equalities of stick digits (`eq`, seven nests a digit, one-digit numbers): move one stick so that "a + b = c" or
 * "a - b = c" comes true. Any true equality of real digits is taken (`readEq`).
 *
 * The stages, one ladder for both (set after the trial on the child of 2026-12-01: she knew the stick digits and read
 * the equalities, did not find the stick of a false one by herself, and counted the four small squares of a grid 2 x 2
 * without the large one):
 *   1 - take, from a strip of 2, 3 or 4 cells: no square of several cells there;
 *   2 - take, from a grid 2 x 2 or 3 x 2: the large squares come in;  3 - add;
 *   4 - an easy equality: its last digit alone is wrong, mended inside itself, one way only, no zero;
 *   5 - move two or three sticks;  6 - an equality mended inside one digit, any of the three;
 *   7 - an equality mended at its sign (+ and -);  8 - by a stick that goes from digit to digit.
 *
 * The touches (`answer`): a touch of a stick takes it away ("take") or lifts it ("move"), a touch of an empty nest
 * puts a stick there ("add", or the lifted one). A stick put back where it was is no move and no mistake. After the
 * `n`-th move the layout is judged: taken - the task is solved; not taken - a mistake, and the sticks lie as at the start.
 */
import { pick } from '../core/util';
import type { Rng } from '../core/rng';
import type { Outcome } from '../game/tasks/types';
import { drawn, ladder, within, type LogicModel, type LogicSpec } from './types';

export type StickMode = 'take' | 'add' | 'move';
interface Field {
  mode: StickMode;
  /** How many sticks to take, add or move. */
  n: number;
  /** Every nest of the field, and the ones that hold a stick at the start. */
  slots: string[];
  start: string[];
  /** One layout that is taken, `n` moves from the start: what the hint leads to. */
  goal: string[];
}
/** Squares: the grid is `cols` x `rows` cells; `now` squares at the start, `want` to be left. */
export interface SquaresBody extends Field { family: 'sq'; cols: number; rows: number; now: number; want: number }
/** An equality: the digits and the sign as shown at the start (a false equality). */
export interface EqualityBody extends Field { family: 'eq'; digits: [number, number, number]; op: '+' | '-' }
export type SticksBody = SquaresBody | EqualityBody;
export type SticksSpec = LogicSpec<'sticks', SticksBody>;
/** The sticks as they lie now, and the nest the lifted stick came from ("move"; null - none is lifted). */
export interface SticksState { on: Set<string>; held: string | null }

// ---------- squares on a grid ----------

/** The nests of a grid: `h<x>.<y>` lies on line `y` over cell `x`, `v<x>.<y>` stands on line `x` beside cell `y`. */
export function gridSlots(cols: number, rows: number): string[] {
  const out: string[] = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x < cols; x++) out.push(`h${x}.${y}`);
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++) out.push(`v${x}.${y}`);
  return out;
}
/** Every square of a grid, of any size, by the nests of its sides. */
export function gridSquares(cols: number, rows: number): string[][] {
  const out: string[][] = [];
  for (let k = 1; k <= Math.min(cols, rows); k++) for (let y = 0; y + k <= rows; y++) for (let x = 0; x + k <= cols; x++) {
    const sides: string[] = [];
    for (let i = 0; i < k; i++) sides.push(`h${x + i}.${y}`, `h${x + i}.${y + k}`, `v${x}.${y + i}`, `v${x + k}.${y + i}`);
    out.push(sides);
  }
  return out;
}
/** A grid as numbers, for the search of the generators: a layout is the bits of its sticks, a square the bits of its sides. */
interface Grid { slots: string[]; squares: string[][]; bit: Map<string, number>; masks: number[] }
const grids = new Map<string, Grid>();
function gridOf(cols: number, rows: number): Grid {
  const key = `${cols}x${rows}`, known = grids.get(key);
  if (known) return known;
  const slots = gridSlots(cols, rows), squares = gridSquares(cols, rows), bit = new Map(slots.map((s, i) => [s, 1 << i]));
  const g = { slots, squares, bit, masks: squares.map((q) => q.reduce((m, s) => m | bit.get(s)!, 0)) };
  grids.set(key, g);
  return g;
}
const bitsOf = (g: Grid, on: Iterable<string>) => { let m = 0; for (const s of on) m |= g.bit.get(s) ?? 0; return m; };
const namesOf = (g: Grid, m: number) => g.slots.filter((_, i) => m & (1 << i));
/** How many whole squares the layout `m` has, and the bits of its loose sticks. */
function tally(g: Grid, m: number): { squares: number; loose: number } {
  let squares = 0, used = 0;
  for (const q of g.masks) if ((m & q) === q) { squares++; used |= q; }
  return { squares, loose: m & ~used };
}
/** The whole squares of a layout: the squares of the grid every side of which holds a stick. */
export const squaresOf = (cols: number, rows: number, on: ReadonlySet<string>) => gridSquares(cols, rows).filter((q) => q.every((s) => on.has(s)));
/** The sticks that are a side of no whole square. */
export function looseOf(cols: number, rows: number, on: ReadonlySet<string>): string[] {
  const g = gridOf(cols, rows);
  return namesOf(g, tally(g, bitsOf(g, on)).loose);
}

// ---------- equalities of stick digits ----------

/** The seven nests of a digit: a - top, g - middle, d - bottom; f, b - upper left and right; e, c - lower left and right. */
export const SEGMENTS = 'abcdefg';
/** The sticks of every digit, as matchstick puzzles draw them (a 6 with its top, a 9 with its bottom, a 7 of three). */
export const DIGITS: readonly string[] = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
/** The nest of the upright stick of the sign: with it the sign is a plus, without it a minus. */
export const SIGN = 'op';
/** The nests of an equality: `<place><segment>` for the three digits, and the sign's. */
export const eqSlots = (): string[] => [...[0, 1, 2].flatMap((i) => [...SEGMENTS].map((s) => `${i}${s}`)), SIGN];
/** The sticks of the equality `a op b = c`. */
export const eqSticks = (a: number, op: '+' | '-', b: number, c: number): string[] =>
  [...[a, b, c].flatMap((d, i) => [...DIGITS[d]].map((s) => `${i}${s}`)), ...(op === '+' ? [SIGN] : [])];
const BY_STICKS = new Map(DIGITS.map((segs, d) => [[...segs].sort().join(''), d]));
/** The equality a layout shows, or null when one of its three places is no digit. */
export function readEq(on: ReadonlySet<string>): { a: number; op: '+' | '-'; b: number; c: number } | null {
  const [a, b, c] = [0, 1, 2].map((i) => BY_STICKS.get([...SEGMENTS].filter((s) => on.has(`${i}${s}`)).join('')));
  return a === undefined || b === undefined || c === undefined ? null : { a, op: on.has(SIGN) ? '+' : '-', b, c };
}
const holds = (e: { a: number; op: '+' | '-'; b: number; c: number } | null) => e !== null && (e.op === '+' ? e.a + e.b : e.a - e.b) === e.c;

// ---------- the field: what is taken, how a touch is answered ----------

/** Whether the layout `on` solves the task (asked once `n` moves are made). */
export function taken(b: SticksBody, on: ReadonlySet<string>): boolean {
  if (b.family === 'eq') return holds(readEq(on));
  const g = gridOf(b.cols, b.rows), { squares, loose } = tally(g, bitsOf(g, on));
  return squares === b.want && loose === 0;
}
/** The moves made: the sticks of the start that are away (taken or moved), or the sticks added. */
export function movesOf(b: SticksBody, st: SticksState): number {
  return b.mode === 'add' ? [...st.on].filter((s) => !b.start.includes(s)).length : b.start.filter((s) => !st.on.has(s)).length;
}

function answer(s: SticksSpec, st: SticksState, slot: string): Outcome {
  const b = s.body;
  if (!b.slots.includes(slot)) return 'ignored';
  // the moves before this touch; a stick of the start that is lifted is not away yet
  const before = movesOf(b, st) - (st.held !== null && b.start.includes(st.held) ? 1 : 0);
  const has = st.on.has(slot), own = b.start.includes(slot);
  if (b.mode === 'take') {
    if (has) st.on.delete(slot); else if (own) st.on.add(slot); else return 'ignored';
  } else if (b.mode === 'add') {
    if (!has) st.on.add(slot); else if (!own) st.on.delete(slot); else return 'ignored';
  } else {
    if (st.held === null) {
      if (!has) return 'ignored';
      st.on.delete(slot); st.held = slot;
      return 'ignored';                       // lifted: half a move
    }
    if (has) return 'ignored';                // a stick lies here: the lifted one must go to an empty nest
    // (put back where it was lifted from: the moves are as before the lift, so the touch counts for nothing below)
    st.on.add(slot); st.held = null;
  }
  const moves = movesOf(b, st);
  if (moves < b.n) return moves > before ? 'step' : 'ignored';
  if (taken(b, st.on)) return 'right';
  st.on = new Set(b.start); st.held = null;
  return 'wrong';
}

/** The touches from a layout with no stick lifted to the goal: what was moved amiss is undone before the moves of the goal. */
function wayFrom(b: SticksBody, on: ReadonlySet<string>): string[] {
  const goal = new Set(b.goal), amiss = [...on].filter((x) => !goal.has(x)), missing = b.goal.filter((x) => !on.has(x));
  if (b.mode === 'take') return [...missing, ...amiss];
  if (b.mode === 'add') return [...amiss, ...missing];
  // "move": each stick amiss goes to a nest of the goal - the ones put amiss first, and into the nests of the start first
  const from = [...amiss.filter((x) => !b.start.includes(x)), ...amiss.filter((x) => b.start.includes(x))];
  const to = [...missing.filter((x) => b.start.includes(x)), ...missing.filter((x) => !b.start.includes(x))];
  return from.flatMap((x, i) => [x, to[i]]);
}
/**
 * The touches that lead from `st` to the goal with no mistake on the way, so that `n` moves are reached at the goal and
 * never before. A stick lifted that the goal has elsewhere goes straight to a nest of the goal - when the way that
 * follows is sound; else it goes back first, and the way starts from the layout as it was.
 */
function solution(s: SticksSpec, st: SticksState): string[] {
  const b = s.body;
  if (st.held === null) return wayFrom(b, st.on);
  const back = [st.held, ...wayFrom(b, new Set([...st.on, st.held]))];
  if (b.goal.includes(st.held)) return back;
  // the nest the lifted stick would go to, were it lifted by this very way: the first one the goal lacks
  const lacks = b.goal.filter((x) => !st.on.has(x)), to = lacks.find((x) => b.start.includes(x)) ?? lacks[0];
  if (to === undefined) return back;
  const on = new Set([...st.on, to]), straight = [to, ...wayFrom(b, on)];
  // tried on a copy: a way that makes a mistake, or does not end the task, is not taken
  const copy: SticksState = { on: new Set(st.on), held: st.held }, outs = straight.map((x) => answer(s, copy, x));
  return outs.at(-1) === 'right' && !outs.includes('wrong') ? straight : back;
}

// ---------- the generators ----------

const MODE_PROMPT: Record<StickMode, string> = { take: 'lq_sticks_take', add: 'lq_sticks_add', move: 'lq_sticks_move' };
const sqSpec = (stage: number, body: SquaresBody): SticksSpec => ({
  type: 'sticks', stage, prompt: MODE_PROMPT[body.mode],
  hint: ladder('lh1_sticks_sq', { key: 'lh2_sticks_sq', steps: [{ do: 'keepSquares' }] }, [{ do: 'pulseNext' }]), body,
});
const eqSpec = (stage: number, body: EqualityBody): SticksSpec => ({
  type: 'sticks', stage, prompt: 'lq_sticks_eq',
  hint: ladder('lh1_sticks_eq', { key: 'lh2_sticks_eq', steps: [{ do: 'showSwap' }] }, [{ do: 'pulseNext' }]), body,
});

/** The bits of `list` taken `k` at a time, each choice as one number. */
function choose(list: readonly number[], k: number): number[] {
  if (k === 0) return [0];
  return list.flatMap((x, i) => choose(list.slice(i + 1), k - 1).map((rest) => x | rest));
}
const bitList = (m: number) => { const out: number[] = []; for (let b = 1; b <= m; b <<= 1) if (m & b) out.push(b); return out; };
/** A layout of whole squares only - at least one square, no loose stick - with the number of its squares, else 0. */
const tidy = (g: Grid, m: number) => { const { squares, loose } = tally(g, m); return loose === 0 ? squares : 0; };
/** Every tidy layout that is `n` sticks less than `from`. */
const lesser = (g: Grid, from: number, n: number) => choose(bitList(from), n).map((gone) => from & ~gone).filter((m) => tidy(g, m) > 0);
const whole = (g: Grid) => bitsOf(g, g.slots);
const sqBody = (g: Grid, cols: number, rows: number, mode: StickMode, n: number, start: number, goal: number): SquaresBody =>
  ({ family: 'sq', mode, n, slots: g.slots, start: namesOf(g, start), goal: namesOf(g, goal), cols, rows, now: tally(g, start).squares, want: tally(g, goal).squares });

/** "Take `n` so that `want` are left", from a full grid: `n` is one of 1..`most` that leaves some tidy layout. */
function takeTask(stage: number, cols: number, rows: number, most: number, rng: Rng): SticksSpec | null {
  const g = gridOf(cols, rows), ns = Array.from({ length: most }, (_, i) => i + 1).filter((k) => lesser(g, whole(g), k).length > 0);
  if (!ns.length) return null;
  const n = pick(ns, rng);
  return sqSpec(stage, sqBody(g, cols, rows, 'take', n, whole(g), pick(lesser(g, whole(g), n), rng)));
}
/** "Add `n` so that there are `want`": a "take" told backwards - from what was left to what it was taken from. */
function addTask(stage: number, cols: number, rows: number, rng: Rng): SticksSpec | null {
  const g = gridOf(cols, rows), full = Math.floor(rng() * 2) ? whole(g) : pick(lesser(g, whole(g), 1), rng);
  if (!full) return null;
  const n = 1 + Math.floor(rng() * 2), ways = lesser(g, full, n);
  return ways.length ? sqSpec(stage, sqBody(g, cols, rows, 'add', n, pick(ways, rng), full)) : null;
}
/**
 * "Move `n` so that there are `want`": from a tidy layout with empty nests to another tidy one of another number of
 * squares. Two sticks or three: one stick moved never makes such a layout of another (a stick taken out of whole
 * squares leaves a loose one that the same stick, put elsewhere, cannot take up).
 */
function moveTask(stage: number, cols: number, rows: number, rng: Rng): SticksSpec | null {
  const g = gridOf(cols, rows), from = pick(lesser(g, whole(g), 2 + Math.floor(rng() * 3)), rng);
  if (!from) return null;
  const n = pick(MOVES, rng), now = tidy(g, from), puts = choose(bitList(whole(g) & ~from), n), ways: number[] = [];
  for (const lift of choose(bitList(from), n)) for (const put of puts) {
    const m = (from & ~lift) | put, squares = tidy(g, m);
    if (squares > 0 && squares !== now) ways.push(m);
  }
  return ways.length ? sqSpec(stage, sqBody(g, cols, rows, 'move', n, from, pick(ways, rng))) : null;
}
/** How many sticks a task of moving asks to move, two more often than three. */
export const MOVES = [2, 2, 3];

/** How a stick moved mends an equality: inside one digit, at the sign, or from digit to digit. */
export type EqKind = 'in' | 'sign' | 'between';
export interface EqPuzzle { a: number; op: '+' | '-'; b: number; c: number; goals: { on: string[]; kind: EqKind; zero: boolean }[] }
let puzzles: EqPuzzle[] | null = null;
/** Every false equality of one-digit numbers that one stick moved makes true, with every true one it can become. */
export function eqPuzzles(): EqPuzzle[] {
  if (puzzles) return puzzles;
  const slots = eqSlots(), found = new Map<string, EqPuzzle>();
  /** Every layout one stick moved away from `on`, with the kind of the move. */
  const moved = (on: readonly string[]) => on.flatMap((from) => slots.filter((to) => !on.includes(to)).map((to) => {
    const kind: EqKind = from === SIGN || to === SIGN ? 'sign' : from[0] === to[0] ? 'in' : 'between';
    return { on: [...on.filter((s) => s !== from), to], kind };
  }));
  for (let a = 0; a <= 9; a++) for (let b = 0; b <= 9; b++) for (const op of ['+', '-'] as const) {
    const c = op === '+' ? a + b : a - b;
    if (c < 0 || c > 9) continue;
    for (const m of moved(eqSticks(a, op, b, c))) {
      const e = readEq(new Set(m.on));
      if (!e || holds(e)) continue;
      const key = `${e.a}${e.op}${e.b}=${e.c}`;
      if (!found.has(key)) found.set(key, { ...e, goals: [] });
    }
  }
  for (const p of found.values()) {
    for (const m of moved(eqSticks(p.a, p.op, p.b, p.c))) {
      const e = readEq(new Set(m.on));
      if (holds(e)) p.goals.push({ on: m.on, kind: m.kind, zero: [e!.a, e!.b, e!.c].includes(0) });
    }
  }
  return puzzles = [...found.values()];
}
/** A stage of equalities: a kind of move, or "last" - the easy ones of "in". */
export type EqStage = EqKind | 'last';
/**
 * The equalities of a stage: every way to mend one of them is of its kind. Mended inside a digit - no zero in the
 * equality shown nor in what it becomes; the others - no zero among the numbers on the left as shown. "last": of the
 * ones mended inside a digit, those with one way only, and that way changes the last digit - the answer - alone.
 */
export function eqOf(stage: EqStage): EqPuzzle[] {
  const kind: EqKind = stage === 'last' ? 'in' : stage;
  const list = eqPuzzles().filter((p) => p.goals.every((g) => g.kind === kind)
    && (kind === 'in' ? ![p.a, p.b, p.c].includes(0) && p.goals.every((g) => !g.zero) : p.a !== 0 && p.b !== 0));
  if (stage !== 'last') return list;
  return list.filter((p) => { const to = p.goals.length === 1 ? readEq(new Set(p.goals[0].on)) : null; return to !== null && to.a === p.a && to.b === p.b && to.c !== p.c; });
}
function eqTask(stage: number, kind: EqStage, rng: Rng): SticksSpec {
  const p = pick(eqOf(kind), rng);
  // the first equalities she meets: the way is said before any mistake
  return { ...(kind === 'last' ? { wayFirst: true as const } : {}), ...eqSpec(stage, { family: 'eq', mode: 'move', n: 1, slots: eqSlots(), start: eqSticks(p.a, p.op, p.b, p.c), goal: pick(p.goals, rng).on, digits: [p.a, p.b, p.c], op: p.op }) };
}

/**
 * Whether the equalities of stick digits are given at all. One switch: should a child not know the digits made of
 * sticks (to be seen on the child before the shows are joined to the game), `false` leaves the ladder of the squares
 * alone, four stages, and nothing else changes.
 */
export const EQUALITIES = true;
type Draw = (stage: number, rng: Rng) => SticksSpec | null;
/** The strips of the first stage, by their cells: a strip has no square of several cells. */
export const STRIPS = [2, 3, 4];
const SQUARES: readonly Draw[] = [
  (stage, rng) => takeTask(stage, pick(STRIPS, rng), 1, 3, rng),
  (stage, rng) => (pick([true, false], rng) ? takeTask(stage, 2, 2, 2, rng) : takeTask(stage, 3, 2, 3, rng)),
  (stage, rng) => (pick([true, false], rng) ? addTask(stage, 2, 2, rng) : addTask(stage, 3, 2, rng)),
  (stage, rng) => moveTask(stage, 3, 2, rng),
];
const EQUALS: readonly Draw[] = (['last', 'in', 'sign', 'between'] as const).map((kind): Draw => (stage, rng) => eqTask(stage, kind, rng));
/** The ladder of the kind: the squares, and with the equalities - the easy one after "add", the rest after "move". */
export const ladderOf = (equalities: boolean): readonly Draw[] =>
  (equalities ? [SQUARES[0], SQUARES[1], SQUARES[2], EQUALS[0], SQUARES[3], EQUALS[1], EQUALS[2], EQUALS[3]] : SQUARES);
/** The stage of the easy equalities on the game's ladder: the first equalities she meets (0 - none are given). */
export const FIRST_EQUALITY = EQUALITIES ? 4 : 0;
const LADDER = ladderOf(EQUALITIES);
export const STAGE_COUNT = LADDER.length;
/** Take one stick from a grid 2 x 2: three squares are left. Always passes. */
function plainTask(stage: number): SticksSpec {
  const slots = gridSlots(2, 2);
  return sqSpec(stage, { family: 'sq', mode: 'take', n: 1, slots, start: slots, goal: slots.filter((s) => s !== 'h0.1'), cols: 2, rows: 2, now: 5, want: 3 });
}

/** The task of `stage` on a ladder (the game's own, or the one a test names). */
export function generateOn(ladder: readonly Draw[], stage: number, rng: Rng): SticksSpec {
  const st = within(ladder.length, stage);
  return drawn(() => ladder[st - 1](st, rng), () => plainTask(st));
}
export const generate = (stage: number, rng: Rng): SticksSpec => generateOn(LADDER, stage, rng);

/** The input: the nest touched. */
export const sticks: LogicModel<SticksSpec, SticksState, string> = {
  stages: STAGE_COUNT,
  generate,
  start: (s) => ({ on: new Set(s.body.start), held: null }),
  answer,
  solution,
};
