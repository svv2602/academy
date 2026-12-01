/**
 * The square of pictures (LEARN-33, the skill of sorting): a square 3 x 3 or 4 x 4 where no picture comes twice in a
 * row or in a column; some cells are empty, and the child puts a picture of the palette into each.
 *   1 - 3 x 3, three cells empty, one in every row and column;  2 - 3 x 3, four or five empty;
 *   3 - 4 x 4, five or six empty;  4 - 4 x 4, eight or nine empty, not every one of them to be told at once.
 * One solution only, and it is found without guessing: at every step some empty cell has all the pictures but one in
 * its row and column already (`chain`) - the cell the hint shows. A picture put where the solution has another is a
 * mistake at once, as a wrong answer of any task.
 */
import { pick, randInt, shuffle } from '../core/util';
import type { Rng } from '../core/rng';
import type { Outcome } from '../game/tasks/types';
import { GROUPS } from '../game/tasks/odd';
import { drawn, ladder, within, type LogicModel, type LogicSpec } from './types';

export interface LatinBody {
  /** The square is `n` x `n`, of `n` pictures. */
  n: 3 | 4;
  pics: string[];
  /** The cells row by row: the index of a picture, or null for an empty cell. */
  given: (number | null)[];
  /** The one square that solves it. */
  solved: number[];
}
export type LatinSpec = LogicSpec<'latin', LatinBody>;
/** The cells as they are now: the given ones and the ones she has filled. */
export interface LatinState { cells: (number | null)[] }
/** A picture of the palette put into a cell. */
export interface LatinInput { cell: number; pic: number }

/** The pictures cell `i` may still hold: the ones neither its row nor its column has. */
export function free(cells: readonly (number | null)[], n: number, i: number): number[] {
  const r = Math.floor(i / n), c = i % n, used = new Set<number>();
  for (let k = 0; k < n; k++) { const a = cells[r * n + k], b = cells[k * n + c]; if (a !== null) used.add(a); if (b !== null) used.add(b); }
  return Array.from({ length: n }, (_, p) => p).filter((p) => !used.has(p));
}
/**
 * The cells in an order they can be told one by one, each with the one picture left for it by its row and column (the
 * lowest such cell first); null when at some step no cell is left with one picture only.
 */
export function chain(cells: readonly (number | null)[], n: number): LatinInput[] | null {
  const work = [...cells], out: LatinInput[] = [];
  while (work.includes(null)) {
    const cell = work.findIndex((v, i) => v === null && free(work, n, i).length === 1);
    if (cell < 0) return null;
    const [p] = free(work, n, cell);
    work[cell] = p; out.push({ cell, pic: p });
  }
  return out;
}

export const STAGE_COUNT = 4;
/** The size and the number of empty cells of each stage. */
export const HOLES: Record<number, { n: 3 | 4; holes: readonly [min: number, max: number] }> = {
  1: { n: 3, holes: [3, 3] }, 2: { n: 3, holes: [4, 5] }, 3: { n: 4, holes: [5, 6] }, 4: { n: 4, holes: [8, 9] },
};
/** The squares 4 x 4 are of two families (no shuffle of rows, columns and pictures turns one into the other). */
const BASES_4 = [[0, 1, 2, 3, 1, 2, 3, 0, 2, 3, 0, 1, 3, 0, 1, 2], [0, 1, 2, 3, 1, 0, 3, 2, 2, 3, 0, 1, 3, 2, 1, 0]];
const BASE_3 = [0, 1, 2, 1, 2, 0, 2, 0, 1];

/** A whole square: a base with its rows, columns and pictures shuffled. */
function square(n: 3 | 4, rng: Rng): number[] {
  const base = n === 3 ? BASE_3 : pick(BASES_4, rng), ids = Array.from({ length: n }, (_, i) => i);
  const rows = shuffle([...ids], rng), cols = shuffle([...ids], rng), names = shuffle([...ids], rng);
  return Array.from({ length: n * n }, (_, i) => names[base[rows[Math.floor(i / n)] * n + cols[i % n]]]);
}
const spec = (stage: number, body: LatinBody): LatinSpec =>
  ({ type: 'latin', stage, prompt: 'lq_latin', hint: ladder('lh1_latin', { key: 'lh2_latin', steps: [{ do: 'dimUsed' }] }, [{ do: 'pulseNext' }]), body });
const pictures = (n: number, rng: Rng) => shuffle([...pick(GROUPS, rng)], rng).slice(0, n);

/** One empty cell in every row and column: each is told by its row at once. Always passes. */
function plainTask(stage: number, rng: Rng): LatinSpec {
  const { n } = HOLES[stage], solved = square(n, rng), cols = shuffle(Array.from({ length: n }, (_, i) => i), rng);
  const empty = new Set(cols.map((c, r) => r * n + c));
  return spec(stage, { n, pics: pictures(n, rng), solved, given: solved.map((p, i) => (empty.has(i) ? null : p)) });
}

function draw(stage: number, rng: Rng): LatinSpec | null {
  const { n, holes } = HOLES[stage], solved = square(n, rng);
  const empty = new Set(shuffle(Array.from({ length: n * n }, (_, i) => i), rng).slice(0, randInt(holes[0], holes[1], rng)));
  const given = solved.map((p, i) => (empty.has(i) ? null : p));
  // told one by one without guessing - so the solution is the only one
  if (!chain(given, n)) return null;
  // the top stage: not every cell is to be told at once, some wait for others
  if (stage === 4 && [...empty].every((i) => free(given, n, i).length === 1)) return null;
  return spec(stage, { n, pics: pictures(n, rng), solved, given });
}

export function generate(stage: number, rng: Rng): LatinSpec {
  const st = within(STAGE_COUNT, stage);
  return st === 1 ? plainTask(st, rng) : drawn(() => draw(st, rng), () => plainTask(st, rng));
}

export const latin: LogicModel<LatinSpec, LatinState, LatinInput> = {
  stages: STAGE_COUNT,
  generate,
  start: (s) => ({ cells: [...s.body.given] }),
  answer(s, st, { cell, pic }): Outcome {
    if (!Number.isInteger(cell) || cell < 0 || cell >= st.cells.length || st.cells[cell] !== null) return 'ignored';
    if (pic !== s.body.solved[cell]) return 'wrong';
    st.cells[cell] = pic;
    return st.cells.includes(null) ? 'step' : 'right';
  },
  // by the chain from where she is; were it ever cut (it is not: what she filled is of the solution), in the order of the cells
  solution: (s, st) => chain(st.cells, s.body.n) ?? st.cells.flatMap((v, cell) => (v === null ? [{ cell, pic: s.body.solved[cell] }] : [])),
};
