// @vitest-environment node
/**
 * The sticks without a page (LEARN-33): the tasks of every stage, checked by a count of the squares and a reading of
 * the digits written here again; every layout the rule takes is taken and no other; the touches; the way to the goal
 * from any place she may have got to, with no mistake on it.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { EQUALITIES, FIRST_EQUALITY, STAGE_COUNT, eqOf, eqPuzzles, generateOn, ladderOf, sticks, type SticksBody, type SticksSpec } from './sticks';

const TASKS = 1000;
const task = (stage: number, i: number) => sticks.generate(stage, mulberry32(stage * 100_000 + i));

// ---- squares, counted from the names of the nests alone ----
/** The whole squares of a layout and its loose sticks, on a grid `cols` x `rows`. */
function count(cols: number, rows: number, on: Set<string>) {
  const used = new Set<string>();
  let squares = 0;
  for (let k = 1; k <= Math.min(cols, rows); k++) for (let y = 0; y + k <= rows; y++) for (let x = 0; x + k <= cols; x++) {
    const sides: string[] = [];
    for (let i = 0; i < k; i++) sides.push(`h${x + i}.${y}`, `h${x + i}.${y + k}`, `v${x}.${y + i}`, `v${x + k}.${y + i}`);
    if (sides.every((s) => on.has(s))) { squares++; sides.forEach((s) => used.add(s)); }
  }
  return { squares, loose: [...on].filter((s) => !used.has(s)).length };
}
// ---- digits, read from the names of the nests alone ----
const SHAPES: Record<string, number> = { abcdef: 0, bc: 1, abdeg: 2, abcdg: 3, bcfg: 4, acdfg: 5, acdefg: 6, abc: 7, abcdefg: 8, abcdfg: 9 };
function read(on: Set<string>) {
  const d = [0, 1, 2].map((i) => SHAPES[[...'abcdefg'].filter((s) => on.has(`${i}${s}`)).join('')]);
  if (d.some((x) => x === undefined)) return null;
  const plus = on.has('op');
  return { a: d[0], b: d[1], c: d[2], plus, holds: (plus ? d[0] + d[1] : d[0] - d[1]) === d[2] };
}
/** Whether a layout solves the task, by the card. */
function good(b: SticksBody, on: Set<string>) {
  if (b.family === 'eq') return read(on)?.holds === true;
  const c = count(b.cols, b.rows, on);
  return c.squares === b.want && c.loose === 0;
}
const pairs = <T>(list: T[], k: number): T[][] => (k === 0 ? [[]] : list.flatMap((x, i) => pairs(list.slice(i + 1), k - 1).map((r) => [x, ...r])));
/** Every layout `n` moves from the start, each with the touches that make it. */
function reachable(b: SticksBody): { on: Set<string>; taps: string[] }[] {
  const empty = b.slots.filter((s) => !b.start.includes(s));
  if (b.mode === 'take') return pairs(b.start, b.n).map((gone) => ({ on: new Set(b.start.filter((s) => !gone.includes(s))), taps: gone }));
  if (b.mode === 'add') return pairs(empty, b.n).map((put) => ({ on: new Set([...b.start, ...put]), taps: put }));
  return pairs(b.start, b.n).flatMap((lift) => pairs(empty, b.n).map((put) => ({ on: new Set([...b.start.filter((s) => !lift.includes(s)), ...put]), taps: lift.flatMap((s, i) => [s, put[i]]) })));
}
const play = (s: SticksSpec, taps: string[]) => { const st = sticks.start(s); return { st, out: taps.map((t) => sticks.answer(s, st, t)) }; };
const sorted = (x: Iterable<string>) => [...x].sort();

describe('sticks generator', () => {
  it('runs without a page', () => { expect(typeof document).toBe('undefined'); });
  it('has eight stages: squares on 1, 2, 3 and 5, equalities on 4, 6, 7 and 8', () => {
    expect([STAGE_COUNT, sticks.stages, FIRST_EQUALITY]).toEqual([8, 8, 4]);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((st) => `${task(st, 0).body.family} ${task(st, 0).body.mode}`)).toEqual(['sq take', 'sq take', 'sq add', 'eq move', 'sq move', 'eq move', 'eq move', 'eq move']);
    // the way is said beforehand on the stage of the first equalities alone
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((st) => task(st, 0).wayFirst === true)).toEqual([false, false, false, true, false, false, false, false]);
  });

  it.each([1, 2, 3, 5])(`stage %i: ${TASKS} tasks of squares - the start tidy, the goal taken, n moves away`, (stage) => {
    const fields = new Set<string>(), asks = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${JSON.stringify(b)}`;
      if (b.family !== 'sq') throw new Error(why);
      const mode = { 1: 'take', 2: 'take', 3: 'add', 5: 'move' }[stage];
      expect([s.type, s.stage, b.mode, s.prompt], why).toEqual(['sticks', stage, mode, `lq_sticks_${mode}`]);
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why).toEqual([['lh1_sticks_sq', []], ['lh2_sticks_sq', ['keepSquares']], ['h3_show', ['pulseNext']]]);
      fields.add(`${b.cols}x${b.rows}`); asks.add(`${b.cols}x${b.rows} ${b.n}: ${b.now} -> ${b.want}`);
      // the field: at most 3 x 2 cells or a strip of up to four, its nests all there, every stick in a nest
      expect((b.cols <= 3 && b.rows <= 2 && b.cols >= b.rows) || (b.rows === 1 && b.cols <= 4), why).toBe(true);
      // the first stage: strips - every square is one cell, none of several (she did not count the large one by herself)
      if (stage === 1) expect([b.rows, b.now], why).toEqual([1, b.cols]);
      expect(b.slots.length, why).toBe(b.cols * (b.rows + 1) + b.rows * (b.cols + 1));
      expect(new Set(b.slots).size, why).toBe(b.slots.length);
      expect(b.start.every((x) => b.slots.includes(x)) && b.goal.every((x) => b.slots.includes(x)), why).toBe(true);
      // the start: whole squares only, as many as `now` says; another number is asked for, one at least
      const at = count(b.cols, b.rows, new Set(b.start));
      expect([at.squares, at.loose], why).toEqual([b.now, 0]);
      expect(b.want >= 1 && b.want !== b.now, why).toBe(true);
      expect(b.n >= 1 && b.n <= 3, why).toBe(true);
      expect(good(b, new Set(b.start)), why).toBe(false);
      // the goal: taken, and exactly n moves from the start
      expect(good(b, new Set(b.goal)), why).toBe(true);
      const away = b.start.filter((x) => !b.goal.includes(x)).length, come = b.goal.filter((x) => !b.start.includes(x)).length;
      expect([away, come], why).toEqual(b.mode === 'take' ? [b.n, 0] : b.mode === 'add' ? [0, b.n] : [b.n, b.n]);
      if (b.mode === 'take') expect(b.want < b.now, why).toBe(true);
      if (b.mode === 'add') expect(b.want > b.now, why).toBe(true);
      // the way of the model from the start: no mistake, the last touch solves it, the layout is the goal
      const way = sticks.solution(s, sticks.start(s)), { st, out } = play(s, way);
      expect(out.at(-1), why).toBe('right');
      expect(out.slice(0, -1).every((o) => o === 'step' || o === 'ignored'), why).toBe(true);
      expect(sorted(st.on), why).toEqual(sorted(b.goal));
      expect(way.length, why).toBe(b.mode === 'move' ? 2 * b.n : b.n);
    }
    expect([...fields].sort(), `fields of stage ${stage}`).toEqual({ 1: ['2x1', '3x1', '4x1'], 2: ['2x2', '3x2'], 3: ['2x2', '3x2'], 5: ['3x2'] }[stage]);
    expect(asks.size, `different tasks of stage ${stage}: ${[...asks].sort().join('; ')}`).toBeGreaterThanOrEqual({ 1: 4, 2: 6, 3: 6, 5: 6 }[stage]!);
    // moving: two sticks or three, never one
    if (stage === 5) expect([...new Set([...asks].map((x) => x.split(' ')[1]))].sort()).toEqual(['2:', '3:']);
  });

  it.each([1, 2, 3, 5])('stage %i: every layout n moves away is taken when it has the squares asked for and no loose stick, and only then', (stage) => {
    for (let i = 0; i < 40; i++) {
      const s = task(stage, i), b = s.body;
      let right = 0;
      for (const { on, taps } of reachable(b)) {
        const { st, out } = play(s, taps), ok = good(b, on);
        if (ok) right++;
        expect(out.at(-1), `seed #${i}: ${taps.join(' ')}`).toBe(ok ? 'right' : 'wrong');
        // a mistake puts the sticks back as at the start, nothing lifted
        if (!ok) expect([sorted(st.on), st.held], `seed #${i}: ${taps.join(' ')}`).toEqual([sorted(b.start), null]);
      }
      expect(right, `seed #${i}`).toBeGreaterThanOrEqual(1);
    }
  });

  it('the equalities: 625 false ones a stick away from a true one, and how they are mended', () => {
    const all = eqPuzzles();
    expect(all.length).toBe(625);
    const kinds = { in: 0, sign: 0, between: 0, several: 0 };
    for (const p of all) { const k = new Set(p.goals.map((g) => g.kind)); kinds[k.size === 1 ? [...k][0] : 'several']++; }
    expect(kinds).toEqual({ in: 239, sign: 143, between: 174, several: 69 });
    // counted by the true equalities they become, not by the moves that lead there
    const becomes = (p: (typeof all)[number]) => new Set(p.goals.map((g) => { const e = read(new Set(g.on))!; return `${e.a}${e.plus ? '+' : '-'}${e.b}=${e.c}`; })).size;
    expect([1, 2, 3].map((n) => all.filter((p) => becomes(p) === n).length)).toEqual([483, 131, 11]);
    expect(all.every((p) => p.goals.length >= 1)).toBe(true);
    // the equalities of each stage: enough of them
    expect([eqOf('in').length, eqOf('sign').length, eqOf('between').length]).toEqual([122, 105, 152]);
    // the easy ones: of those mended inside a digit, one way only and the last digit alone changes
    const easy = eqOf('last');
    expect(easy.length, `${easy.length} easy equalities`).toBeGreaterThanOrEqual(20);
    expect(easy.every((p) => eqOf('in').includes(p))).toBe(true);
  });

  it.each([[4, 'in'], [6, 'in'], [7, 'sign'], [8, 'between']] as const)(`stage %i: ${TASKS} equalities mended "%s" - false at the start, true at the goal, one stick moved`, (stage, kind) => {
    const seen = new Set<string>();
    for (let i = 0; i < TASKS; i++) {
      const s = task(stage, i), b = s.body, why = `seed #${i}: ${JSON.stringify(b)}`;
      if (b.family !== 'eq') throw new Error(why);
      expect([s.type, s.stage, b.mode, b.n, s.prompt], why).toEqual(['sticks', stage, 'move', 1, 'lq_sticks_eq']);
      expect(s.hint.rungs.map((r) => [r.key, r.steps.map((x) => x.do)]), why).toEqual([['lh1_sticks_eq', []], ['lh2_sticks_eq', ['showSwap']], ['h3_show', ['pulseNext']]]);
      expect(s.wayFirst, why).toBe(stage === 4 ? true : undefined);
      expect(b.slots.length, why).toBe(22);
      const start = read(new Set(b.start)), goal = read(new Set(b.goal));
      // the start: three real digits, as `digits` and `op` say, and not true
      expect(start && [start.a, start.b, start.c, start.plus ? '+' : '-', start.holds], why).toEqual([...b.digits, b.op, false]);
      expect(goal?.holds, why).toBe(true);
      expect(b.digits.every((d) => Number.isInteger(d) && d >= 0 && d <= 9), why).toBe(true);
      seen.add(`${b.digits[0]}${b.op}${b.digits[1]}=${b.digits[2]}`);
      // one stick moved: one nest left, one nest taken
      const from = b.start.filter((x) => !b.goal.includes(x)), to = b.goal.filter((x) => !b.start.includes(x));
      expect([from.length, to.length], why).toEqual([1, 1]);
      // the easy ones: the stick stays in the last digit, the numbers on the left are right as they stand
      if (stage === 4) expect([from[0][0], to[0][0], goal!.a, goal!.b], why).toEqual(['2', '2', b.digits[0], b.digits[1]]);
      // every way to mend it is of the kind of the stage; every layout one stick away is taken exactly when it is a true equality
      let right = 0;
      // (the first 150 tasks in full - some hundred layouts each; every task has its own way checked below)
      for (const { on, taps } of i < 150 ? reachable(b) : []) {
        const ok = good(b, on), { st, out } = play(s, taps);
        expect(out, `${why}: ${taps.join(' ')}`).toEqual(['ignored', ok ? 'right' : 'wrong']);
        if (!ok) { expect([sorted(st.on), st.held], why).toEqual([sorted(b.start), null]); continue; }
        right++;
        const [f, t] = taps, how = f === 'op' || t === 'op' ? 'sign' : f[0] === t[0] ? 'in' : 'between';
        expect(how, `${why}: ${taps.join(' ')}`).toBe(kind);
        const e = read(on)!;
        if (kind === 'in') expect([e.a, e.b, e.c, ...b.digits].includes(0), why).toBe(false);
      }
      if (i < 150) expect(right, why).toBeGreaterThanOrEqual(1);
      // one way only on the stage of the easy ones
      if (i < 150 && stage === 4) expect(right, why).toBe(1);
      if (kind !== 'in') expect(b.digits[0] !== 0 && b.digits[1] !== 0, why).toBe(true);
      const way = sticks.solution(s, sticks.start(s));
      expect(way, why).toEqual([from[0], to[0]]);
      expect(play(s, way).out, why).toEqual(['ignored', 'right']);
    }
    expect(seen.size, `different equalities of stage ${stage}`).toBeGreaterThanOrEqual(stage === 4 ? 20 : 40);
  });

  it('taking: a stick taken is a step, taken back is no mistake, the last stick decides', () => {
    const s = Array.from({ length: 200 }, (_, i) => task(2, i)).find((t) => t.body.n === 2)!, b = s.body;
    const gone = b.start.filter((x) => !b.goal.includes(x)), wrong = b.start.filter((x) => !gone.includes(x));
    const st = sticks.start(s);
    expect(sticks.answer(s, st, gone[0])).toBe('step');
    expect(st.on.has(gone[0])).toBe(false);
    // touched again: back in its nest, no move made
    expect(sticks.answer(s, st, gone[0])).toBe('ignored');
    expect(sorted(st.on)).toEqual(sorted(b.start));
    expect(sticks.answer(s, st, 'no such nest')).toBe('ignored');
    expect(sticks.answer(s, st, gone[0])).toBe('step');
    // a second stick that leaves a loose one or another number of squares: a mistake, all back
    const bad = wrong.find((x) => !good(b, new Set(b.start.filter((y) => y !== gone[0] && y !== x))))!;
    expect(sticks.answer(s, st, bad)).toBe('wrong');
    expect([sorted(st.on), st.held]).toEqual([sorted(b.start), null]);
    expect(sticks.answer(s, st, gone[0])).toBe('step');
    expect(sticks.answer(s, st, gone[1])).toBe('right');
  });

  it('adding: a stick put is a step, a stick of the start stays, an added one comes off again', () => {
    const s = Array.from({ length: 200 }, (_, i) => task(3, i)).find((t) => t.body.n === 2)!, b = s.body;
    const put = b.goal.filter((x) => !b.start.includes(x)), st = sticks.start(s);
    expect(sticks.answer(s, st, b.start[0])).toBe('ignored');
    expect(st.on.has(b.start[0])).toBe(true);
    expect(sticks.answer(s, st, put[0])).toBe('step');
    expect(sticks.answer(s, st, put[0])).toBe('ignored');
    expect(sorted(st.on)).toEqual(sorted(b.start));
    expect(sticks.answer(s, st, put[0])).toBe('step');
    expect(sticks.answer(s, st, put[1])).toBe('right');
  });

  it('moving: a stick lifted waits for an empty nest; put back where it was it is no move', () => {
    const s = Array.from({ length: 300 }, (_, i) => task(5, i)).find((t) => t.body.n === 2)!, b = s.body;
    const st = sticks.start(s), [a, to1, c, to2] = sticks.solution(s, st);
    expect(sticks.answer(s, st, to1)).toBe('ignored');           // an empty nest, nothing lifted
    expect(sticks.answer(s, st, a)).toBe('ignored');             // lifted
    expect([st.held, st.on.has(a)]).toEqual([a, false]);
    expect(sticks.answer(s, st, c)).toBe('ignored');             // another stick: the lifted one must be put first
    expect(st.held).toBe(a);
    expect(sticks.answer(s, st, a)).toBe('ignored');             // back where it was
    expect([st.held, sorted(st.on)]).toEqual([null, sorted(b.start)]);
    expect(sticks.answer(s, st, a)).toBe('ignored');
    expect(sticks.answer(s, st, to1)).toBe('step');
    expect(sticks.answer(s, st, c)).toBe('ignored');
    expect(sticks.answer(s, st, to2)).toBe('right');
    expect(sorted(st.on)).toEqual(sorted(b.goal));
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('stage %i: from wherever she got to, the way of the model ends the task with no mistake', (stage) => {
    for (let i = 0; i < 150; i++) {
      const s = task(stage, i), b = s.body, st = sticks.start(s), rnd = mulberry32(900_000 + stage * 1000 + i);
      // some touches of her own, any nests; the task may not end by them
      for (let k = 0; k < 6; k++) {
        const slot = b.slots[Math.floor(rnd() * b.slots.length)], copy = { on: new Set(st.on), held: st.held };
        const out = sticks.answer(s, copy, slot);
        if (out === 'right' || out === 'wrong') continue;
        sticks.answer(s, st, slot);
      }
      const way = sticks.solution(s, st), outs = way.map((t) => sticks.answer(s, st, t));
      expect(outs.at(-1), `seed #${i}: ${way.join(' ')} -> ${outs.join(' ')}`).toBe('right');
      expect(outs.includes('wrong'), `seed #${i}: ${way.join(' ')} -> ${outs.join(' ')}`).toBe(false);
      expect(outs.indexOf('right'), `seed #${i}`).toBe(outs.length - 1);
      expect(good(b, st.on), `seed #${i}`).toBe(true);
    }
  });

  it('one seed is one task, no task takes the fifty draws; a stage outside 1..8 is brought within', () => {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) {
      let most = 0;
      for (let i = 0; i < 300; i++) {
        let calls = 0;
        const rnd = mulberry32(stage * 100_000 + i), s = sticks.generate(stage, () => { calls++; return rnd(); });
        most = Math.max(most, calls);
        if (i < 30) expect(task(stage, i)).toEqual(s);
      }
      // a draw asks the rng two to five times: fifty draws - a hundred and more
      expect(most, `stage ${stage}: the most calls of the rng for one task`).toBeLessThan(60);
    }
    expect(sticks.generate(0, mulberry32(1)).stage).toBe(1);
    expect(sticks.generate(12, mulberry32(1)).stage).toBe(8);
  });

  it('the equalities are one switch: without them the ladder is the four stages of the squares', () => {
    expect(EQUALITIES).toBe(true);
    const squares = ladderOf(false);
    expect([ladderOf(true).length, squares.length]).toEqual([8, 4]);
    const modes = new Set<string>();
    for (let stage = 1; stage <= 4; stage++) for (let i = 0; i < 200; i++) {
      const s = generateOn(squares, stage, mulberry32(stage * 1000 + i));
      expect([s.stage, s.body.family], `stage ${stage}, seed #${i}`).toEqual([stage, 'sq']);
      modes.add(`${stage} ${s.body.mode}`);
    }
    expect([...modes].sort()).toEqual(['1 take', '2 take', '3 add', '4 move']);
    // a stage past the shorter ladder is its last one
    expect(generateOn(squares, 7, mulberry32(1)).stage).toBe(4);
  });

  it('a stick lifted that the goal has elsewhere goes straight to its nest; one the goal keeps goes back first', () => {
    // an equality: the right stick lifted - the way is its nest alone; another stick lifted - back, then the way
    const s = task(6, 5), b = s.body, [from, to] = sticks.solution(s, sticks.start(s));
    const st = sticks.start(s);
    sticks.answer(s, st, from);
    expect(sticks.solution(s, st)).toEqual([to]);
    sticks.answer(s, st, from);
    const stay = b.start.find((x) => x !== from && b.goal.includes(x))!;
    sticks.answer(s, st, stay);
    expect(sticks.solution(s, st)).toEqual([stay, from, to]);
    // squares, two sticks to move: after the first is lifted the way goes on with its nest, and ends with no mistake
    const m = Array.from({ length: 300 }, (_, i) => task(5, i)).find((t) => t.body.n === 2)!, ms = sticks.start(m), way = sticks.solution(m, ms);
    sticks.answer(m, ms, way[0]);
    expect(sticks.solution(m, ms)).toEqual(way.slice(1));
    expect(way.slice(1).map((x) => sticks.answer(m, ms, x)).at(-1)).toBe('right');
  });
});
