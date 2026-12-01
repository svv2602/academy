// @vitest-environment node
/**
 * The square of pictures without a page (LEARN-33): the sizes and the empty cells of every stage, one solution -
 * counted here by a search of its own over every filling - told cell by cell without guessing, and how the task takes
 * a picture.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { HOLES, STAGE_COUNT, latin, type LatinBody } from './latin';

const TASKS = 1000;
const task = (stage: number, i: number) => latin.generate(stage, mulberry32(stage * 100_000 + i));

// ---- written again from the card ----
/** No picture twice in a row or in a column (the empty cells left out). */
function sound(cells: (number | null)[], n: number) {
  for (let k = 0; k < n; k++) {
    const row = cells.slice(k * n, k * n + n).filter((v) => v !== null), col = cells.filter((_, i) => i % n === k).filter((v) => v !== null);
    if (new Set(row).size !== row.length || new Set(col).size !== col.length) return false;
  }
  return true;
}
/** Every square that fills the empty cells with no picture twice, by trying every picture in every empty cell. */
function fillings(cells: (number | null)[], n: number): number[][] {
  const i = cells.indexOf(null);
  if (i < 0) return [cells as number[]];
  const out: number[][] = [];
  for (let p = 0; p < n; p++) { const next = [...cells]; next[i] = p; if (sound(next, n)) out.push(...fillings(next, n)); }
  return out;
}
/** The pictures a cell may hold by its row and column. */
function left(cells: (number | null)[], n: number, i: number) {
  const seen = new Set<number | null>([...cells.slice(Math.floor(i / n) * n, Math.floor(i / n) * n + n), ...cells.filter((_, k) => k % n === i % n)]);
  return Array.from({ length: n }, (_, p) => p).filter((p) => !seen.has(p));
}
const holesOf = (b: LatinBody) => b.given.flatMap((v, i) => (v === null ? [i] : []));

describe('latin generator', () => {
  it('runs without a page', () => { expect(typeof document).toBe('undefined'); });
  it('four stages: 3 x 3 with three and with four or five empty cells, 4 x 4 with five or six and with eight or nine', () => {
    expect([STAGE_COUNT, latin.stages]).toEqual([4, 4]);
    expect(HOLES).toEqual({ 1: { n: 3, holes: [3, 3] }, 2: { n: 3, holes: [4, 5] }, 3: { n: 4, holes: [5, 6] }, 4: { n: 4, holes: [8, 9] } });
  });

  it.each([1, 2, 3, 4])(`stage %i: ${TASKS} squares with one solution, told cell by cell`, (stage) => {
    const counts = new Set<number>(), squares = new Set<string>();
    let waits = 0;
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${JSON.stringify(b)}`;
      const { n, holes: [min, max] } = HOLES[stage];
      expect([s.type, s.stage, s.prompt, b.n], why).toEqual(['latin', stage, 'lq_latin', n]);
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why).toEqual([['lh1_latin', []], ['lh2_latin', ['dimUsed']], ['h3_show', ['pulseNext']]]);
      expect(b.pics.length, why).toBe(n);
      expect(new Set(b.pics).size, why).toBe(n);
      expect([b.given.length, b.solved.length], why).toEqual([n * n, n * n]);
      const holes = holesOf(b);
      counts.add(holes.length);
      expect(holes.length >= min && holes.length <= max, why).toBe(true);
      // the solution is a square, the given cells are its cells, and it is the only filling
      expect(sound(b.solved, n) && b.solved.every((p) => Number.isInteger(p) && p >= 0 && p < n), why).toBe(true);
      expect(b.given.every((v, k) => v === null || v === b.solved[k]), why).toBe(true);
      expect(fillings(b.given, n), why).toEqual([b.solved]);
      squares.add(b.solved.join(''));
      // the solution of the model: every empty cell once, each told by its row and column when its turn comes
      const st = latin.start(s), way = latin.solution(s, st);
      expect(way.map((x) => x.cell).sort((x, y) => x - y), why).toEqual(holes);
      const cells = [...b.given];
      for (const [k, { cell, pic }] of way.entries()) {
        expect(left(cells, n, cell), `${why}: step ${k}`).toEqual([pic]);
        cells[cell] = pic;
        expect(latin.answer(s, st, { cell, pic }), `${why}: step ${k}`).toBe(k === way.length - 1 ? 'right' : 'step');
      }
      expect(st.cells, why).toEqual(b.solved);
      if (holes.some((h) => left(b.given, n, h).length > 1)) waits++;
      if (stage === 1) {
        // one empty cell in every row and in every column
        expect(new Set(holes.map((h) => Math.floor(h / n))).size, why).toBe(n);
        expect(new Set(holes.map((h) => h % n)).size, why).toBe(n);
      }
    }
    expect([...counts].sort((x, y) => x - y), `empty cells of stage ${stage}`).toEqual(Array.from({ length: HOLES[stage].holes[1] - HOLES[stage].holes[0] + 1 }, (_, k) => HOLES[stage].holes[0] + k));
    expect(squares.size, `different squares of stage ${stage}`).toBeGreaterThanOrEqual(stage <= 2 ? 12 : 100);
    // on the top stage some cell always waits for another; on the first none does
    if (stage === 4) expect(waits).toBe(TASKS);
    if (stage === 1) expect(waits).toBe(0);
  });

  it('a picture put: wrong where the solution has another, nothing into a cell that is full, the state kept', () => {
    const s = task(3, 7), st = latin.start(s), [first] = latin.solution(s, st);
    const other = (first.pic + 1) % s.body.n, full = s.body.given.findIndex((v) => v !== null);
    expect(latin.answer(s, st, { cell: first.cell, pic: other })).toBe('wrong');
    expect(st.cells).toEqual(s.body.given);
    expect(latin.answer(s, st, { cell: full, pic: s.body.solved[full] })).toBe('ignored');
    expect(latin.answer(s, st, { cell: -1, pic: 0 })).toBe('ignored');
    expect(latin.answer(s, st, { cell: 99, pic: 0 })).toBe('ignored');
    expect(latin.answer(s, st, first)).toBe('step');
    expect(latin.answer(s, st, first)).toBe('ignored');
    // the solution goes on from where she is, without the cell she filled
    expect(latin.solution(s, st).some((x) => x.cell === first.cell)).toBe(false);
    expect(latin.solution(s, st).length).toBe(holesOf(s.body).length - 1);
  });

  it('the cells may be filled in any order: the solution from any state ends the task', () => {
    for (let i = 0; i < 100; i++) {
      const s = task(4, i), st = latin.start(s), holes = holesOf(s.body);
      // she fills two cells of her own choice first, the last empty ones
      for (const cell of holes.slice(-2)) expect(latin.answer(s, st, { cell, pic: s.body.solved[cell] })).toBe('step');
      const way = latin.solution(s, st);
      expect(way.length).toBe(holes.length - 2);
      way.forEach((x, k) => expect(latin.answer(s, st, x)).toBe(k === way.length - 1 ? 'right' : 'step'));
    }
  });

  it('one seed is one task, no task takes the fifty draws; a stage outside 1..4 is brought within', () => {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) {
      let most = 0;
      for (let i = 0; i < TASKS; i++) {
        let calls = 0;
        const rnd = mulberry32(stage * 100_000 + i), s = latin.generate(stage, () => { calls++; return rnd(); });
        most = Math.max(most, calls);
        if (i < 50) expect(task(stage, i)).toEqual(s);
      }
      // a draw of 4 x 4 asks the rng some thirty times (three shuffles, the cells, the pictures): fifty draws - 1500
      expect(most, `stage ${stage}: the most calls of the rng for one task`).toBeLessThan(800);
    }
    expect(latin.generate(0, mulberry32(1)).stage).toBe(1);
    expect(latin.generate(6, mulberry32(1)).stage).toBe(4);
  });
});
