// @vitest-environment node
/**
 * Numbers to 100 (LEARN-44, ./tens.ts): the generators of the six numerical skills on levels 6-8, a thousand seeds a
 * level - 6 round tens, 7 to 100 without crossing a ten, 8 crossing it; the answer right and among the choices, round
 * tens answered among round tens, no things drawn (no tilts), the hint of each level. And the ladder: levels 6-8 shut
 * until the answer is typed in digits (LEARN-29), open - the six skills up to 8, the rest up to 5.
 * Mutations it must catch: a sum over 100, a ten crossed on 7 or not on 8, a 69 beside a 70, the ladder opened early.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import { LEVELS, TENS_OPEN, TENS_SKILLS, TOP_100, TOP_20, levelsWith, type SkillId } from '../skills';
import { BY_LEVEL, typeOf } from './index';
import { add } from './add';
import { sub } from './sub';
import { count } from './count';
import { order } from './order';
import { neighbors } from './neighbors';
import { signOf, signs } from './signs';
import { missing } from './missing';
import { HUNDRED, isTens, tensChoices } from './tens';

const TASKS = 1000;
const LEVELS_100 = [6, 7, 8] as const;
const seeds = <T>(level: number, gen: (level: number, rng: () => number) => T) => Array.from({ length: TASKS }, (_, i) => gen(level, mulberry32(level * 100_000 + i)));
const tensOf = (n: number) => Math.floor(n / 10);
const LADDER = (way: string, key: string, steps: object[], lit: object[] = [{ do: 'pulseAnswer' }]) =>
  ({ rungs: [{ key: way, steps: [] }, { key, steps }, { key: 'h3_show', steps: lit }] });

/** The choices of a task of numbers to 100: up to four, sorted, distinct, within 0..100, the answer among them; round tens on 6. */
function choicesOk(options: readonly number[], answer: number, level: number, what: string) {
  expect(options, what).toContain(answer);
  expect(options.length, what).toBeGreaterThanOrEqual(3);
  expect(options.length, what).toBeLessThanOrEqual(4);
  expect([...options].sort((a, b) => a - b), what).toEqual(options);
  expect(new Set(options).size, what).toBe(options.length);
  for (const v of options) expect(v >= 0 && v <= HUNDRED, `${what}: ${v}`).toBe(true);
  if (level === 6) for (const v of options) expect(v % 10, `${what}: ${v} is no round ten`).toBe(0);
}

describe('the ladder to 100 (LEARN-44)', () => {
  it('open (the answer is typed in digits, LEARN-29): the numerical skills up to TOP_100 now, the others up to TOP_20', () => {
    expect(TENS_OPEN).toBe(true);
    expect(LEVELS).toEqual(levelsWith(true));
    for (const [k, [, max]] of Object.entries(LEVELS) as [SkillId, readonly [number, number]][]) expect(max, k).toBe(TENS_SKILLS.includes(k) ? TOP_100 : TOP_20);
  });

  it('open: the six numerical skills up to TOP_100 (the composition from 3), every other skill up to TOP_20', () => {
    const open = levelsWith(true);
    expect([...TENS_SKILLS].sort()).toEqual(['add', 'compare', 'compose', 'count', 'series', 'sub']);
    for (const [k, range] of Object.entries(open) as [SkillId, readonly [number, number]][]) {
      expect(range, k).toEqual([levelsWith(false)[k][0], TENS_SKILLS.includes(k) ? TOP_100 : TOP_20]);
    }
    expect(open.compose).toEqual([3, 8]);
  });

  it('the type of a skill on levels 6-8: comparing - the signs; the series - round tens in order on 6, the neighbours on 7-8; the composition - the missing addend', () => {
    expect([5, 6, 7, 8].map(BY_LEVEL.compare)).toEqual(['signs', 'signs', 'signs', 'signs']);
    expect([4, 5, 6, 7, 8].map(BY_LEVEL.series)).toEqual(['neighbors', 'order', 'order', 'neighbors', 'neighbors']);
    expect([4, 5, 6, 7, 8].map(BY_LEVEL.compose)).toEqual(['house', 'missing', 'missing', 'missing', 'missing']);
    expect(typeOf('order', 7)).toBe('neighbors');                 // a chain's step "order" follows its skill
    expect([5, 6, 7, 8].map(isTens)).toEqual([false, true, true, true]);
  });

  it('the choices: round tens among round tens on 6; on 7-8 a one and a ten away', () => {
    for (let i = 0; i < 200; i++) {
      const rng = mulberry32(i);
      choicesOk(tensChoices(rng, 10 * (1 + (i % 10)), 6), 10 * (1 + (i % 10)), 6, `6 #${i}`);
      const n = 1 + (i % 99);
      const o = tensChoices(rng, n, 7);
      choicesOk(o, n, 7, `7 #${i}`);
      for (const v of o) expect([0, 1, 2, 10, 11].includes(Math.abs(v - n)), `7 #${i}: ${v} by ${n}`).toBe(true);
    }
  });
});

describe('addition to 100', () => {
  it.each(LEVELS_100)(`level %i: ${TASKS} tasks within 100, the sum right and among the choices, no things drawn`, (level) => {
    for (const [i, s] of seeds(level, add.generate).entries()) {
      const { a, b, answer, tilt, options } = s.body, what = `#${i}: ${a} + ${b}`;
      expect(answer, what).toBe(a + b);
      expect(a >= 10 && b >= 1 && answer <= HUNDRED, what).toBe(true);
      expect(tilt, what).toEqual([]);
      choicesOk(options, answer, level, what);
      expect(add.answer(s, null, answer)).toBe('right');
      if (level === 6) expect([a % 10, b % 10], what).toEqual([0, 0]);
      if (level === 7) {
        expect((a % 10) + (b % 10) <= 9, `${what} crosses a ten`).toBe(true);
        expect(b < 10 || b % 10 === 0, `${what}: ones or round tens are added`).toBe(true);
        expect(a % 10 > 0, `${what}: a two-digit number of its own ones`).toBe(true);
      }
      if (level === 8) {
        expect(b <= 9 && (a % 10) + b >= 10, `${what} does not cross a ten`).toBe(true);
        expect(answer % 10 === 0 ? b === 10 - (a % 10) : true, what).toBe(true);
      }
    }
  });

  it('the hint: tens counted together on 6 and 7; across a ten - first up to the round number', () => {
    for (const level of [6, 7]) expect(add.generate(level, mulberry32(1)).hint).toEqual(LADDER('h1_tens', 'h2_tens', [{ do: 'countTens', which: 'all' }]));
    expect(add.generate(8, mulberry32(1)).hint).toEqual(LADDER('h1_add_tens', 'h2_tens', [{ do: 'fillTens' }]));
  });

  it('both kinds of level 7 come: ones to a two-digit number (34 + 5) and round tens (34 + 20)', () => {
    const all = seeds(7, add.generate);
    expect(all.some((s) => s.body.b < 10)).toBe(true);
    expect(all.some((s) => s.body.b >= 10)).toBe(true);
  });
});

describe('take away to 100', () => {
  it.each(LEVELS_100)(`level %i: ${TASKS} tasks within 100, the rest right and among the choices, no things drawn`, (level) => {
    for (const [i, s] of seeds(level, sub.generate).entries()) {
      const { total, gone, answer, tilt, options } = s.body, what = `#${i}: ${total} - ${gone}`;
      expect(answer, what).toBe(total - gone);
      expect(total <= HUNDRED && gone >= 1 && answer >= 1, what).toBe(true);
      expect(tilt, what).toEqual([]);
      choicesOk(options, answer, level, what);
      if (level === 6) { expect([total % 10, gone % 10], what).toEqual([0, 0]); expect(answer >= 10, what).toBe(true); }
      if (level === 7) {
        expect(gone < 10 ? gone <= total % 10 : gone % 10 === 0 && tensOf(gone) < tensOf(total), `${what} crosses a ten`).toBe(true);
        expect(total > 10, what).toBe(true);
      }
      if (level === 8) expect(gone <= 9 && gone > total % 10 && total >= 20, `${what} breaks no ten`).toBe(true);
    }
  });

  it('the hint: what is left counted by tens on 6 and 7; across a ten - down to the round number first', () => {
    for (const level of [6, 7]) expect(sub.generate(level, mulberry32(1)).hint).toEqual(LADDER('h1_sub', 'h_left', [{ do: 'countTens', which: 'left' }]));
    expect(sub.generate(8, mulberry32(1)).hint).toEqual(LADDER('h1_sub_tens', 'h2_tens', [{ do: 'takeTens' }]));
  });
});

describe('counting to 100: strips of ten and dots of one', () => {
  it.each(LEVELS_100)(`level %i: ${TASKS} tasks - the strips and dots make the number, right and among the choices`, (level) => {
    for (const [i, s] of seeds(level, count.generate).entries()) {
      const { n, tens = -1, answer, tilt, options } = s.body, dots = n - 10 * tens, what = `#${i}: ${tens} strips, ${dots} dots`;
      expect(answer, what).toBe(n);
      expect(n <= HUNDRED && tens >= 1, what).toBe(true);
      expect(tilt, what).toEqual([]);
      choicesOk(options, answer, level, what);
      expect(dots, what).toBeGreaterThanOrEqual(level === 6 ? 0 : level === 7 ? 1 : 10);
      expect(dots, what).toBeLessThanOrEqual(level === 6 ? 0 : level === 7 ? 9 : 19);
      expect(s.hint).toEqual(LADDER('h1_tens', 'h2_tens', [{ do: 'countTens', which: 'all' }]));
    }
  });

  it('below level 6 a count has no strips', () => {
    for (let level = 1; level <= 5; level++) expect(count.generate(level, mulberry32(level)).body.tens).toBeUndefined();
  });
});

describe('the series to 100', () => {
  it(`level 6: ${TASKS} tasks of five round tens of 10..100 to tap from the smallest`, () => {
    for (const [i, s] of seeds(6, order.generate).entries()) {
      const { shown, sorted } = s.body, what = `#${i}: ${shown.join(' ')}`;
      expect(sorted.length, what).toBe(5);
      expect([...shown].sort((a, b) => a - b), what).toEqual(sorted);
      for (const v of sorted) expect(v % 10 === 0 && v >= 10 && v <= HUNDRED, what).toBe(true);
      expect(new Set(sorted).size, what).toBe(5);
      expect(s.hint).toEqual(LADDER('h_order', 'h2_tens', [{ do: 'track' }], [{ do: 'pulseNext' }]));
    }
  });

  it.each([7, 8])(`level %i: ${TASKS} neighbours of a two-digit number - in its own ten on 7, across a ten on 8`, (level) => {
    for (const [i, s] of seeds(level, neighbors.generate).entries()) {
      const { cells, n, before, gap, answer, options } = s.body, what = `#${i}: ${before ? 'before' : 'after'} ${n}`;
      expect(answer, what).toBe(before ? n - 1 : n + 1);
      expect(n > 20 && answer <= HUNDRED, what).toBe(true);
      expect(cells[gap], what).toBe(answer);
      expect(cells, what).toContain(n);
      cells.forEach((c, k) => { if (k) expect(c, what).toBe(cells[k - 1] + 1); });
      expect(cells[0] >= 1 && cells[cells.length - 1] <= HUNDRED, what).toBe(true);
      choicesOk(options, answer, level, what);
      expect(tensOf(answer) === tensOf(n), `${what}: across a ten is level 8's`).toBe(level === 7);
    }
  });
});

describe('the signs to 100', () => {
  it.each(LEVELS_100)(`level %i: ${TASKS} tasks - round tens on 6, other tens on 7, the same tens or the digits swapped on 8; "=" comes`, (level) => {
    const all = seeds(level, signs.generate);
    for (const [i, s] of all.entries()) {
      const { a, b, answer } = s.body, what = `#${i}: ${a} ? ${b}`;
      expect(answer, what).toBe(signOf(a, b));
      expect(a >= 10 && b >= 10 && a <= HUNDRED && b <= HUNDRED, what).toBe(true);
      if (a === b) continue;
      if (level === 6) expect([a % 10, b % 10], what).toEqual([0, 0]);
      if (level === 7) expect(tensOf(a) !== tensOf(b), what).toBe(true);
      if (level === 8) expect(tensOf(a) === tensOf(b) || (a % 10 === tensOf(b) && b % 10 === tensOf(a)), what).toBe(true);
      expect(s.hint).toEqual(LADDER('h1_signs', 'h2_signs_tens', [{ do: 'compareTens' }]));
    }
    expect(all.some((s) => s.body.answer === '=')).toBe(true);
    expect(all.some((s) => s.body.answer === '>') && all.some((s) => s.body.answer === '<')).toBe(true);
    if (level === 8) expect(all.some((s) => s.body.a !== s.body.b && tensOf(s.body.a) !== tensOf(s.body.b))).toBe(true);   // the digits swapped come
  });
});

describe('the composition to 100: the missing addend', () => {
  it.each(LEVELS_100)(`level %i: ${TASKS} tasks - round tens on 6, no ten crossed on 7, across a ten on 8`, (level) => {
    for (const [i, s] of seeds(level, missing.generate).entries()) {
      const { a, sum, answer, tilt, options } = s.body, what = `#${i}: ${a} + ? = ${sum}`;
      expect(answer, what).toBe(sum - a);
      expect(answer >= 1 && sum <= HUNDRED, what).toBe(true);
      expect(tilt, what).toEqual([]);
      choicesOk(options, answer, level, what);
      if (level === 6) expect([a % 10, sum % 10], what).toEqual([0, 0]);
      if (level === 7) expect(answer < 10 ? tensOf(sum) === tensOf(a) : answer % 10 === 0, what).toBe(true);
      if (level === 8) expect(answer <= 9 && tensOf(sum) > tensOf(a), what).toBe(true);
      expect(s.hint).toEqual(LADDER(level === 8 ? 'h1_add_tens' : 'h1_missing', 'h2_missing', [{ do: 'countUpTens' }]));
    }
  });
});

describe('a task played in the world stays on the ladder to 20 (LEARN-44)', () => {
  const sources = import.meta.glob(['../../worlds/*/*.ts', '!../../worlds/**/*.test.ts', '../dialogue.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

  it('worldLevel is the level brought within TOP_20', async () => {
    const { worldLevel } = await import('../skills');
    const { defaultSave } = await import('../../core/save');
    const s = defaultSave();
    s.skills.add.level = 3;
    expect(worldLevel(s, 'add')).toBe(3);
    s.skills.add.level = 7; s.fixed.count = 8;
    expect([worldLevel(s, 'add'), worldLevel(s, 'count')]).toEqual([TOP_20, TOP_20]);
  });

  it('no world reads the level of a numerical skill but by worldLevel; a conversation plays a world\'s task within TOP_20', () => {
    const reads = Object.entries(sources).filter(([p]) => p.includes('/worlds/')).flatMap(([p, src]) =>
      [...src.matchAll(/levelFor\([^,]+,\s*'(\w+)'\)/g)].filter((m) => TENS_SKILLS.includes(m[1] as SkillId)).map((m) => `${p}: ${m[0]}`));
    expect(reads).toEqual([]);
    expect(Object.keys(sources).filter((p) => p.includes('/worlds/')).length).toBeGreaterThan(20);
    expect(sources['../dialogue.ts']).toMatch(/const top = Math\.min\(level, TOP_20\);\n\s*const inWorld = !!wt\?\.run && \(level <= TOP_20 \|\| !isPanel\(step\)\) && \(wt\.inWorld\?\.\(top\) \?\? true\);/);
  });
});
