// @vitest-environment node
/**
 * The rows of figures with a hole or a mistake, without a page (LEARN-33): the forms of the stages, the figures, one
 * right answer - found here by a search of its own over every place and every figure - the hint, one seed one task.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { STAGE_COUNT, fits, mends, repeats, rowfix, type RowfixSpec } from './rowfix';

const TASKS = 1000;
const task = (stage: number, i: number) => rowfix.generate(stage, mulberry32(stage * 100_000 + i));
const COLORS = ['red', 'blue', 'yellow', 'green'], SHAPES = ['circle', 'triangle', 'square'];
const ALL = COLORS.flatMap((c) => SHAPES.map((s) => `${c} ${s}`));
const parts = (k: string) => { const [color, shape, more] = k.split(' '); return { color, shape, more }; };
// ---- "repeats", written again from the card: a unit of at most four, shown twice and begun a third time ----
const unitOf = (seq: string[]) => { for (let p = 1; p <= 4 && seq.length >= 2 * p + 1; p++) if (seq.every((v, i) => i < p || v === seq[i - p])) return p; return 0; };
const regular = (row: string[]) => unitOf(row.map((k) => parts(k).color)) > 0 && unitOf(row.map((k) => parts(k).shape)) > 0;
const whole = (s: RowfixSpec) => s.body.row.map((k, i) => (i === s.body.at ? s.body.answer : k));

describe('rowfix generator', () => {
  it('runs without a page', () => { expect(typeof document).toBe('undefined'); });
  it('has four stages', () => { expect([STAGE_COUNT, rowfix.stages]).toEqual([4, 4]); });

  it.each([1, 2, 3, 4])(`stage %i: ${TASKS} tasks of its form with one right answer`, (stage) => {
    const two = stage >= 3, units = new Set<string>(), wrongIn = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${JSON.stringify(b)}`;
      expect([s.type, s.stage, b.form], why).toEqual(['rowfix', stage, stage % 2 ? 'gap' : 'err']);
      expect(s.prompt, why).toBe(b.form === 'gap' ? 'lq_row_gap' : 'lq_row_err');
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why).toEqual(two
        ? [['h1_pattern_two', []], ['h2_pattern_two', ['markUnits']], ['h3_show', ['pulseAnswer']]]
        : [['h_pattern', []], ['h2_pattern', ['markUnits']], ['h3_show', ['pulseAnswer']]]);
      units.add(b.unit);
      const row = whole(s);
      expect(row.length >= 7 && row.length <= 9, why).toBe(true);
      expect(row.every((k) => ALL.includes(k)), why).toBe(true);
      expect(b.at > 0 && b.at < row.length - 1, why).toBe(true);
      // the right row repeats: the colour alone on stages 1 and 2 (one shape), the colour and the shape on 3 and 4
      expect(regular(row), why).toBe(true);
      const shapes = new Set(row.map((k) => parts(k).shape)).size, colors = new Set(row.map((k) => parts(k).color)).size;
      expect(two ? shapes >= 2 && colors >= 2 : shapes === 1 && colors >= 2, why).toBe(true);
      if (two) expect([unitOf(row.map((k) => parts(k).color)), unitOf(row.map((k) => parts(k).shape))].sort(), why).toEqual([2, 3]);
      if (b.form === 'gap') {
        expect(b.row[b.at], why).toBe('');
        expect(b.row.filter((k) => k === '').length, why).toBe(1);
        expect(ALL.filter((f) => regular(b.row.map((k, j) => (j === b.at ? f : k)))), why).toEqual([b.answer]);
        expect(b.options.length, why).toBe(3);
        expect(new Set(b.options).size, why).toBe(3);
        expect(b.options.every((k) => ALL.includes(k)), why).toBe(true);
        expect(b.options.filter((k) => rowfix.answer(s, null, k) === 'right'), why).toEqual([b.answer]);
        expect(rowfix.solution(s, null), why).toEqual([b.answer]);
        // with two features neither feature alone picks the answer: one wrong figure has its colour, one its shape
        if (two) {
          const a = parts(b.answer), wrong = b.options.filter((k) => k !== b.answer).map(parts);
          expect(wrong.filter((w) => w.color === a.color).length, why).toBe(1);
          expect(wrong.filter((w) => w.shape === a.shape).length, why).toBe(1);
        }
      } else {
        expect(b.options, why).toEqual([]);
        expect(b.row.every((k) => ALL.includes(k)), why).toBe(true);
        expect(regular(b.row), why).toBe(false);
        const ways: string[] = [];
        for (let at = 0; at < b.row.length; at++) for (const f of ALL) if (f !== b.row[at] && regular(b.row.map((k, j) => (j === at ? f : k)))) ways.push(`${at}:${f}`);
        expect(ways, why).toEqual([`${b.at}:${b.answer}`]);
        const w = parts(b.row[b.at]), a = parts(b.answer);
        // wrong in one feature alone
        expect(Number(w.color !== a.color) + Number(w.shape !== a.shape), why).toBe(1);
        wrongIn.add(w.color !== a.color ? 'color' : 'shape');
        expect(b.row.map((_, k) => rowfix.answer(s, null, k)).filter((o) => o === 'right').length, why).toBe(1);
        expect(rowfix.solution(s, null), why).toEqual([b.at]);
      }
    }
    expect(units.size, `units of stage ${stage}`).toBeGreaterThanOrEqual(two ? 6 : 5);
    if (stage === 2) expect([...wrongIn]).toEqual(['color']);
    if (stage === 4) expect([...wrongIn].sort()).toEqual(['color', 'shape']);
  });

  it('one seed is one task, and no task takes the fifty draws that end in the plain one', () => {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) {
      let most = 0;
      for (let i = 0; i < TASKS; i++) {
        let calls = 0;
        const rnd = mulberry32(stage * 100_000 + i), s = rowfix.generate(stage, () => { calls++; return rnd(); });
        most = Math.max(most, calls);
        if (i < 50) expect(task(stage, i), `stage ${stage}, seed #${i}`).toEqual(s);
      }
      // a draw asks the rng nine times at least (two shuffles, the unit, the length, the place)
      expect(most, `stage ${stage}: the most calls of the rng for one task`).toBeLessThan(200);
    }
  });

  it('a stage outside 1..4 is brought within', () => {
    expect(rowfix.generate(0, mulberry32(1)).stage).toBe(1);
    expect(rowfix.generate(7, mulberry32(1)).stage).toBe(4);
  });

  // The check a hole passes before it is given: in the seeds above it turns no draw away, so it is shown here.
  it('the checks of the generator: what repeats, the one figure that fits, the one way to mend', () => {
    const [r, b, g] = ['red circle', 'blue circle', 'green circle'];
    expect(repeats([r, r, b, r, r, b, r])).toBe(true);
    expect(repeats([r, r, b, r, b, b, r])).toBe(false);
    // a unit must be shown twice and begun a third time: six figures of a unit of three are too few
    expect(repeats([r, b, g, r, b, g])).toBe(false);
    expect(repeats([r, b, g, r, b, g, r])).toBe(true);
    expect(fits([r, r, b, r, r, '', r], 5)).toEqual([b]);
    // every figure but one alike: the hole in a row of one colour is that colour
    expect(fits([r, r, r, '', r, r, r], 3)).toEqual([r]);
    expect(mends([r, r, b, r, r, b, r, g, b])).toEqual([[7, r]]);
    // seven figures with one wrong may be mended two ways (red red blue, or red green blue) - such a draw is turned away
    expect(mends([r, r, b, r, g, b, r])).toEqual([[1, g], [4, r]]);
    expect(mends([r, r, b, r, r, b, r])).toEqual([]);
    // the colour and the shape apart: a triangle among circles of the right colours is mended in its shape alone
    expect(mends([r, b, r, 'blue triangle', r, b, r])).toEqual([[3, b]]);
  });
});
