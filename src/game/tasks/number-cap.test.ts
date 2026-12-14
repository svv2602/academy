import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../../core/save';
import { mulberry32 } from '../../core/util';
import { createPlanner } from '../planner';
import { problemOfDay } from '../riddle-day';
import { ownTale } from '../own-tale';
import { RESIDENT_TALES } from '../../s3/resident-tales';
import { TALES } from '../../s3/riddle-tales';
import { capOfLevel, capsOf, crosses, fitsCaps, type NumberCaps } from './number-cap';
import { generate as riddleGenerate, taleFits, talesFor, type RiddleSpec } from './riddle';
import { JOBS, jobFits, jobOf } from './jobs';

/** A save whose «Задачі» climbed to `problems` while her addition and subtraction stand at `add` and `sub`. */
function save(problems: number, add: number, sub = add): Save {
  const s = defaultSave();
  for (const [k, level] of [['problems', problems], ['add', add], ['sub', sub]] as const) s.skills[k] = { ...(s.skills[k] ?? { level: 1, streak: 0, tasks: 0, first: 0, errors: 0 }), level };
  return s;
}

/** The numbers she counts in a task of the card: each of the story, each sum on the way (the example), the answer. */
function counted(spec: RiddleSpec): { numbers: number[]; sums: number[]; answer: number; crossing: boolean } {
  const answer = spec.body.options[spec.body.answer];
  const terms = [...spec.body.example.matchAll(/(^|[+−])\s*(\d+)/g)].map((m) => (m[1] === '−' ? -1 : 1) * Number(m[2]));
  const sums: number[] = [];
  let crossing = false;
  for (const v of terms) { const was = sums.at(-1) ?? 0, now = was + v; if (sums.length && crosses(was, now)) crossing = true; sums.push(now); }
  return { numbers: spec.body.parts.map((p) => p.n), sums, answer, crossing };
}
const within = (spec: RiddleSpec, max: number) => { const c = counted(spec); return [...c.numbers, ...c.sums, c.answer].every((v) => v <= max); };

describe('the ladder of a sum and a difference (number-cap.ts)', () => {
  it('passing a ten is going over a multiple of ten, not reaching it', () => {
    expect([crosses(7, 10), crosses(10, 4), crosses(13, 10), crosses(12, 15), crosses(3, 5)]).toEqual([false, false, false, false, false]);
    expect([crosses(7, 13), crosses(13, 6), crosses(9, 11), crosses(19, 21)]).toEqual([true, true, true, true]);
  });

  it('the caps of the levels are those of add and sub: 5, 8, 10, 20 without crossing, 20', () => {
    expect([1, 2, 3, 4, 5, 8].map(capOfLevel)).toEqual([
      { max: 5, cross: false }, { max: 8, cross: false }, { max: 10, cross: false }, { max: 20, cross: false }, { max: 20, cross: true }, { max: 20, cross: true },
    ]);
  });

  it('a sum keeps to the cap of add, a difference to that of sub, both to the stricter; the number too many as well', () => {
    const caps: NumberCaps = { add: capOfLevel(2), sub: capOfLevel(5) };
    expect(fitsCaps([{ n: 5, sign: 1 }, { n: 3, sign: 1 }], caps)).toBe(true);
    expect(fitsCaps([{ n: 5, sign: 1 }, { n: 4, sign: 1 }], caps)).toBe(false);          // 9 over 8
    expect(fitsCaps([{ n: 15, sign: 1 }, { n: 7, sign: -1 }], caps)).toBe(true);         // a difference: sub's 20 with crossing
    expect(fitsCaps([{ n: 5, sign: 1 }, { n: 2, sign: 1 }, { n: 4, sign: -1 }], caps)).toBe(true);
    expect(fitsCaps([{ n: 5, sign: 1 }, { n: 2, sign: 1 }, { n: 9, sign: 1, extra: true }], caps)).toBe(false);
    expect(fitsCaps([{ n: 8, sign: 1 }, { n: 5, sign: 1 }], { add: capOfLevel(4), sub: capOfLevel(4) })).toBe(false);   // 8 + 5 passes a ten
    expect(fitsCaps([{ n: 13, sign: 1 }, { n: 4, sign: 1 }], { add: capOfLevel(4), sub: capOfLevel(4) })).toBe(true);
    expect(fitsCaps([{ n: 8, sign: 1 }, { n: 5, sign: 1 }], { add: capOfLevel(5), sub: capOfLevel(5) })).toBe(true);
  });

  it('her caps are read from the save, as a parent fixed them too', () => {
    const s = save(5, 2, 4);
    expect(capsOf(s)).toEqual({ add: capOfLevel(2), sub: capOfLevel(4) });
    s.fixed.add = 5;
    expect(capsOf(s).add).toEqual(capOfLevel(5));
  });
});

describe('a word problem no harder than her addition (the customer\'s «Не выше сложения», 2026-12-15)', () => {
  it('«Задачі» 5, addition and subtraction 2: every task of the card counts to 8 at most - the residents\' repeats, the board', () => {
    const s = save(5, 2), plan = createPlanner(s), rng = mulberry32(11);
    const before = JSON.stringify(s.skills.problems);
    for (let i = 0; i < 200; i++) {
      const spec = plan.next('riddle', 5, rng) as RiddleSpec;
      expect(within(spec, 8), `${spec.body.id}: ${spec.body.example} = ${counted(spec).answer}`).toBe(true);
      expect(counted(spec).crossing).toBe(false);
    }
    expect(JSON.stringify(s.skills.problems)).toBe(before);                 // the counters of the skill not touched
  });

  it('the same for the problem of the day, a resident\'s own story and an order of the building', () => {
    const s = save(5, 2);
    for (let d = 1; d <= 28; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      expect(within(problemOfDay(s, day), 8), day).toBe(true);
    }
    const rng = mulberry32(5);
    for (const who of new Set(RESIDENT_TALES.map((t) => t.who))) for (let i = 0; i < 10; i++) expect(within(ownTale(who, 5, rng, capsOf(s)), 8), who).toBe(true);
    for (let i = 0; i < 100; i++) expect(within(jobOf(5, rng, capsOf(s)), 8)).toBe(true);
  });

  it('her addition at the top: the stories of her level as before, crossing a ten among them', () => {
    const s = save(5, 5), caps = capsOf(s);
    expect(talesFor(5, caps)).toEqual(talesFor(5));
    expect(talesFor(2, caps)).toEqual(talesFor(2));
    const rng = mulberry32(3);
    expect(Array.from({ length: 200 }, () => counted(riddleGenerate(2, rng, caps)).crossing).some(Boolean)).toBe(true);
  });

  it('addition 4: up to 20 but never passing a ten', () => {
    const caps = capsOf(save(5, 4)), rng = mulberry32(9);
    for (let i = 0; i < 300; i++) expect(counted(riddleGenerate(2, rng, caps)).crossing).toBe(false);
  });

  it('on every ladder of addition some story and some order of level 1 can be told: the cap never leaves the lowest level empty', () => {
    for (let a = 1; a <= 5; a++) {
      const caps = { add: capOfLevel(a), sub: capOfLevel(a) };
      expect(TALES.some((t) => t.level === 1 && taleFits(t, caps)), `add ${a}`).toBe(true);
      expect(JOBS.some((j) => j.level === 1 && jobFits(j, caps)), `add ${a}`).toBe(true);
    }
  });
});
