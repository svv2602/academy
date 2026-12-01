// @vitest-environment node
/**
 * The tables of two rules without a page (LEARN-33): the table of every stage, and one right answer - a picture is
 * right when every feature of the filled table goes by the rows or by the columns, checked here from the cells alone.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { STAGE_COUNT, matrix, type MatrixBody } from './matrix';

const TASKS = 1000;
const task = (stage: number, i: number) => matrix.generate(stage, mulberry32(stage * 100_000 + i));
const COLORS = ['red', 'blue', 'yellow', 'green'], SHAPES = ['circle', 'triangle', 'square'];
/** A cell read from its key, by the form the card gives: "<colour> <shape>[ small]*<how many>". */
function read(key: string) {
  const m = /^(\w+) (\w+)( small)?\*([123])$/.exec(key);
  if (!m || !COLORS.includes(m[1]) || !SHAPES.includes(m[2])) throw new Error(`not a cell: "${key}"`);
  return { color: m[1], shape: m[2], small: m[3] !== undefined, n: Number(m[4]) };
}
const FEATURES = ['color', 'shape', 'small', 'n'] as const;
/** How a feature goes in a filled table: "same", "row" (one value a row), "col" (one value a column) or "none". */
function goes(cells: ReturnType<typeof read>[], size: number, f: typeof FEATURES[number]) {
  const v = (r: number, c: number) => cells[r * size + c][f], all = Array.from({ length: size }, (_, i) => i);
  const byRow = all.every((r) => all.every((c) => v(r, c) === v(r, 0))), byCol = all.every((c) => all.every((r) => v(r, c) === v(0, c)));
  return byRow && byCol ? 'same' : byRow ? 'row' : byCol ? 'col' : 'none';
}
const filled = (b: MatrixBody, key: string) => b.cells.map((k, i) => read(i === b.at ? key : k));
const regular = (b: MatrixBody, key: string) => FEATURES.every((f) => goes(filled(b, key), b.size, f) !== 'none');

describe('matrix generator', () => {
  it('runs without a page', () => { expect(typeof document).toBe('undefined'); });
  it('has four stages', () => { expect([STAGE_COUNT, matrix.stages]).toEqual([4, 4]); });

  it.each([1, 2, 3, 4])(`stage %i: ${TASKS} tables with one picture that fits both rules`, (stage) => {
    const places = new Set<number>(), seen = new Set<string>(), ways = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${JSON.stringify(b)}`;
      expect([s.type, s.stage, s.prompt], why).toEqual(['matrix', stage, 'lq_matrix']);
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why).toEqual([['lh1_matrix', []], ['lh2_matrix', ['frameLines']], ['h3_show', ['pulseAnswer']]]);
      expect(b.size, why).toBe(stage <= 2 ? 2 : 3);
      expect(b.cells.length, why).toBe(b.size * b.size);
      expect(b.cells.filter((k) => k === '').length, why).toBe(1);
      expect(b.cells[b.at], why).toBe('');
      places.add(b.at);
      // four pictures, all different, each a cell; one of them fits, found from the cells alone
      expect(b.options.length, why).toBe(4);
      expect(new Set(b.options).size, why).toBe(4);
      expect(b.options.filter((k) => regular(b, k)), why).toEqual([b.answer]);
      expect(b.options.filter((k) => matrix.answer(s, null, k) === 'right'), why).toEqual([b.answer]);
      expect(matrix.solution(s, null), why).toEqual([b.answer]);
      // the rules as the table shows them: what goes by the column changes along a row, what goes by the row - down a column
      const table = filled(b, b.answer), how = Object.fromEntries(FEATURES.map((f) => [f, goes(table, b.size, f)]));
      expect(FEATURES.filter((f) => how[f] === 'col').sort(), why).toEqual([...b.across].sort());
      expect(FEATURES.filter((f) => how[f] === 'row').sort(), why).toEqual([...b.down].sort());
      expect([b.across.length, b.down.length], why).toEqual(stage === 2 ? [2, 1] : [1, 1]);
      ways.add(`${b.across.join('+')}|${b.down.join('+')}`);
      // every cell of the table differs from every other: no two rows and no two columns alike
      expect(new Set(table.map((c) => JSON.stringify(c))).size, why).toBe(b.size * b.size);
      // the wrong pictures: one breaks the rule of the row, one of the column, one both - seen as the features that go nowhere
      const broken = b.options.filter((k) => k !== b.answer).map((k) => FEATURES.filter((f) => goes(filled(b, k), b.size, f) === 'none').sort().join('+'));
      expect(broken.sort(), why).toEqual([b.across.join('+'), b.down.join('+'), [...b.across, ...b.down].sort().join('+')].map((x) => x.split('+').sort().join('+')).sort());
      if (stage === 3) expect([...b.across, ...b.down].sort(), why).toEqual(['color', 'shape']);
      if (stage === 4) {
        expect([...b.across, ...b.down].includes('n'), why).toBe(true);
        // the number grows or falls by one along its way, never 1 3 2
        const line = b.across.includes('n') ? [0, 1, 2].map((c) => table[c].n) : [0, 1, 2].map((r) => table[r * 3].n);
        expect(['1,2,3', '3,2,1'], why).toContain(line.join());
      }
      seen.add(b.cells.join('|'));
    }
    expect([...places].sort((x, y) => x - y), `the empty cell of stage ${stage}`).toEqual(stage <= 2 ? [3] : stage === 3 ? [8] : [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(seen.size, `different tables of stage ${stage}`).toBeGreaterThan(TASKS * 0.5);
    expect(ways.size, `the pairs of rules of stage ${stage}: ${[...ways].join(', ')}`).toBeGreaterThanOrEqual(stage === 3 ? 2 : stage === 4 ? 4 : 12);
  });

  it('one seed is one task; a stage outside 1..4 is brought within', () => {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) for (let i = 0; i < 50; i++) expect(task(stage, i)).toEqual(task(stage, i));
    expect(matrix.generate(0, mulberry32(1)).stage).toBe(1);
    expect(matrix.generate(6, mulberry32(1)).stage).toBe(4);
  });
});
