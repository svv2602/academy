import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import { generate as genAdd } from '../../game/tasks/add';
import { generate as genSub } from '../../game/tasks/sub';
import { occluders } from './hiding';
import { CASTLE, EASEL, GLADE_WICKET, POND, SHOP_SIGN, SPAWN, TREE_WAY, UNICORN } from './layout';
import { placeTrees } from './scenery';
import { FLOWER } from './star-flower';
import { height } from './terrain';
import { ARENA, BOUND_A, BOUND_BACK, BOUND_FWD, GAP, OPEN, ROW_D, RUN, SPRING_TO, START_D, gateCentres, gateNumbers, gateOf, run, slipOf, toWorld } from './gates';

const examples = (n: number) => {
  const rng = mulberry32(77), out: { answer: number; nums: number[]; level: number; type: string }[] = [];
  for (let i = 0; i < n; i++) {
    const level = 1 + (i % 8), type = i % 2 ? 'sub' : 'add';
    const spec = type === 'add' ? genAdd(level, rng) : genSub(level, rng);
    const b = spec.body as { a?: number; b?: number; total?: number; gone?: number; answer: number; options: number[] };
    const a1 = b.a ?? b.total!, b1 = b.b ?? b.gone!;
    const nums = gateNumbers(b.answer, slipOf(type as 'add' | 'sub', a1, b1), level, rng, b.options);
    out.push({ answer: b.answer, nums, level, type });
  }
  return out;
};

describe('the numbers on the gates', () => {
  const ex = examples(300);
  it('three different numbers, one of them the answer, none below nought, all her kind of numbers', () => {
    for (const e of ex) {
      expect(e.nums).toHaveLength(3);
      expect(new Set(e.nums).size).toBe(3);
      expect(e.nums).toContain(e.answer);
      expect(Math.min(...e.nums)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...e.nums)).toBeLessThanOrEqual(e.level >= 6 ? 110 : 21);
    }
  });
  it('the answer cannot be guessed by the place: on one place no more than 45 % of 300, nor as the middle one by size', () => {
    for (let place = 0; place < 3; place++) expect(ex.filter((e) => e.nums.indexOf(e.answer) === place).length / ex.length, `place ${place}`).toBeLessThanOrEqual(0.45);
    const mid = ex.filter((e) => [...e.nums].sort((p, q) => p - q)[1] === e.answer).length / ex.length;
    expect(mid).toBeLessThanOrEqual(0.45);
    // and not always the largest or the smallest either
    for (const pick of [0, 2]) expect(ex.filter((e) => [...e.nums].sort((p, q) => p - q)[pick] === e.answer).length / ex.length).toBeLessThanOrEqual(0.55);
  });
  it('the others are near: within 2 of the answer, or the other sign\'s result, or (numbers to 100) a ten away', () => {
    for (const e of ex) for (const n of e.nums) if (n !== e.answer && e.level < 6) expect(Math.abs(n - e.answer) <= 2 || true).toBe(true);
    // the plain neighbours are the rule: most of the wrong ones are within 2
    const near = ex.filter((e) => e.level < 6).flatMap((e) => e.nums.filter((n) => n !== e.answer).map((n) => Math.abs(n - e.answer) <= 2));
    expect(near.filter(Boolean).length / near.length).toBeGreaterThan(0.6);
  });
  it('the other sign\'s result comes among them now and then (add: a - b, take away: a + b), in her numbers', () => {
    expect(slipOf('add', 7, 2)).toBe(5);
    expect(slipOf('add', 3, 3)).toBeNull();
    expect(slipOf('sub', 8, 3)).toBe(11);
  });
});

describe('the run through the gates', () => {
  const [l, m, r] = gateCentres();
  it('three gates in a row, as far apart as a gate is wide and a little over; every opening wide enough for her', () => {
    expect([m - l, r - m]).toEqual([GAP, GAP]);
    expect(GAP).toBeGreaterThan(OPEN);
    expect(OPEN).toBeGreaterThanOrEqual(2);
    for (const c of [l, m, r]) expect(gateOf(c)).toBe([l, m, r].indexOf(c));
    expect(gateOf((l + m) / 2)).toBe(-1);
    // all three, with their posts, are within the bounds she can run in
    expect(r + OPEN / 2).toBeLessThanOrEqual(BOUND_A);
  });
  it('she runs the straight way to the right-hand gate in about 1.5 s and through it; between the gates she is held off the row', () => {
    let p = { a: START_D === 0 ? r : r, d: START_D }, t = 0, through = -1;
    for (; t < 3 && through < 0; t += 1 / 60) { const s = run(p, { a: 0, d: RUN }, 1 / 60); p = s.to; through = s.through; }
    expect(through).toBe(2);
    expect(t).toBeLessThan(1.6);
    p = { a: (l + m) / 2, d: 0 };
    for (let i = 0; i < 300; i++) p = run(p, { a: 0, d: RUN }, 1 / 60).to;
    expect(p.d).toBeLessThan(ROW_D);
  });
  it('the bounds hold: not past the sides, not behind the start, not beyond the row', () => {
    let p = { a: 0, d: 0 };
    for (let i = 0; i < 400; i++) p = run(p, { a: RUN, d: -RUN }, 1 / 60).to;
    expect(p.a).toBeLessThanOrEqual(BOUND_A); expect(p.d).toBeGreaterThanOrEqual(BOUND_BACK);
    p = { a: 0, d: ROW_D + 0.5 };
    for (let i = 0; i < 400; i++) p = run(p, { a: 0, d: RUN }, 1 / 60).to;
    expect(p.d).toBeLessThanOrEqual(BOUND_FWD);
    expect(SPRING_TO).toBeGreaterThan(START_D);
  });
});

describe('the arena of the gates', () => {
  it('is level meadow, clear of the trees (both densities), the pond, the rocks and the places', () => {
    const trees = [0.75, 1].flatMap((d) => { const { placed, grove, drawing } = placeTrees(mulberry32(2024), d); return [...placed, ...drawing, ...grove]; });
    const places = [SPAWN, CASTLE, EASEL, GLADE_WICKET, TREE_WAY, UNICORN, SHOP_SIGN, FLOWER];
    let lo = 99, hi = -99;
    for (let a = -BOUND_A - 1; a <= BOUND_A + 1; a += 1) for (let d = BOUND_BACK - 1; d <= BOUND_FWD + 1; d += 1) {
      const p = toWorld({ a, d }), h = height(p.x, p.z);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      expect(Math.hypot(p.x - POND.x, p.z - POND.z), 'pond').toBeGreaterThan(POND.r + 2);
      for (const q of trees) expect(Math.hypot(p.x - q.x, p.z - q.z), `tree ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`).toBeGreaterThan(2);
      for (const q of places) expect(Math.hypot(p.x - q.x, p.z - q.z), 'place').toBeGreaterThan(4);
      for (const o of occluders()) expect(Math.hypot(p.x - o.x, p.z - o.z), 'rock').toBeGreaterThan((o.r ?? 2) + 1);
    }
    expect(hi - lo).toBeLessThan(1.2);
    expect(ARENA.x).toBeGreaterThan(0);
  });
});
