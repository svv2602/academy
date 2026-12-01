// @vitest-environment node
/**
 * Counting figures without a page (LEARN-33): the pictures of every stage, and the count of each picture taken again
 * from its lines alone - every point where two lines meet, every three or four of them joined by lines - against the
 * list of figures the generator gives.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { STAGE_COUNT, TOP, figcount, type FigcountBody, type Line } from './figcount';

const TASKS = 1000;
const task = (stage: number, i: number) => figcount.generate(stage, mulberry32(stage * 100_000 + i));

// ---- the count from the lines alone ----
type P = [number, number];
const EPS = 1e-9;
const same = (a: P, b: P) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;
/** Whether the point lies on the line, its ends counted. */
function on(p: P, [x1, y1, x2, y2]: Line) {
  const cross = (x2 - x1) * (p[1] - y1) - (y2 - y1) * (p[0] - x1);
  return Math.abs(cross) < EPS && p[0] >= Math.min(x1, x2) - EPS && p[0] <= Math.max(x1, x2) + EPS && p[1] >= Math.min(y1, y2) - EPS && p[1] <= Math.max(y1, y2) + EPS;
}
/** The point two lines cross at, when they are not parallel and it lies on both. */
function crossing(a: Line, b: Line): P | null {
  const d = (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]);
  if (Math.abs(d) < EPS) return null;
  const t = ((b[0] - a[0]) * (b[3] - b[1]) - (b[1] - a[1]) * (b[2] - b[0])) / d;
  const p: P = [a[0] + t * (a[2] - a[0]), a[1] + t * (a[3] - a[1])];
  return on(p, a) && on(p, b) ? p : null;
}
function nodes(lines: Line[]): P[] {
  const out: P[] = [];
  const add = (p: P) => { if (!out.some((q) => same(p, q))) out.push(p); };
  for (const l of lines) { add([l[0], l[1]]); add([l[2], l[3]]); }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) { const p = crossing(lines[i], lines[j]); if (p) add(p); }
  return out;
}
/** Two points are joined when one drawn line holds both. */
const joined = (lines: Line[], a: P, b: P) => lines.some((l) => on(a, l) && on(b, l));
function count(b: FigcountBody): number {
  const pts = nodes(b.lines), n = pts.length;
  let found = 0;
  if (b.ask === 'tri') {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
      const [p, q, r] = [pts[i], pts[j], pts[k]];
      const flat = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) < EPS;
      if (!flat && joined(b.lines, p, q) && joined(b.lines, q, r) && joined(b.lines, p, r)) found++;
    }
    return found;
  }
  // rectangles with sides along the box: two corners across, the other two must be points too, the four sides drawn
  for (const p of pts) for (const r of pts) {
    if (!(r[0] > p[0] + EPS && r[1] > p[1] + EPS)) continue;
    const q = pts.find((x) => same(x, [r[0], p[1]])), s = pts.find((x) => same(x, [p[0], r[1]]));
    if (!q || !s || !joined(b.lines, p, q) || !joined(b.lines, q, r) || !joined(b.lines, r, s) || !joined(b.lines, s, p)) continue;
    const square = Math.abs((r[0] - p[0]) - (r[1] - p[1])) < EPS;
    if (b.ask === 'rect' || square) found++;
  }
  return found;
}
const areaOf = (f: readonly (readonly [number, number])[]) => Math.abs(f.reduce((s, [x, y], i) => { const [u, v] = f[(i + 1) % f.length]; return s + x * v - u * y; }, 0)) / 2;

describe('figcount generator', () => {
  it('runs without a page', () => { expect(typeof document).toBe('undefined'); });
  it('has five stages', () => { expect([STAGE_COUNT, figcount.stages]).toEqual([5, 5]); });

  it.each([[1, [2, 3]], [2, [5, 6]], [3, [8]], [4, [10]], [5, [12, 14]]] as const)(`stage %i: ${TASKS} pictures, the answers %j, each counted again from its lines`, (stage, answers) => {
    const seen = new Set<number>(), kinds = new Set<string>(), boxes = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${b.family} ${b.ask} ${JSON.stringify(b.lines)}`;
      seen.add(b.answer); kinds.add(`${b.family} ${b.ask}`); boxes.add(b.box.join('x'));
      expect([s.type, s.stage], why).toEqual(['figcount', stage]);
      expect(s.prompt, why).toBe({ tri: 'lq_fig_tri', sq: 'lq_fig_sq', rect: 'lq_fig_rect' }[b.ask]);
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why).toEqual([['lh1_fig', []], ['h_count', ['countFigures']], ['h3_show', ['pulseAnswer']]]);
      expect(b.answer, why).toBe(b.figures.length);
      expect(count(b), why).toBe(b.answer);
      // every line and every corner within the box, in whole numbers
      const [w, h] = b.box;
      for (const l of b.lines) expect(l.every((v, k) => Number.isInteger(v) && v >= 0 && v <= (k % 2 ? h : w)), why).toBe(true);
      // every figure listed: its corners are points of the picture, its sides are drawn, no figure twice
      const pts = nodes(b.lines), keys = new Set<string>();
      for (const f of b.figures) {
        expect(f.length, why).toBe(b.ask === 'tri' ? 3 : 4);
        expect(f.every((c) => pts.some((p) => same(p, [c[0], c[1]]))), why).toBe(true);
        expect(f.every((c, k) => joined(b.lines, [c[0], c[1]], [f[(k + 1) % f.length][0], f[(k + 1) % f.length][1]])), why).toBe(true);
        expect(areaOf(f), why).toBeGreaterThan(0);
        keys.add(f.map((c) => c.join(',')).sort().join(' '));
      }
      expect(keys.size, why).toBe(b.figures.length);
      // the small ones first: the first `small` are the smallest, the rest go by their area
      const areas = b.figures.map(areaOf);
      expect(b.small >= 1 && b.small <= b.answer, why).toBe(true);
      expect(Math.max(...areas.slice(0, b.small)) <= Math.min(...areas.slice(b.small), Infinity) + EPS, why).toBe(true);
      expect(areas.slice(b.small).every((a, k, list) => k === 0 || list[k - 1] <= a + EPS), why).toBe(true);
      // four answers, ascending, one right; the count of the small ones alone among them when it is another number
      expect(b.options.length, why).toBe(4);
      expect(new Set(b.options).size, why).toBe(4);
      expect([...b.options].sort((x, y) => x - y), why).toEqual(b.options);
      expect(b.options.every((v) => Number.isInteger(v) && v >= 1 && v <= TOP), why).toBe(true);
      expect(b.options.filter((v) => figcount.answer(s, null, v) === 'right'), why).toEqual([b.answer]);
      if (b.small !== b.answer) expect(b.options, why).toContain(b.small);
      expect(figcount.solution(s, null), why).toEqual([b.answer]);
    }
    expect([...seen].sort((x, y) => x - y)).toEqual([...answers]);
    expect(kinds.size, `the pictures of stage ${stage}: ${[...kinds].join(', ')}`).toBe(stage <= 2 ? 3 : 2);
    // turned: every picture that is not a square stands both ways
    expect(boxes.size, `the boxes of stage ${stage}: ${[...boxes].join(', ')}`).toBeGreaterThanOrEqual(2);
  });

  it('what the families come to', () => {
    const by = new Map<string, number>();
    for (let stage = 1; stage <= STAGE_COUNT; stage++) for (let i = 0; i < 200; i++) { const b = task(stage, i).body; by.set(`${stage} ${b.family} ${b.ask} of ${b.small}`, b.answer); }
    expect(Object.fromEntries([...by].sort())).toEqual({
      '1 diag tri of 2': 2, '1 fan tri of 2': 3, '1 strip rect of 2': 3,
      '2 fan tri of 3': 6, '2 grid sq of 4': 5, '2 strip rect of 3': 6,
      '3 diag tri of 4': 8, '3 grid sq of 6': 8,
      '4 fan tri of 4': 10, '4 strip rect of 4': 10,
      '5 fanbar tri of 3': 12, '5 grid sq of 9': 14,
    });
  });

  it('a strip holds no square: "how many rectangles" has one meaning', () => {
    for (const stage of [1, 2, 4]) for (let i = 0; i < 200; i++) {
      const b = task(stage, i).body;
      if (b.ask !== 'rect') continue;
      for (const f of b.figures) { const xs = f.map((c) => c[0]), ys = f.map((c) => c[1]); expect(Math.max(...xs) - Math.min(...xs)).not.toBe(Math.max(...ys) - Math.min(...ys)); }
    }
  });

  it('one seed is one task; a stage outside 1..5 is brought within', () => {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) for (let i = 0; i < 50; i++) expect(task(stage, i)).toEqual(task(stage, i));
    expect(figcount.generate(0, mulberry32(1)).stage).toBe(1);
    expect(figcount.generate(8, mulberry32(1)).stage).toBe(5);
  });
});
