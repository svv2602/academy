/**
 * How many figures are in the picture (LEARN-33, the skill of sorting): a figure made of lines - a triangle with lines
 * from its top, a strip of cells, a square with its diagonals, a grid of cells - and the question how many triangles,
 * squares or rectangles it holds, the ones made of several pieces too. The answer is one of four numbers.
 *
 * The stages go by the answer: 1 - two or three (a triangle with one line, a strip of two cells, a square with one
 * diagonal); 2 - five or six (two lines, three cells, a grid 2 x 2); 3 - eight (both diagonals, a grid 3 x 2); 4 - ten
 * (three lines, four cells); 5 - twelve and fourteen (two lines and a bar across, a grid 3 x 3).
 *
 * The picture is whole lines in whole numbers (`lines`, in a box `box`), and `figures` lists every figure asked for by
 * its corners, the small ones first - the hint fills them in that order, and the answer is their number. Each family
 * lists its own; the tests count them again from the lines alone.
 */
import { pick, shuffle } from '../core/util';
import type { Rng } from '../core/rng';
import { ladder, within, type LogicModel, type LogicSpec } from './types';

export type Pt = readonly [x: number, y: number];
export type Line = readonly [x1: number, y1: number, x2: number, y2: number];
export type FigAsk = 'tri' | 'sq' | 'rect';
export type FigFamily = 'fan' | 'fanbar' | 'strip' | 'diag' | 'grid';

export interface FigcountBody {
  family: FigFamily;
  /** What is counted: triangles, squares or rectangles. */
  ask: FigAsk;
  /** The size of the picture, and its whole lines within it. */
  box: readonly [w: number, h: number];
  lines: Line[];
  /** Every figure asked for, by its corners in turn; the ones of one piece first, then by their area. */
  figures: Pt[][];
  /** How many of them are of one piece: the answer of a child who counts the small ones only. */
  small: number;
  options: number[];
  answer: number;
}
export type FigcountSpec = LogicSpec<'figcount', FigcountBody>;

const area = (p: readonly Pt[]) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
/** A picture: `figures` with the ones of one piece first, `small` of them. */
interface Drawn { box: readonly [number, number]; lines: Line[]; figures: Pt[][]; small: number }
/** The figures of one piece first, the rest after them. */
const smallFirst = (one: Pt[][], more: Pt[][]) => ({ figures: [...one, ...more], small: one.length });

/** A triangle 120 wide and 100 high with `k` lines from its top to its base, and with `bar` a line across at half its height. */
function fan(k: number, bar: boolean): Drawn {
  const top: Pt = [60, 0], base = Array.from({ length: k + 2 }, (_, i): Pt => [(120 / (k + 1)) * i, 100]);
  const lines: Line[] = [[0, 100, 120, 100], ...base.map(([x, y]): Line => [top[0], top[1], x, y])];
  const one: Pt[][] = [], more: Pt[][] = [];
  const rows = [base];
  if (bar) { lines.push([30, 50, 90, 50]); rows.unshift(base.map(([x]): Pt => [(x + 60) / 2, 50])); }
  // a triangle: the top and two points of one line across (the bar, or the base); of one piece: two neighbours of the
  // first line across
  for (const [r, row] of rows.entries()) for (let i = 0; i < row.length; i++) for (let j = i + 1; j < row.length; j++) (r === 0 && j === i + 1 ? one : more).push([top, row[i], row[j]]);
  return { box: [120, 100], lines, ...smallFirst(one, more) };
}
/** A strip of `n` cells, 120 wide and 50 high: no cell and no run of cells is a square. */
function strip(n: number): Drawn {
  const w = 120 / n, one: Pt[][] = [], more: Pt[][] = [];
  const lines: Line[] = [[0, 0, 120, 0], [0, 50, 120, 50], ...Array.from({ length: n + 1 }, (_, i): Line => [w * i, 0, w * i, 50])];
  for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) (j === i + 1 ? one : more).push([[w * i, 0], [w * j, 0], [w * j, 50], [w * i, 50]]);
  return { box: [120, 50], lines, ...smallFirst(one, more) };
}
/** A square of 100 with one diagonal or both. */
function diag(both: boolean): Drawn {
  const a: Pt = [0, 0], b: Pt = [100, 0], c: Pt = [100, 100], d: Pt = [0, 100], m: Pt = [50, 50];
  const lines: Line[] = [[0, 0, 100, 0], [100, 0, 100, 100], [0, 100, 100, 100], [0, 0, 0, 100], [0, 0, 100, 100]];
  if (!both) return { box: [100, 100], lines, figures: [[a, b, c], [a, c, d]], small: 2 };
  lines.push([100, 0, 0, 100]);
  return { box: [100, 100], lines, figures: [[a, b, m], [b, c, m], [c, d, m], [d, a, m], [a, b, c], [b, c, d], [c, d, a], [d, a, b]], small: 4 };
}
/** A grid of `cols` x `rows` cells of 40: the squares of every size. */
function grid(cols: number, rows: number): Drawn {
  const S = 40, figures: Pt[][] = [];
  const lines: Line[] = [...Array.from({ length: rows + 1 }, (_, y): Line => [0, S * y, S * cols, S * y]), ...Array.from({ length: cols + 1 }, (_, x): Line => [S * x, 0, S * x, S * rows])];
  for (let k = 1; k <= Math.min(cols, rows); k++) for (let y = 0; y + k <= rows; y++) for (let x = 0; x + k <= cols; x++) {
    figures.push([[S * x, S * y], [S * (x + k), S * y], [S * (x + k), S * (y + k)], [S * x, S * (y + k)]]);
  }
  return { box: [S * cols, S * rows], lines, figures, small: cols * rows };
}

/** The pictures of a stage: the family, what is asked, the picture. */
interface Kind { family: FigFamily; ask: FigAsk; draw: () => Drawn }
const KINDS: Record<number, readonly Kind[]> = {
  1: [{ family: 'fan', ask: 'tri', draw: () => fan(1, false) }, { family: 'strip', ask: 'rect', draw: () => strip(2) }, { family: 'diag', ask: 'tri', draw: () => diag(false) }],
  2: [{ family: 'fan', ask: 'tri', draw: () => fan(2, false) }, { family: 'strip', ask: 'rect', draw: () => strip(3) }, { family: 'grid', ask: 'sq', draw: () => grid(2, 2) }],
  3: [{ family: 'diag', ask: 'tri', draw: () => diag(true) }, { family: 'grid', ask: 'sq', draw: () => grid(3, 2) }],
  4: [{ family: 'fan', ask: 'tri', draw: () => fan(3, false) }, { family: 'strip', ask: 'rect', draw: () => strip(4) }],
  5: [{ family: 'fanbar', ask: 'tri', draw: () => fan(2, true) }, { family: 'grid', ask: 'sq', draw: () => grid(3, 3) }],
};
export const STAGE_COUNT = 5;
/** The largest number among the answers to choose from. */
export const TOP = 20;

/** The picture turned: 1 - upside down, 2 - on its side, 3 - both. The count is the same; the eye is not. */
function turned(d: Drawn, turn: number): Drawn {
  const [w, h] = d.box, flip = turn % 2 === 1, side = turn >= 2;
  const at = ([x, y]: Pt): Pt => { const v = flip ? h - y : y; return side ? [v, x] : [x, v]; };
  return {
    box: side ? [h, w] : [w, h], small: d.small,
    lines: d.lines.map(([x1, y1, x2, y2]): Line => { const a = at([x1, y1]), b = at([x2, y2]); return [a[0], a[1], b[0], b[1]]; }),
    figures: d.figures.map((f) => f.map(at)),
  };
}

const PROMPT: Record<FigAsk, string> = { tri: 'lq_fig_tri', sq: 'lq_fig_sq', rect: 'lq_fig_rect' };

export function generate(stage: number, rng: Rng): FigcountSpec {
  const st = within(STAGE_COUNT, stage), kind = pick(KINDS[st], rng);
  const d = turned(kind.draw(), Math.floor(rng() * 4));
  // the ones of one piece first, the rest by their area
  const figures = [...d.figures.slice(0, d.small), ...d.figures.slice(d.small).sort((a, b) => area(a) - area(b))];
  const answer = figures.length;
  // the answers: the right one, the count of the small ones alone when it is another number, and near ones
  const set = new Set([answer]);
  if (d.small !== answer) set.add(d.small);
  for (const x of shuffle([-1, 1, -2, 2, 3, -3], rng)) { const v = answer + x; if (v >= 1 && v <= TOP && set.size < 4) set.add(v); }
  return {
    type: 'figcount', stage: st, prompt: PROMPT[kind.ask],
    // rung 2 is the recorded "let's count together": every figure filled in turn with its number
    hint: ladder('lh1_fig', { key: 'h_count', steps: [{ do: 'countFigures' }] }),
    body: { family: kind.family, ask: kind.ask, box: d.box, lines: d.lines, figures, small: d.small, options: [...set].sort((a, b) => a - b), answer },
  };
}

export const figcount: LogicModel<FigcountSpec, null, number> = {
  stages: STAGE_COUNT,
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
