/**
 * A row of numbers (LEARN-33, the skill of the number series): 5 or 6 numbers within 0..TOP that go by a rule. Three
 * forms: what comes next, which number is missing inside the row (both answered with one of four numbers), and which
 * number of the row is wrong (answered by touching it).
 *
 * The rules, in the order the stages meet them: a constant step; a step that grows or shrinks by one each time
 * (2 4 7 11 16); two steps in turn (1 2 5 6 9 10); two rows through one (1 10 2 9 3 8).
 *   1 - a step of 2, next or missing;  2 - a step of 3..5, next or missing;  3 - a wrong number, a constant step;
 *   4 - a step that grows, or two steps in turn, next or missing;  5 - a wrong number where the step grows, or two rows
 *   through one, next.
 * One answer only (`fills`, `mends`): a missing or next number is the only one within 0..TOP that makes the row go by
 * the rule of the task; a wrong number is the only place where one other number makes the row go by a constant or a
 * growing step. A row of a later rule never goes by an earlier one.
 */
import { pick, randInt, shuffle } from '../core/util';
import type { Rng } from '../core/rng';
import { drawn, ladder, within, type LogicModel, type LogicSpec } from './types';

/** The largest number of a row. */
export const TOP = 20;
export type SeqForm = 'next' | 'gap' | 'err';
export type SeqRule = 'const' | 'grow' | 'turn' | 'two';

export interface SeqBody {
  form: SeqForm;
  rule: SeqRule;
  /** The row as shown: null at the missing place of "gap"; the wrong number in its place of "err". */
  row: (number | null)[];
  /** The place asked for: `row.length` for "next", the missing place, the place of the wrong number. */
  at: number;
  /** The right number of that place. */
  answer: number;
  /** The four numbers to choose from, ascending ("next" and "gap"); none for "err". */
  options: number[];
}
export type SeqSpec = LogicSpec<'seq', SeqBody>;

const steps = (r: readonly number[]) => r.slice(1).map((v, i) => v - r[i]);
/** A constant step, not zero. */
export const isConst = (r: readonly number[]) => { const d = steps(r); return d.length >= 2 && d[0] !== 0 && d.every((x) => x === d[0]); };
/** A step that grows or shrinks by one each time and never turns round (no zero step, one direction). */
export function isGrow(r: readonly number[]) {
  const d = steps(r), dd = steps(d);
  return d.length >= 3 && Math.abs(dd[0]) === 1 && dd.every((x) => x === dd[0]) && d.every((x) => x !== 0 && Math.sign(x) === Math.sign(d[0]));
}
/** Two steps in turn, both not zero and not the same. */
export function isTurn(r: readonly number[]) {
  const d = steps(r);
  return d.length >= 4 && d[0] !== d[1] && d[0] !== 0 && d[1] !== 0 && d.every((x, i) => i < 2 || x === d[i - 2]);
}
/** Two rows through one, each of a constant step. */
export function isTwo(r: readonly number[]) {
  const a = r.filter((_, i) => i % 2 === 0), b = r.filter((_, i) => i % 2 === 1);
  return a.length >= 3 && b.length >= 3 && isConst(a) && isConst(b);
}
const RULES: Record<SeqRule, (r: readonly number[]) => boolean> = { const: isConst, grow: isGrow, turn: isTurn, two: isTwo };
/** The rules a row of `rule` must not go by: the ones met before it. */
const EARLIER: Record<SeqRule, readonly SeqRule[]> = { const: [], grow: ['const'], turn: ['const', 'grow'], two: ['const', 'grow', 'turn'] };
/** Whether the whole row goes by `rule` and by no rule met before it. */
export const goesBy = (rule: SeqRule, r: readonly number[]) => RULES[rule](r) && !EARLIER[rule].some((e) => RULES[e](r));

const inRange = (r: readonly number[]) => r.every((v) => Number.isInteger(v) && v >= 0 && v <= TOP);
const put = (r: readonly number[], at: number, v: number) => { const c = [...r]; c[at] = v; return c; };
/** The numbers within 0..TOP that make the row go by `fits` when put at `at` (`at` may be the place after the row). */
export function fills(r: readonly number[], at: number, fits: (r: readonly number[]) => boolean): number[] {
  const out: number[] = [];
  for (let v = 0; v <= TOP; v++) if (fits(put(r, at, v))) out.push(v);
  return out;
}
/** Every way to mend the row with one other number: [place, number] pairs after which it goes by `fits`. */
export function mends(r: readonly number[], fits: (r: readonly number[]) => boolean): [at: number, v: number][] {
  const out: [number, number][] = [];
  for (let at = 0; at < r.length; at++) for (let v = 0; v <= TOP; v++) if (v !== r[at] && fits(put(r, at, v))) out.push([at, v]);
  return out;
}
/** What a wrong number is looked for by: the steps a child knows by then - a constant one or one that grows. */
export const plain = (r: readonly number[]) => isConst(r) || isGrow(r);

/** A whole row of `n` numbers by `rule`, or null when the draw left 0..TOP. */
function whole(rule: SeqRule, n: number, sizes: readonly number[], rng: Rng): number[] | null {
  const up = pick([true, false], rng), size = pick(sizes, rng), sign = up ? 1 : -1;
  let d: number[];
  if (rule === 'const') d = Array<number>(n - 1).fill(sign * size);
  else if (rule === 'grow') { const more = pick([true, false], rng); d = Array.from({ length: n - 1 }, (_, i) => sign * (more ? size + i : size + n - 2 - i)); }
  else if (rule === 'turn') { const other = pick(sizes.filter((s) => s !== size), rng); d = Array.from({ length: n - 1 }, (_, i) => sign * (i % 2 ? other : size)); }
  else {
    // two rows through one: the first goes one way by `size`, the second the other way
    const a = randInt(0, TOP, rng), b = randInt(0, TOP, rng), other = pick(sizes, rng);
    const r = Array.from({ length: n }, (_, i) => (i % 2 ? b - sign * other * ((i - 1) / 2) : a + sign * size * (i / 2)));
    return inRange(r) && goesBy(rule, r) ? r : null;
  }
  const span = d.reduce((s, x) => s + x, 0);
  const lo = Math.max(0, -Math.min(0, ...d.map((_, i) => d.slice(0, i + 1).reduce((s, x) => s + x, 0))));
  const hi = TOP - Math.max(0, ...d.map((_, i) => d.slice(0, i + 1).reduce((s, x) => s + x, 0)));
  if (lo > hi || span === 0) return null;
  const r = [randInt(lo, hi, rng)];
  for (const x of d) r.push(r[r.length - 1] + x);
  return inRange(r) && goesBy(rule, r) ? r : null;
}

/** Four numbers to choose from: the answer, the number the step before it would give when that is another one, and near ones. */
function choices(answer: number, lure: number | null, rng: Rng): number[] | null {
  const set = new Set([answer]);
  if (lure !== null && lure >= 0 && lure <= TOP) set.add(lure);
  for (const d of shuffle([-1, 1, -2, 2, 3, -3], rng)) { const v = answer + d; if (v >= 0 && v <= TOP && set.size < 4) set.add(v); }
  return set.size === 4 ? [...set].sort((a, b) => a - b) : null;
}

/** What each stage draws: the rule, the form, the sizes of its steps, how many numbers the whole row has. */
interface Draw { rule: SeqRule; form: SeqForm; sizes: readonly number[]; n: number }
const STAGES: Record<number, (rng: Rng) => Draw> = {
  1: (rng) => ({ rule: 'const', form: pick(['next', 'gap'] as const, rng), sizes: [2], n: 6 }),
  2: (rng) => ({ rule: 'const', form: pick(['next', 'gap'] as const, rng), sizes: [3, 4, 5], n: pick([5, 6], rng) }),
  3: () => ({ rule: 'const', form: 'err', sizes: [1, 2, 3], n: 6 }),
  4: (rng) => ({ rule: pick(['grow', 'turn'] as const, rng), form: pick(['next', 'gap'] as const, rng), sizes: [1, 2, 3], n: 6 }),
  5: (rng) => (pick([true, false], rng) ? { rule: 'grow', form: 'err', sizes: [1, 2, 3], n: 6 } : { rule: 'two', form: 'next', sizes: [1, 2], n: 7 }),
};
export const STAGE_COUNT = 5;

const PROMPT: Record<SeqForm, string> = { next: 't_pattern', gap: 'lq_row_gap', err: 'lq_row_err' };
const spec = (stage: number, body: SeqBody): SeqSpec =>
  ({ type: 'seq', stage, prompt: PROMPT[body.form], hint: ladder('lh1_seq', { key: 'lh2_seq', steps: [{ do: 'arcs' }] }), body });

/** One draw of a task of the stage, or null when it did not pass its check. */
function draw(stage: number, rng: Rng): SeqSpec | null {
  const { rule, form, sizes, n } = STAGES[stage](rng);
  const r = whole(rule, n, sizes, rng);
  if (!r) return null;
  if (form === 'err') {
    const at = randInt(0, n - 1, rng), wrong = r[at] + pick([-2, -1, 1, 2], rng);
    const row = put(r, at, wrong);
    if (!inRange(row) || new Set(row).size !== row.length || plain(row)) return null;
    const ways = mends(row, plain);
    if (ways.length !== 1 || ways[0][0] !== at || ways[0][1] !== r[at]) return null;
    return spec(stage, { form, rule, row, at, answer: r[at], options: [] });
  }
  const at = form === 'next' ? n - 1 : randInt(1, n - 2, rng), shown = form === 'next' ? r.slice(0, -1) : r;
  // the one number that fits: by the rule of the task alone, and by no earlier rule either
  const fit = fills(shown, at, (x) => RULES[rule](x) || EARLIER[rule].some((e) => RULES[e](x)));
  if (fit.length !== 1 || fit[0] !== r[at]) return null;
  // the number the step before the asked place would give, were it taken once more
  const lure = at >= 2 ? r[at - 1] + (r[at - 1] - r[at - 2]) : null;
  const options = choices(r[at], lure !== r[at] ? lure : null, rng);
  if (!options) return null;
  const row: (number | null)[] = form === 'next' ? shown : r.map((v, i) => (i === at ? null : v));
  return spec(stage, { form, rule, row, at, answer: r[at], options });
}

/** The task that always passes: 2 4 6 8 10 and what comes next. */
const plainTask = (stage: number): SeqSpec => spec(stage, { form: 'next', rule: 'const', row: [2, 4, 6, 8, 10], at: 5, answer: 12, options: [10, 11, 12, 14] });

export function generate(stage: number, rng: Rng): SeqSpec {
  const st = within(STAGE_COUNT, stage);
  return drawn(() => draw(st, rng), () => plainTask(st));
}

/** The input: the number chosen ("next", "gap") or the place touched ("err"). */
export const seq: LogicModel<SeqSpec, null, number> = {
  stages: STAGE_COUNT,
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === (s.body.form === 'err' ? s.body.at : s.body.answer) ? 'right' : 'wrong'),
  solution: (s) => [s.body.form === 'err' ? s.body.at : s.body.answer],
};
