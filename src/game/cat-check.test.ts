// @vitest-environment happy-dom
/**
 * «Перевір мене!» (src/game/cat-check.ts): which examples come with the cat's answer and what it is - one of five of
 * addition and take away, right about once in three, a mistake that a child could make; never an example asked for
 * above her level nor one that comes back; nothing drawn for an example that is not checked.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { defaultSave, type Save } from '../core/save';
import { EVERY, RIGHT_SHARE, START, catCheckOf, checkAuto, choices, slips, withCatCheck } from './cat-check';
import { createPlanner } from './planner';
import { generate, type TaskSpec } from './tasks/index';
import { MAX } from './tasks/add';
import { TENS_FROM } from './tasks/tens';
import type { AddSpec } from './tasks/add';
import type { SubSpec } from './tasks/sub';

type Checked = AddSpec | SubSpec;
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8], KINDS = ['add', 'sub'] as const;
const each = (fn: (s: Checked, seed: number) => void) => {
  for (const type of KINDS) for (const level of LEVELS) for (let seed = 0; seed < 60; seed++) fn(generate(type, level, mulberry32(seed * 31 + level)) as Checked, seed);
};
const clean = { solved: true, wrong: 0 };

afterEach(() => { checkAuto.held = false; checkAuto.next = null; });

describe('the answer the cat comes to', () => {
  it('a mistake of his is never the right answer, never 0 and never over the numbers of the level', () => {
    each((s) => { for (const v of slips(s)) { expect(v).not.toBe(s.body.answer); expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(MAX(s.level)); } });
  });

  it('asked to be wrong he is wrong, asked to be right he is right - on every level, whatever the example', () => {
    each((s, seed) => {
      const wrong = catCheckOf(s, mulberry32(seed), 'wrong'), right = catCheckOf(s, mulberry32(seed), 'right');
      expect(wrong.claim, `${s.type} ${s.level}`).not.toBe(s.body.answer); expect(wrong.right).toBe(false);
      expect(right.claim).toBe(s.body.answer); expect(right.right).toBe(true);
    });
  });

  it('round tens are missed by tens: 69 beside 70 would give itself away', () => {
    for (let seed = 0; seed < 60; seed++) for (const type of KINDS) {
      const s = generate(type, TENS_FROM, mulberry32(seed)) as Checked;
      for (const v of slips(s)) expect(v % 10).toBe(0);
    }
  });

  it('the numbers to choose from: the right one among them, his own not, as many as the example had, none twice', () => {
    each((s, seed) => {
      const { claim, options } = catCheckOf(s, mulberry32(seed), 'wrong');
      expect(options).toContain(s.body.answer); expect(options).not.toContain(claim);
      expect(options).toHaveLength(s.body.options.length); expect(new Set(options).size).toBe(options.length);
      for (const v of options) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(Math.max(10, MAX(s.level))); }
      expect([...options].sort((a, b) => a - b)).toEqual(options);
      expect(choices(s, claim)).toEqual(options);
    });
  });

  it('he is right about once in three', () => {
    const rng = mulberry32(5), s = generate('add', 5, rng) as Checked, n = 3000;
    const right = Array.from({ length: n }, () => catCheckOf(s, rng)).filter((c) => c.right).length;
    expect(right / n).toBeGreaterThan(RIGHT_SHARE - 0.04); expect(right / n).toBeLessThan(RIGHT_SHARE + 0.04);
  });
});

describe('which examples are his', () => {
  const planned = (save: Save, n: number, type: 'add' | 'sub' | 'compare' = 'add', asked = false) => {
    const p = createPlanner(save), rng = mulberry32(3), out: TaskSpec[] = [];
    for (let i = 0; i < n; i++) { const s = p.next(type, 4, rng, asked); p.done(s, clean, asked); out.push(s); }
    return out.map((s) => s.check !== undefined);
  };

  it('the first one early, then every fifth', () => {
    const got = planned(defaultSave(), 17), at = got.flatMap((x, i) => (x ? [i + 1] : []));
    expect(at).toEqual([EVERY - START, 2 * EVERY - START, 3 * EVERY - START, 4 * EVERY - START]);
  });

  it('the count goes on from the save', () => {
    const save = defaultSave();
    save.catCheck = 0;
    expect(planned(save, 3)).toEqual([false, false, false]);
    expect(save.catCheck).toBe(3);
    expect(planned(save, 2)).toEqual([false, true]);
  });

  it('only addition and take away', () => {
    expect(planned(defaultSave(), 12, 'sub')).toContain(true);
    const save = defaultSave();
    expect(planned(save, 12, 'compare')).not.toContain(true);
    expect(save).not.toHaveProperty('catCheck');
  });

  it('never one she asked for above her level, and it is not counted', () => {
    const save = defaultSave();
    expect(planned(save, 12, 'add', true)).not.toContain(true);
    expect(save).not.toHaveProperty('catCheck');
  });

  it('never an example that comes back after a mistake', () => {
    const save = defaultSave(), p = createPlanner(save), rng = mulberry32(8);
    save.hard.n = 10; save.hard.list = [{ k: 'add:3+4', l: 3, e: 2, c: 0, at: 1 }];
    checkAuto.next = 'wrong';
    const back = p.next('add', 4, rng);
    expect(back.type === 'add' && [back.body.a, back.body.b]).toEqual([3, 4]);
    expect(back.check).toBeUndefined();
    expect(p.next('add', 4, rng).check, 'the next one, new').toBeDefined();
  });

  it('an example that is not his is given as it is and nothing is drawn for it; held - none is', () => {
    const s = generate('add', 4, mulberry32(1)), save: Pick<Save, 'catCheck'> = { catCheck: 0 };
    let drawn = 0;
    const rng = () => { drawn++; return 0.5; };
    expect(withCatCheck(save, s, rng)).toBe(s);
    checkAuto.held = true; save.catCheck = EVERY;
    expect(withCatCheck(save, s, rng)).toBe(s);
    expect(drawn).toBe(0);
  });

  it('it is written without a question: the cat asks his own', () => {
    checkAuto.next = 'wrong';
    const add = withCatCheck({}, generate('add', 4, mulberry32(1)), mulberry32(2)) as AddSpec;
    expect(add.cond).toEqual({ key: 'cond_check_add', vars: { a: add.body.a, b: add.body.b } });
    checkAuto.next = 'right';
    const sub = withCatCheck({}, generate('sub', 4, mulberry32(1)), mulberry32(2)) as SubSpec;
    expect(sub.cond).toEqual({ key: 'cond_check_sub', vars: { a: sub.body.total, b: sub.body.gone } });
  });
});
