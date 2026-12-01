// @vitest-environment node
/**
 * The rows of numbers without a page (LEARN-33): the bounds, one right answer - counted here by a search of its own,
 * not with the generator's `fills` and `mends` - the forms and rules of every stage, the hint, one seed one task.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { STAGE_COUNT, TOP, fills, goesBy, isConst, isGrow, isTurn, isTwo, mends, plain, seq, type SeqSpec } from './seq';

const TASKS = 1000;
const task = (stage: number, i: number) => seq.generate(stage, mulberry32(stage * 100_000 + i));

// ---- the rules, written again from the card: nothing of the generator is used below ----
const diffs = (r: number[]) => r.slice(1).map((v, i) => v - r[i]);
const constant = (r: number[]) => { const d = diffs(r); return d[0] !== 0 && d.every((x) => x === d[0]); };
const growing = (r: number[]) => {
  const d = diffs(r), dd = diffs(d);
  return (dd.every((x) => x === 1) || dd.every((x) => x === -1)) && (d.every((x) => x > 0) || d.every((x) => x < 0));
};
const inTurn = (r: number[]) => { const d = diffs(r); return d[0] !== d[1] && d[0] !== 0 && d[1] !== 0 && d.every((x, i) => i < 2 || x === d[i - 2]); };
const twoRows = (r: number[]) => constant(r.filter((_, i) => i % 2 === 0)) && constant(r.filter((_, i) => i % 2 === 1));
const BY = { const: constant, grow: growing, turn: inTurn, two: twoRows };
const ORDER = ['const', 'grow', 'turn', 'two'] as const;
/** The whole right row of a task. */
function right(s: SeqSpec): number[] {
  const r = s.body.row.map((v) => v as number);
  if (s.body.form === 'next') return [...r, s.body.answer];
  r[s.body.at] = s.body.answer;
  return r;
}

describe('seq generator', () => {
  it('runs without a page', () => { expect(typeof document).toBe('undefined'); });
  it('has five stages and numbers up to 20', () => { expect([STAGE_COUNT, seq.stages, TOP]).toEqual([5, 5, 20]); });

  it.each([1, 2, 3, 4, 5])(`stage %i: ${TASKS} tasks within bounds, going by their rule, with one right answer`, (stage) => {
    const forms = new Set<string>(), rules = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${JSON.stringify(b)}`;
      forms.add(b.form); rules.add(b.rule);
      expect([s.type, s.stage], why).toEqual(['seq', stage]);
      expect(s.prompt, why).toBe({ next: 't_pattern', gap: 'lq_row_gap', err: 'lq_row_err' }[b.form]);
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why)
        .toEqual([['lh1_seq', []], ['lh2_seq', ['arcs']], ['h3_show', ['pulseAnswer']]]);
      const whole = right(s);
      expect(whole.length === 5 || whole.length === 6 || whole.length === 7, why).toBe(true);
      expect(whole.every((v) => Number.isInteger(v) && v >= 0 && v <= TOP), why).toBe(true);
      // the right row goes by the rule named and by none of the rules met before it
      expect(BY[b.rule](whole), why).toBe(true);
      for (const e of ORDER.slice(0, ORDER.indexOf(b.rule))) expect(BY[e](whole), `${why}: also goes by "${e}"`).toBe(false);
      if (b.form === 'err') {
        expect(b.options, why).toEqual([]);
        const shown = b.row as number[];
        expect(shown[b.at], why).not.toBe(b.answer);
        expect(shown.every((v) => Number.isInteger(v) && v >= 0 && v <= TOP), why).toBe(true);
        // one place, one number: every other single change leaves a row of no constant and no growing step
        const ways: string[] = [];
        for (let at = 0; at < shown.length; at++) for (let v = 0; v <= TOP; v++) {
          if (v === shown[at]) continue;
          const r = [...shown]; r[at] = v;
          if (constant(r) || growing(r)) ways.push(`${at}:${v}`);
        }
        expect(ways, why).toEqual([`${b.at}:${b.answer}`]);
        expect(seq.solution(s, null), why).toEqual([b.at]);
        expect(shown.map((_, k) => seq.answer(s, null, k)).filter((o) => o === 'right').length, why).toBe(1);
        expect(seq.answer(s, null, b.at), why).toBe('right');
      } else {
        expect(b.at, why).toBe(b.form === 'next' ? b.row.length : b.row.indexOf(null));
        if (b.form === 'gap') expect(b.at > 0 && b.at < b.row.length - 1, why).toBe(true);
        expect(b.row.filter((v) => v === null).length, why).toBe(b.form === 'gap' ? 1 : 0);
        expect(b.options.length, why).toBe(4);
        expect(new Set(b.options).size, why).toBe(4);
        expect([...b.options].sort((x, y) => x - y), why).toEqual(b.options);
        expect(b.options.every((v) => Number.isInteger(v) && v >= 0 && v <= TOP), why).toBe(true);
        // of all the numbers 0..20 only the answer makes a row of this rule or of an earlier one
        const fit: number[] = [];
        for (let v = 0; v <= TOP; v++) {
          const r = b.row.map((x) => x as number); r[b.at] = v;
          if (ORDER.slice(0, ORDER.indexOf(b.rule) + 1).some((e) => BY[e](r))) fit.push(v);
        }
        expect(fit, why).toEqual([b.answer]);
        expect(b.options.filter((v) => seq.answer(s, null, v) === 'right'), why).toEqual([b.answer]);
        expect(seq.solution(s, null), why).toEqual([b.answer]);
      }
    }
    expect([...forms].sort(), `forms of stage ${stage}`).toEqual({ 1: ['gap', 'next'], 2: ['gap', 'next'], 3: ['err'], 4: ['gap', 'next'], 5: ['err', 'next'] }[stage]);
    expect([...rules].sort(), `rules of stage ${stage}`).toEqual({ 1: ['const'], 2: ['const'], 3: ['const'], 4: ['grow', 'turn'], 5: ['grow', 'two'] }[stage]);
  });

  it('the steps of the stages: 2 on the first, 3 to 5 on the second, 1 to 3 where a number is wrong', () => {
    for (const [stage, sizes] of [[1, [2]], [2, [3, 4, 5]], [3, [1, 2, 3]]] as const) {
      const seen = new Set<number>();
      for (let i = 0; i < TASKS; i++) { const r = right(task(stage, i)); seen.add(Math.abs(r[1] - r[0])); }
      expect([...seen].sort(), `stage ${stage}`).toEqual(sizes);
    }
  });

  it('one seed is one task, and no task takes the fifty draws that end in the plain one', () => {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) {
      let most = 0;
      for (let i = 0; i < TASKS; i++) {
        // a draw asks the rng at least three times: fifty failed draws would be 150 calls and more
        let calls = 0;
        const rnd = mulberry32(stage * 100_000 + i), s = seq.generate(stage, () => { calls++; return rnd(); });
        most = Math.max(most, calls);
        if (i < 50) expect(task(stage, i), `stage ${stage}, seed #${i}`).toEqual(s);
      }
      expect(most, `stage ${stage}: the most calls of the rng for one task`).toBeLessThan(120);
    }
  });

  it('a stage outside 1..5 is brought within', () => {
    expect(seq.generate(0, mulberry32(1)).stage).toBe(1);
    expect(seq.generate(9, mulberry32(1)).stage).toBe(5);
    expect(seq.generate(NaN, mulberry32(1)).stage).toBe(1);
  });

  it('rows up and rows down, and the wrong number at an end too', () => {
    const up = new Set<boolean>(), ends = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const r = right(task(2, i)); up.add(r[1] > r[0]);
      const e = task(3, i).body; if (e.at === 0) ends.add('first'); if (e.at === e.row.length - 1) ends.add('last');
    }
    expect(up.size).toBe(2);
    expect([...ends].sort()).toEqual(['first', 'last']);
  });

  // The checks a task passes before it is given. In the seeds above none of them turns a draw away (take one out and
  // those tests still pass), so each is shown here to tell a row of several answers from a row of one.
  it('the checks of the generator: the rules', () => {
    expect([isConst([2, 4, 6, 8]), isConst([5, 5, 5]), isConst([2, 4, 7])]).toEqual([true, false, false]);
    expect([isGrow([2, 4, 7, 11, 16]), isGrow([20, 19, 17, 14, 10]), isGrow([1, 6, 10, 13, 15]), isGrow([2, 4, 6, 8]), isGrow([1, 2, 4, 5])]).toEqual([true, true, true, false, false]);
    // a step that reaches zero or turns round is no growing step
    expect([isGrow([5, 7, 8, 8, 7]), isGrow([3, 5, 6, 6])]).toEqual([false, false]);
    expect([isTurn([1, 2, 5, 6, 9, 10]), isTurn([2, 4, 6, 8, 10, 12]), isTurn([1, 2, 5, 6, 9, 11])]).toEqual([true, false, false]);
    expect([isTwo([1, 10, 2, 9, 3, 8, 4]), isTwo([1, 10, 2, 9, 3, 7, 4])]).toEqual([true, false]);
    // a row of a later rule that also goes by an earlier one is not of the later rule
    expect([goesBy('grow', [2, 4, 7, 11]), goesBy('two', [2, 4, 6, 8, 10, 12]), goesBy('two', [1, 10, 2, 9, 3, 8])]).toEqual([true, false, true]);
  });

  it('the checks of the generator: one number that fits, one way to mend', () => {
    expect(fills([2, 4, 6, 8, 10], 5, isConst)).toEqual([12]);
    expect(fills([3, 7, 0, 15, 19], 2, isConst)).toEqual([11]);
    expect(fills([19, 20], 2, isConst)).toEqual([]);                  // the next number would leave 0..20
    expect(mends([2, 4, 6, 9, 10, 12], plain)).toEqual([[3, 8]]);
    expect(mends([3, 4, 6, 8, 10, 12], plain)).toEqual([[0, 2]]);
    // a short row can be mended in several places - such a draw is turned away
    expect(mends([1, 2, 4], plain).length).toBeGreaterThan(1);
    expect(mends([2, 4, 6, 8], plain)).toEqual([]);                   // nothing to mend that keeps it a row
  });
});
