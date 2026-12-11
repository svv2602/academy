/**
 * The time of an answer in the level rule (LEARN-15, the amendment of 2026-12-01): what is long (src/game/answers.ts
 * `slowAfter`, `paceOf`) and what a long answer does to the level (src/game/skills.ts `recordTask`, `recordDare`).
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { READ_MS } from './tasks/condition';
import { MS_MAX, SLOW_BOUND, SLOW_CAP, SLOW_SAMPLES, SLOW_TIMES, UNTIMED, noteAnswer, paceOf, skillReport, slowAfter } from './answers';
import { HOLD_FIRST, HOLD_MAX, SLOW_RUN, recordDare, recordTask, statOf, type SkillId } from './skills';
import { SKILL } from './taskviews/panel';
import { LOGIC_TYPES } from './tasks/types';

const QUICK = { type: 'add', ms: 5000 }, LONG = { type: 'add', ms: 31_000 };
/** A save with `skill` at `level`; `settled` - its fast climb is over (the rule of the card from the first task on). */
function at(skill: SkillId, level: number, settled = true) {
  const s = defaultSave();
  (s.skills[skill] ??= statOf(s, skill)).level = level;
  if (settled) s.skills[skill].settled = true;
  return s;
}
const answers = (s: Pick<Save, 'answers'>, ms: number[], type = 'add', skill = 'add') => { for (const t of ms) noteAnswer(s, skill, { type, ok: true, ms: t }, '2026-12-01'); return s; };

describe('what is long (answers.ts)', () => {
  it('every type of the panel has a bound or is named as not judged, never both; the numbers are the ones written down', () => {
    // the types of the panel and of the pack of the logic tasks (LEARN-33: no type of SKILL, given by their names)
    const types = [...Object.keys(SKILL), ...LOGIC_TYPES];
    for (const type of types) expect(Object.hasOwn(SLOW_BOUND, type) !== UNTIMED.includes(type), type).toBe(true);
    for (const type of [...Object.keys(SLOW_BOUND), ...UNTIMED]) expect(types, type).toContain(type);
    expect(UNTIMED).toEqual(['pairs', 'simon', 'sort', 'puzzle', 'diff', 'figcount', 'latin', 'sticks']);
    expect(SLOW_BOUND).toEqual({
      count: 30_000, add: 30_000, sub: 30_000, compare: 30_000, pattern: 30_000, odd: 30_000, missing: 30_000, neighbors: 30_000, signs: 30_000,
      en_tap: 30_000, en_count: 30_000,
      order: 45_000, house: 45_000, note: 45_000, sum3: 45_000, gap: 45_000, chain: 45_000, exprs: 45_000, story: 45_000,
      en_letter: 30_000, en_give: 45_000, tell: 45_000, en_word: 45_000, en_talk: 45_000, recipe: 45_000, riddle: 45_000, measure: 45_000, time: 45_000,
      seq: 45_000, rowfix: 45_000, matrix: 45_000,
    });
    expect([SLOW_SAMPLES, SLOW_TIMES, SLOW_CAP]).toEqual([5, 3, 90_000]);
    expect(SLOW_CAP).toBeLessThan(MS_MAX);
    for (const bound of Object.values(SLOW_BOUND)) expect(bound).toBeLessThan(SLOW_CAP);
  });

  it('the bound of the type until she has five clean answers of it in time; then three of her usual times when that is more, 90 s at most', () => {
    expect(slowAfter({}, 'add', 'add')).toBe(30_000);
    expect(slowAfter(answers({}, [20_000, 20_000, 20_000, 20_000]), 'add', 'add')).toBe(30_000);          // four: not yet
    expect(slowAfter(answers({}, [4000, 5000, 6000, 7000, 8000]), 'add', 'add')).toBe(30_000);            // 18 s is less than the bound
    expect(slowAfter(answers({}, [18_000, 20_000, 22_000, 25_000, 12_000]), 'add', 'add')).toBe(60_000);  // the median, 20 s
    expect(slowAfter(answers({}, [10_000, 14_000, 16_000, 30_000, 12_000, 29_000]), 'add', 'add')).toBe(45_000);   // an even count: (14 + 16) / 2
    expect(slowAfter(answers({}, [29_000, 29_000, 29_000, 29_000, 29_000]), 'add', 'add')).toBe(87_000);
    expect(slowAfter(answers({}, [40_000, 40_000, 40_000, 40_000, 40_000], 'story', 'sub'), 'sub', 'story')).toBe(90_000);   // 120 s cut to the cap
    expect(slowAfter({}, 'sub', 'story')).toBe(45_000);
  });

  it('the condition read adds READ_MS a word to the bound of the type (2026-12-11), never past SLOW_CAP', () => {
    expect(slowAfter({}, 'add', 'add', false, 4)).toBe(30_000 + 4 * READ_MS);
    expect(slowAfter({}, 'sub', 'story', false, 40)).toBe(SLOW_CAP);
    // her usual time already holds her reading: three of it stays when that is more
    expect(slowAfter(answers({}, [29_000, 29_000, 29_000, 29_000, 29_000]), 'add', 'add', false, 4)).toBe(87_000);
    expect(paceOf({}, 'add', { type: 'add', ms: 33_000, words: 4 })).toBe('quick');
    expect(paceOf({}, 'add', { type: 'add', ms: 33_000 })).toBe('slow');
  });

  it('her usual time is read off the clean answers of this very type given in time, nothing else', () => {
    const s = answers({}, [20_000, 20_000, 20_000, 20_000]);
    noteAnswer(s, 'add', { type: 'add', ok: false, ms: 20_000 });                  // with a mistake or a helper
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 20_000, pace: 'slow' });     // long
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 20_000, pace: 'away' });     // out of the measure
    noteAnswer(s, 'add', { type: 'add', ok: true });                               // no time
    noteAnswer(s, 'add', { type: 'sum3', ok: true, ms: 20_000 });                  // another type of the skill
    answers(s, [20_000], 'add', 'sub');                                            // another skill
    expect(slowAfter(s, 'add', 'add')).toBe(30_000);
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 20_000, pace: 'quick' });
    expect(slowAfter(s, 'add', 'add')).toBe(60_000);
  });

  it('a type long by its nature, a type not known and a task in the world are not judged', () => {
    for (const type of UNTIMED) { expect(slowAfter({}, 'memory', type), type).toBeNull(); expect(paceOf({}, 'memory', { type, ms: 100_000 }), type).toBeNull(); }
    for (const type of ['steps', 'gears', 'toString', 'constructor', '']) { expect(slowAfter({}, 'add', type), type).toBeNull(); expect(paceOf({}, 'add', { type, ms: 100_000 }), type).toBeNull(); }
    expect(paceOf({}, 'add', { type: 'add' })).toBeNull();
    expect(paceOf({}, 'add', { type: 'add', ms: NaN })).toBeNull();
    expect(paceOf({}, 'add', { type: 'add', ms: -1 })).toBeNull();
    expect(paceOf({}, 'add', { ms: 5000 })).toBeNull();
    expect(paceOf({}, 'add')).toBeNull();
  });

  it('in time up to the bound itself, long past it; out of the measure when the page was hidden or the time ran to its ceiling', () => {
    expect(paceOf({}, 'add', { type: 'add', ms: 0 })).toBe('quick');
    expect(paceOf({}, 'add', { type: 'add', ms: 30_000 })).toBe('quick');
    expect(paceOf({}, 'add', { type: 'add', ms: 30_001 })).toBe('slow');
    expect(paceOf({}, 'add', { type: 'add', ms: MS_MAX - 1 })).toBe('slow');
    expect(paceOf({}, 'add', { type: 'add', ms: MS_MAX })).toBe('away');
    expect(paceOf({}, 'add', { type: 'add', ms: 10 * MS_MAX })).toBe('away');
    expect(paceOf({}, 'add', { type: 'add', ms: 3000, away: true })).toBe('away');
    expect(paceOf({}, 'add', { type: 'add', ms: 31_000, away: true })).toBe('away');
    expect(paceOf({}, 'add', { type: 'add', ms: 31_000, away: false })).toBe('slow');
    // her own usual time widens the bound
    expect(paceOf(answers({}, [20_000, 20_000, 20_000, 20_000, 20_000]), 'add', { type: 'add', ms: 59_000 })).toBe('quick');
  });

  it('the answer is written with its mark, and the report counts the marks of the last answers', () => {
    const s: Pick<Save, 'answers' | 'skillDays'> = {};
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 5000, pace: 'quick' }, '2026-12-01');
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 40_000, pace: 'slow' }, '2026-12-01');
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 50_000, pace: 'slow' }, '2026-12-01');
    noteAnswer(s, 'add', { type: 'add', ok: true, ms: 9000, pace: 'away' }, '2026-12-01');
    noteAnswer(s, 'add', { type: 'pairs', ok: true, ms: 9000, pace: null }, '2026-12-01');
    expect(s.answers!.add).toEqual([
      { t: 'add', ok: 1, ms: 5000, d: '2026-12-01' }, { t: 'add', ok: 1, ms: 40_000, d: '2026-12-01', p: 1 }, { t: 'add', ok: 1, ms: 50_000, d: '2026-12-01', p: 1 },
      { t: 'add', ok: 1, ms: 9000, d: '2026-12-01', p: 2 }, { t: 'pairs', ok: 1, ms: 9000, d: '2026-12-01' },
    ]);
    const r = skillReport(s, 'add', '2026-12-01');
    expect([r.slow, r.away, r.right]).toEqual([2, 1, 5]);
    expect([skillReport({}, 'add').slow, skillReport({}, 'add').away]).toEqual([0, 0]);
  });
});

describe('recordTask: a clean solve that took long (LEARN-15, the amendment of 2026-12-01)', () => {
  it.each([[true, 'after the fast climb'], [false, 'in the fast climb']] as const)('raises no level and starts the run again, %s (%s); it stays a clean solve for the parents and the achievement', (settled, _when) => {
    const s = at('add', 3, settled);
    s.skills.add.streak = 1;
    recordTask(s, 'add', 0, false, LONG);
    expect(s.skills.add).toEqual({ level: 3, streak: 0, tasks: 1, first: 1, errors: 0, ...(settled ? { settled: true } : {}), slow: 1 });
    expect(s.clean).toEqual({ run: 1, best: 1 });
    expect(s.answers!.add.map((a) => [a.ok, a.ms, a.p])).toEqual([[1, 31_000, 1]]);
    // the same answer in time: a level in the climb, a step of the run after it
    const q = at('add', 3, settled);
    q.skills.add.streak = 1;
    recordTask(q, 'add', 0, false, QUICK);
    expect(q.skills.add.level).toBe(4);
    expect(q.skills.add).not.toHaveProperty('slow');
  });

  it('a run towards a step down by the mistakes ends with it too', () => {
    const s = at('add', 3);
    recordTask(s, 'add', 2);
    expect(s.skills.add.streak).toBe(-1);
    recordTask(s, 'add', 0, false, LONG);
    expect(s.skills.add.streak).toBe(0);
    recordTask(s, 'add', 2);
    expect(s.skills.add).toMatchObject({ level: 3, streak: -1 });
  });

  it('three in a row step the level down; the way back asks for four clean solves in a row, not two and not the one of the climb', () => {
    expect([SLOW_RUN, HOLD_FIRST, HOLD_MAX]).toEqual([3, 4, 16]);
    for (const settled of [true, false]) {
      const s = at('add', 3, settled);
      recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG);
      expect(s.skills.add).toMatchObject({ level: 3, slow: 2 });
      recordTask(s, 'add', 0, false, LONG);
      expect(s.skills.add).toEqual({ level: 2, streak: 0, tasks: 3, first: 3, errors: 0, ...(settled ? { settled: true } : {}), held: 3, need: 4 });
      for (let i = 1; i <= 3; i++) { recordTask(s, 'add', 0, false, QUICK); expect(s.skills.add, `${i}`).toMatchObject({ level: 2, streak: i, held: 3, need: 4 }); }
      recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add).toMatchObject({ level: 3, streak: 0, held: 3, need: 4 });
      expect(s.skills.add.settled).toBe(settled ? true : undefined);        // the time of an answer never ends the fast climb
    }
  });

  it('a wrong answer on the way back starts the four again; a task in the world counts as a clean solve of them', () => {
    const s = at('add', 2);
    Object.assign(s.skills.add, { held: 3, need: 4 });
    recordTask(s, 'add', 0, false, QUICK); recordTask(s, 'add', 0, false, QUICK); recordTask(s, 'add', 0, false, QUICK);
    recordTask(s, 'add', 1, false, QUICK);
    expect(s.skills.add).toMatchObject({ level: 2, streak: 0 });
    recordTask(s, 'add', 0); recordTask(s, 'add', 0, false, QUICK); recordTask(s, 'add', 0);
    expect(s.skills.add).toMatchObject({ level: 2, streak: 3 });
    recordTask(s, 'add', 0);
    expect(s.skills.add).toMatchObject({ level: 3, streak: 0, held: 3, need: 4 });
  });

  it('back on that level: the first clean solve in time ends it all - the rule is the usual one again', () => {
    for (const settled of [true, false]) {
      const s = at('add', 3, settled);
      Object.assign(s.skills.add, { held: 3, need: 8 });
      if (settled) {
        recordTask(s, 'add', 0);                                             // a task in the world proves nothing of her time
        expect(s.skills.add).toMatchObject({ level: 3, streak: 1, held: 3, need: 8 });
        s.skills.add.streak = 0;
      }
      recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add).not.toHaveProperty('held');
      expect(s.skills.add).not.toHaveProperty('need');
      expect(s.skills.add.level).toBe(settled ? 3 : 4);                      // the climb goes on from here
      // three long ones from here are a first step down again
      const t = at('add', 3);
      recordTask(t, 'add', 0, false, LONG); recordTask(t, 'add', 0, false, LONG); recordTask(t, 'add', 0, false, LONG);
      expect(t.skills.add).toMatchObject({ level: 2, held: 3, need: 4 });
    }
  });

  it('back on that level and long again: three in a row there too («три везде»), and then the way back is twice as long - 8, 16, never more', () => {
    const s = at('add', 3);
    Object.assign(s.skills.add, { held: 3, need: 4 });
    for (const need of [8, 16, 16, 16]) {
      recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG);
      expect(s.skills.add, `${need}`).toMatchObject({ level: 3, slow: 2, held: 3 });   // one, two: she stays
      recordTask(s, 'add', 0, false, LONG);
      expect(s.skills.add, `${need}`).toMatchObject({ level: 2, streak: 0, held: 3, need });
      expect(s.skills.add).not.toHaveProperty('slow');
      for (let i = 1; i < need; i++) recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add, `${need}`).toMatchObject({ level: 2, streak: need - 1 });
      recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add, `${need}`).toMatchObject({ level: 3, streak: 0, held: 3, need });
    }
  });

  it('only the step up to that very level is the long one: below it and above it the rule is the usual one', () => {
    const s = at('add', 1);
    Object.assign(s.skills.add, { held: 3, need: 8 });
    recordTask(s, 'add', 0, false, QUICK); recordTask(s, 'add', 0, false, QUICK);
    expect(s.skills.add).toMatchObject({ level: 2, streak: 0, held: 3, need: 8 });          // 1 -> 2 by two clean solves
    const c = at('add', 1, false);
    Object.assign(c.skills.add, { held: 3, need: 8 });
    recordTask(c, 'add', 0, false, QUICK);
    expect(c.skills.add).toMatchObject({ level: 2, held: 3 });                               // and by one in the climb
    recordTask(c, 'add', 0, false, QUICK);
    expect(c.skills.add).toMatchObject({ level: 2, streak: 1 });                             // 2 -> 3 is the long step
    // three long answers on another level: that level is the one kept now, the count starts anew
    const o = at('add', 4);
    Object.assign(o.skills.add, { held: 3, need: 16 });
    recordTask(o, 'add', 0, false, LONG);
    expect(o.skills.add).toMatchObject({ level: 4, slow: 1, held: 3, need: 16 });
    recordTask(o, 'add', 0, false, LONG); recordTask(o, 'add', 0, false, LONG);
    expect(o.skills.add).toMatchObject({ level: 3, held: 4, need: 4 });
  });

  it('only a clean solve in time ends a run of long answers: not a wrong answer, not a helper, not a task in the world, not an answer out of the measure', () => {
    const between: [string, (s: Save) => void][] = [
      ['a wrong answer', (s) => recordTask(s, 'add', 1, false, QUICK)],
      ['two wrong answers', (s) => recordTask(s, 'add', 2, false, QUICK)],
      ['a helper', (s) => recordTask(s, 'add', 0, true, QUICK)],
      ['a task in the world', (s) => recordTask(s, 'add', 0)],
      ['a type not judged', (s) => recordTask(s, 'add', 0, false, { type: 'pairs', ms: 100_000 })],
      ['the page hidden', (s) => recordTask(s, 'add', 0, false, { ...QUICK, away: true })],
      ['the ceiling of the time', (s) => recordTask(s, 'add', 0, false, { type: 'add', ms: MS_MAX })],
      ['a task in breadth', (s) => recordTask(s, 'add', 0, false, { type: 'sum3', ms: 5000 })],
    ];
    for (const [name, play] of between) {
      const s = at('add', 4);
      recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG);
      play(s);
      expect(s.skills.add, name).toMatchObject({ level: 4, slow: 2 });
      recordTask(s, 'add', 0, false, LONG);
      expect(s.skills.add.held, name).toBe(4);
      expect(s.skills.add.level, name).toBeLessThan(4);
    }
    const s = at('add', 4);
    recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG);
    recordTask(s, 'add', 0, false, QUICK);
    expect(s.skills.add).not.toHaveProperty('slow');
    recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG);
    expect(s.skills.add).toMatchObject({ level: 4, slow: 2 });
    expect(s.skills.add).not.toHaveProperty('held');
  });

  it('an answer out of the measure raises no level and is no long answer: the doubt is the child\'s', () => {
    for (const note of [{ ...QUICK, away: true }, { type: 'add', ms: MS_MAX }, { type: 'add', ms: 5 * MS_MAX }]) {
      const s = at('add', 3, false);
      for (let i = 0; i < 5; i++) recordTask(s, 'add', 0, false, note);
      expect(s.skills.add).toEqual({ level: 3, streak: 0, tasks: 5, first: 5, errors: 0 });
      expect(s.clean).toEqual({ run: 5, best: 5 });
      expect(s.answers!.add.every((a) => a.p === 2 && a.ok === 1)).toBe(true);
    }
  });

  it('the lowest level of a skill is not left: three long answers there keep nothing', () => {
    for (const [skill, type, min] of [['add', 'add', 1], ['compose', 'missing', 3]] as const) {
      const s = at(skill, min);
      for (let i = 0; i < 7; i++) recordTask(s, skill, 0, false, { type, ms: 31_000 });
      expect(s.skills[skill], skill).toEqual({ level: min, streak: 0, tasks: 7, first: 7, errors: 0, settled: true, slow: 1 });
    }
  });

  it('long answers never buy a wider bound: asked a dozen times, the bound is where it was', () => {
    const s = at('add', 5);
    for (let i = 0; i < 5; i++) recordTask(s, 'add', 0, false, { type: 'add', ms: 20_000 });
    expect(slowAfter(s, 'add', 'add')).toBe(60_000);
    for (let i = 0; i < 12; i++) recordTask(s, 'add', 0, false, { type: 'add', ms: 61_000 + i });
    expect(slowAfter(s, 'add', 'add')).toBe(60_000);
    expect(s.answers!.add.filter((a) => a.p === 1)).toHaveLength(12);
  });

  it('a level fixed by the parent: the time of an answer moves nothing - the counters go as they always did, only the mark is written', () => {
    const s = at('add', 3, false), old = at('add', 3, false);
    s.fixed.add = 2; old.fixed.add = 2;
    for (let i = 0; i < 4; i++) { recordTask(s, 'add', 0, false, LONG); recordTask(old, 'add', 0); }
    expect(s.skills.add).toEqual(old.skills.add);
    expect(s.skills.add.level).toBe(6);                    // the climb to 5, then two clean solves a level (LEARN-44)
    expect(s.answers!.add.map((a) => a.p)).toEqual([1, 1, 1, 1]);
    // and with the level set free again the rule is back
    s.fixed.add = 0;
    recordTask(s, 'add', 0, false, LONG);
    expect(s.skills.add.slow).toBe(1);
  });

  it('a task in breadth that took long is marked and moves nothing, as any task in breadth', () => {
    const s = at('add', 5);
    s.skills.add.streak = 2;
    for (let i = 0; i < 4; i++) recordTask(s, 'add', 0, false, { type: 'sum3', ms: 46_000 });
    expect(s.skills.add).toEqual({ level: 5, streak: 2, tasks: 4, first: 4, errors: 0, settled: true });
    expect(s.answers!.add.map((a) => a.p)).toEqual([1, 1, 1, 1]);
  });

  it('a task with a wrong answer or a helper is never judged by the time: it goes the way it went', () => {
    const s = at('add', 3), old = at('add', 3);
    for (const [wrong, helped] of [[1, false], [2, false], [3, false], [0, true], [2, true]] as const) {
      recordTask(s, 'add', wrong, helped, { type: 'add', ms: 100_000 }); recordTask(old, 'add', wrong, helped);
    }
    expect(s.skills.add).toEqual(old.skills.add);
    expect(s.answers!.add.every((a) => a.p === undefined)).toBe(true);
  });

  it('damaged counters are mended where they are read: a broken count starts anew, a level kept outside the skill\'s is none', () => {
    for (const bad of ['x', 2.5, -1, 0, null, {}]) {
      const s = at('add', 3);
      (s.skills.add as { slow?: unknown }).slow = bad;
      recordTask(s, 'add', 0, false, LONG);
      expect(s.skills.add, String(bad)).toMatchObject({ level: 3, slow: 1 });
    }
    for (const bad of ['x', 99, 1, 0, 2.5, null]) {
      const s = at('add', 2);
      Object.assign(s.skills.add, { held: bad, need: 8 });
      recordTask(s, 'add', 0, false, QUICK); recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add.level, String(bad)).toBe(3);                       // no level is kept: two clean solves
    }
    for (const bad of ['x', 0, 3, -8, 2.5, null, undefined]) {
      const s = at('add', 2);
      Object.assign(s.skills.add, { held: 3, need: bad });
      for (let i = 0; i < 3; i++) recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add.level, String(bad)).toBe(2);
      recordTask(s, 'add', 0, false, QUICK);
      expect(s.skills.add.level, String(bad)).toBe(3);                       // the first count, four
    }
    const s = at('add', 3);
    Object.assign(s.skills.add, { held: 3, need: 1000 });
    recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG); recordTask(s, 'add', 0, false, LONG);
    expect(s.skills.add).toMatchObject({ level: 2, need: 16 });
  });
});

describe('recordDare: a harder example solved cleanly but long (LEARN-28 with the amendment of 2026-12-01)', () => {
  it('does not take her up, and is no long answer of the run; in time it does', () => {
    for (const note of [LONG, { ...QUICK, away: true }, { type: 'add', ms: MS_MAX }]) {
      const s = at('add', 3);
      s.skills.add.streak = 1;
      recordDare(s, 'add', 4, 0, false, note);
      expect(s.skills.add).toEqual({ level: 3, streak: 1, tasks: 1, first: 1, errors: 0, settled: true });
      expect(s.clean).toEqual({ run: 1, best: 1 });
      expect(s.answers!.add[0].p).toBe(note === LONG ? 1 : 2);
    }
    const s = at('add', 3);
    recordDare(s, 'add', 4, 0, false, QUICK);
    expect(s.skills.add).toMatchObject({ level: 4, streak: 0 });
  });

  it('taken in time to the level long answers took her from: she holds it, nothing is kept; a task in the world keeps it', () => {
    const s = at('add', 2);
    Object.assign(s.skills.add, { held: 3, need: 16 });
    recordDare(s, 'add', 3, 0, false, QUICK);
    expect(s.skills.add).toEqual({ level: 3, streak: 0, tasks: 1, first: 1, errors: 0, settled: true });
    const w = at('add', 2);
    Object.assign(w.skills.add, { held: 3, need: 16 });
    recordDare(w, 'add', 3, 0);
    expect(w.skills.add).toMatchObject({ level: 3, held: 3, need: 16 });
  });

  it('a level fixed by the parent: as it always was', () => {
    const s = at('add', 3);
    s.fixed.add = 3;
    recordDare(s, 'add', 4, 0, false, LONG);
    expect(s.skills.add.level).toBe(4);
  });
});
