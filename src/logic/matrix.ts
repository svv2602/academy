/**
 * A table of two rules (LEARN-33, the skill of patterns): 2 x 2 or 3 x 3 cells of figures, one cell empty. Along a row
 * some features change from cell to cell, down a column others do; the rest stay. Which of four pictures belongs in
 * the empty cell? The features: the colour, the shape, the size, and how many figures the cell holds (1 to 3).
 *   1 - 2 x 2, one feature changes along the row and another down the column;
 *   2 - 2 x 2, two features change along the row together;
 *   3 - 3 x 3, the shape by the row and the colour by the column, or the other way round;
 *   4 - 3 x 3, the number grows along the row (or down the column), the shape or the colour goes the other way, and
 *       the empty cell is anywhere.
 * One answer only: the other three pictures are the cell with the rule of the row broken, with the rule of the column
 * broken, and with both broken - each leaves a feature that goes neither by the rows nor by the columns.
 */
import { pick, shuffle } from '../core/util';
import type { Rng } from '../core/rng';
import { FIG_COLORS, FIG_SHAPES, figure, figureOf, type FigColor, type FigShape } from '../game/tasks/odd';
import { ladder, within, type LogicModel, type LogicSpec } from './types';

export type Attr = 'color' | 'shape' | 'small' | 'n';
/** What a cell holds: `n` figures alike. */
export interface Cell { color: FigColor; shape: FigShape; small: boolean; n: number }
/** The key of a cell: the key of its figure (`figure()` of ../game/tasks/odd.ts) and how many, as "red circle small*2". */
export const cellKey = (c: Cell) => `${figure(c.color, c.shape, c.small)}*${c.n}`;
export const cellOf = (key: string): Cell => { const [fig, n] = key.split('*'); return { ...figureOf(fig), n: Number(n) }; };

export interface MatrixBody {
  /** The table is `size` x `size`. */
  size: 2 | 3;
  /** The cells row by row, cell keys; '' at the empty one. */
  cells: string[];
  /** The empty cell. */
  at: number;
  /** The features that change along a row (they go by the column), and down a column (they go by the row). */
  across: Attr[];
  down: Attr[];
  /** The four pictures to choose from. */
  options: string[];
  answer: string;
}
export type MatrixSpec = LogicSpec<'matrix', MatrixBody>;

export const STAGE_COUNT = 4;
const ATTRS: readonly Attr[] = ['color', 'shape', 'small', 'n'];
type Value = FigColor | FigShape | boolean | number;
/** `count` values of a feature, in an order of the draw; the number, where it must grow, in its own order. */
function values(attr: Attr, count: number, rng: Rng, grows = false): Value[] {
  if (attr === 'color') return shuffle([...FIG_COLORS], rng).slice(0, count);
  if (attr === 'shape') return shuffle([...FIG_SHAPES], rng).slice(0, count);
  if (attr === 'small') return shuffle([false, true], rng).slice(0, count);
  return grows ? (pick([true, false], rng) ? [1, 2, 3] : [3, 2, 1]) : shuffle([1, 2, 3], rng).slice(0, count);
}

/** What a stage draws: the size, the features along the row and down the column, whether the number grows, the empty cell. */
function rules(stage: number, rng: Rng): { size: 2 | 3; across: Attr[]; down: Attr[]; grows: boolean; at: number } {
  if (stage <= 2) {
    const [a, b, c] = shuffle([...ATTRS], rng);
    return { size: 2, across: stage === 1 ? [a] : [a, c], down: [b], grows: false, at: 3 };
  }
  const other: Attr = stage === 3 ? 'color' : pick(['shape', 'color'] as const, rng), main: Attr = stage === 3 ? 'shape' : 'n';
  const [across, down] = pick([true, false], rng) ? [[main], [other]] : [[other], [main]];
  return { size: 3, across, down, grows: stage === 4, at: stage === 3 ? 8 : Math.floor(rng() * 9) };
}

export function generate(stage: number, rng: Rng): MatrixSpec {
  const st = within(STAGE_COUNT, stage), { size, across, down, grows, at } = rules(st, rng);
  // the cell every cell starts from: what no rule changes stays as it is here
  const base: Cell = { color: pick(FIG_COLORS, rng), shape: pick(FIG_SHAPES, rng), small: pick([false, true], rng), n: pick([1, 2], rng) };
  const byCol = across.map((a) => values(a, size, rng, grows)), byRow = down.map((a) => values(a, size, rng, grows));
  const cell = (r: number, c: number): Cell => {
    const out = { ...base } as Record<Attr, Value>;
    across.forEach((a, k) => { out[a] = byCol[k][c]; });
    down.forEach((a, k) => { out[a] = byRow[k][r]; });
    return out as unknown as Cell;
  };
  const r = Math.floor(at / size), c = at % size;
  // another row and another column, for the pictures with a rule broken
  const r2 = pick(Array.from({ length: size }, (_, i) => i).filter((i) => i !== r), rng), c2 = pick(Array.from({ length: size }, (_, i) => i).filter((i) => i !== c), rng);
  const answer = cellKey(cell(r, c));
  const cells = Array.from({ length: size * size }, (_, i) => (i === at ? '' : cellKey(cell(Math.floor(i / size), i % size))));
  return {
    type: 'matrix', stage: st, prompt: 'lq_matrix',
    hint: ladder('lh1_matrix', { key: 'lh2_matrix', steps: [{ do: 'frameLines' }] }),
    body: { size, cells, at, across, down, answer, options: shuffle([answer, cellKey(cell(r2, c)), cellKey(cell(r, c2)), cellKey(cell(r2, c2))], rng) },
  };
}

export const matrix: LogicModel<MatrixSpec, null, string> = {
  stages: STAGE_COUNT,
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
