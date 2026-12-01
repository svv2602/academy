/**
 * A row of figures with a hole or a mistake (LEARN-33, the skill of patterns): 7 to 9 figures that repeat a unit - of
 * the colour alone, or the colour by one unit and the shape by another, as the rows of "pattern" do. Two forms: one
 * figure inside the row is missing (answered with one of three figures), or one figure of the row is wrong (answered by
 * touching it).
 *   1 - a hole, the colour repeats;  2 - a wrong figure, the colour repeats;
 *   3 - a hole, the colour goes by a unit of two and the shape by a unit of three (or the other way round);
 *   4 - a wrong figure in such a row, wrong in one feature alone.
 * One answer only (`repeats`): of every figure there is, only the right one in that very place makes the colours repeat
 * by a unit of at most MAX_UNIT and the shapes too, each unit shown at least twice and begun a third time.
 */
import { pick, randInt, shuffle } from '../core/util';
import type { Rng } from '../core/rng';
import { FIG_COLORS, FIG_SHAPES, figure, figureOf } from '../game/tasks/odd';
import { drawn, ladder, within, type LogicModel, type LogicSpec } from './types';

export type RowForm = 'gap' | 'err';
export interface RowfixBody {
  form: RowForm;
  /** The unit of the colour and of the shape, letters for different values, as "AAB/A" or "AB/ABC". */
  unit: string;
  /** The row as shown, figure keys (`figure()` of ../game/tasks/odd.ts): '' at the hole; the wrong figure in its place. */
  row: string[];
  /** The place of the hole or of the wrong figure. */
  at: number;
  /** The right figure of that place. */
  answer: string;
  /** The three figures to choose from ("gap"); none for "err". */
  options: string[];
}
export type RowfixSpec = LogicSpec<'rowfix', RowfixBody>;

/** The longest unit a feature repeats by. */
export const MAX_UNIT = 4;
/** The units of the colour when the colour alone repeats. */
export const COLOR_UNITS = ['AAB', 'ABB', 'ABC', 'AABB', 'ABAC', 'ABCB'];
/** The units of three of the rows with two features; the other feature goes by AB. */
export const THREES = ['ABC', 'AAB', 'ABB'];
/** Every figure a place may hold. */
export const FIGURES: readonly string[] = FIG_COLORS.flatMap((c) => FIG_SHAPES.map((s) => figure(c, s)));

/** Whether `seq` repeats a unit of at most MAX_UNIT, shown at least twice and begun a third time. */
function periodic(seq: readonly string[]) {
  for (let p = 1; p <= MAX_UNIT && seq.length >= 2 * p + 1; p++) if (seq.every((v, i) => i < p || v === seq[i - p])) return true;
  return false;
}
/** Whether the colours of the row repeat, and its shapes (a feature the same in every figure repeats by a unit of one). */
export const repeats = (row: readonly string[]) => periodic(row.map((k) => figureOf(k).color)) && periodic(row.map((k) => figureOf(k).shape));
/** The figures that make the row repeat when put at `at`. */
export const fits = (row: readonly string[], at: number) => FIGURES.filter((f) => repeats(row.map((k, i) => (i === at ? f : k))));
/** Every way to mend the row with one other figure: [place, figure]. */
export function mends(row: readonly string[]): [at: number, fig: string][] {
  const out: [number, string][] = [];
  for (let at = 0; at < row.length; at++) for (const f of FIGURES) if (f !== row[at] && repeats(row.map((k, i) => (i === at ? f : k)))) out.push([at, f]);
  return out;
}

export const STAGE_COUNT = 4;
const PROMPT: Record<RowForm, string> = { gap: 'lq_row_gap', err: 'lq_row_err' };
function spec(stage: number, two: boolean, body: RowfixBody): RowfixSpec {
  // the lines of "pattern": what repeats; with two features - each feature apart
  const hint = two ? ladder('h1_pattern_two', { key: 'h2_pattern_two', steps: [{ do: 'markUnits' }] }) : ladder('h_pattern', { key: 'h2_pattern', steps: [{ do: 'markUnits' }] });
  return { type: 'rowfix', stage, prompt: PROMPT[body.form], hint, body };
}

function draw(stage: number, rng: Rng): RowfixSpec | null {
  const two = stage >= 3, form: RowForm = stage % 2 ? 'gap' : 'err';
  const colors = shuffle([...FIG_COLORS], rng), shapes = shuffle([...FIG_SHAPES], rng);
  let cu: string, su: string;
  if (two) { const three = pick(THREES, rng); [cu, su] = pick([true, false], rng) ? ['AB', three] : [three, 'AB']; } else { cu = pick(COLOR_UNITS, rng); su = 'A'; }
  const longest = Math.max(cu.length, su.length), len = randInt(Math.max(7, 2 * longest + 1), 9, rng);
  const at0 = (i: number) => ({ c: colors[cu.charCodeAt(i % cu.length) - 65], s: shapes[su.charCodeAt(i % su.length) - 65] });
  const whole = Array.from({ length: len }, (_, i) => figure(at0(i).c, at0(i).s));
  // inside the row, never its first or last figure
  const at = randInt(1, len - 2, rng), answer = whole[at], unit = `${cu}/${su}`;
  if (form === 'gap') {
    const shown = whole.map((k, i) => (i === at ? '' : k));
    const fit = fits(whole, at);
    if (fit.length !== 1 || fit[0] !== answer) return null;
    // the right figure, and two more of the row: in a row of two features one of the right colour, one of the right shape
    const others = [...new Set(whole)].filter((k) => k !== answer);
    const { color, shape } = figureOf(answer);
    // (the colour alone repeats: two other colours, the ones of the row first - a row of two colours takes a third)
    const lures = two ? [others.find((k) => figureOf(k).shape === shape), others.find((k) => figureOf(k).color === color)]
      : [...others, ...colors.map((c) => figure(c, shape)).filter((k) => k !== answer && !others.includes(k))].slice(0, 2);
    if (lures.length !== 2 || lures.some((k) => k === undefined) || lures[0] === lures[1]) return null;
    return spec(stage, two, { form, unit, row: shown, at, answer, options: shuffle([answer, ...(lures as string[])], rng) });
  }
  // a wrong figure: another colour of the row; with two features - another colour or another shape, the other feature kept
  const { color, shape } = figureOf(answer);
  const otherColor = pick(colors.slice(0, 3).filter((c) => c !== color), rng), otherShape = pick(shapes.filter((s) => s !== shape), rng);
  const wrong = two && pick([true, false], rng) ? figure(color, otherShape) : figure(otherColor, shape);
  const row = whole.map((k, i) => (i === at ? wrong : k));
  if (repeats(row)) return null;
  const ways = mends(row);
  if (ways.length !== 1 || ways[0][0] !== at || ways[0][1] !== answer) return null;
  return spec(stage, two, { form, unit, row, at, answer, options: [] });
}

/** The task that always passes: red, red, blue repeated, the blue of the middle missing. */
function plainTask(stage: number): RowfixSpec {
  const r = figure('red', 'circle'), b = figure('blue', 'circle'), g = figure('green', 'circle');
  return spec(stage, false, { form: 'gap', unit: 'AAB/A', row: [r, r, b, r, r, '', r], at: 5, answer: b, options: [r, b, g] });
}

export function generate(stage: number, rng: Rng): RowfixSpec {
  const st = within(STAGE_COUNT, stage);
  return drawn(() => draw(st, rng), () => plainTask(st));
}

/** The input: the figure chosen ("gap") or the place touched ("err"). */
export const rowfix: LogicModel<RowfixSpec, null, string | number> = {
  stages: STAGE_COUNT,
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === (s.body.form === 'err' ? s.body.at : s.body.answer) ? 'right' : 'wrong'),
  solution: (s) => [s.body.form === 'err' ? s.body.at : s.body.answer],
};
