// @vitest-environment happy-dom
/**
 * The rule that gives the logic tasks of the pack (LEARN-33): which skill gives which kinds and how often (two times of
 * three for the number series, the patterns and sorting), the stage of each kind - kept in the save by the kind and
 * moved by its own solves alone - and the way of such a task through the planner.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import { defaultSave, loadSave, storeSave, type Save } from '../core/save';
import { joinPack, stagesFrom } from '../game/pack';
import { createPlanner } from '../game/planner';
import { LEVELS, STAGE_STEPS, WIDE, WIDE_PACK, isWide, recordTask, stageOf, type SkillId } from '../game/skills';
import { LOGIC_TYPES, packType, type TaskType } from '../game/tasks/types';
import { cheatTask, type TaskHooks } from '../game/taskviews/panel';
import { WIDE_ROW, mixWide, wideKinds, wideOn } from '../game/wide';
import { pack } from './index';

const spoken = () => Promise.resolve() as Spoken;
const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: spoken, hint: spoken };
const MARKUP = '<div id="task" class="hidden"><div class="t-card"><button id="taskClose"></button><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div></div>';
/** A save with `skill` on its top level and a run of two clean solves: the tasks in breadth are on. */
function onTop(...skills: SkillId[]): Save {
  const s = defaultSave();
  // each on its own top level: 5, the number series and addition 8 with the numbers to 100 (LEARN-44)
  for (const k of skills) s.skills[k] = { level: LEVELS[k][1], streak: 2, tasks: 8, first: 8, errors: 0 };
  return s;
}
const USUAL: Partial<Record<SkillId, TaskType>> = { series: 'neighbors', pattern: 'pattern', classify: 'odd', assemble: 'puzzle', add: 'add' };
/** The next `n` tasks of `skill` where its usual one was due: 'u' for the usual one, else the kind given. */
function turns(save: Save, skill: SkillId, n: number, seed = 1, usual = USUAL[skill]!) {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => { const t = mixWide(save, skill, usual, rng); return t === usual ? 'u' : t; });
}

describe('which skill gives the kinds of the pack', () => {
  it('without the pack the logic skills have no kinds in breadth and give their usual tasks', () => {
    const save = onTop('series', 'pattern', 'classify', 'assemble');
    for (const skill of ['series', 'pattern', 'classify', 'assemble'] as const) {
      expect([wideKinds(skill), wideOn(save, skill)], skill).toEqual([[], false]);
      expect(turns(save, skill, 6), skill).toEqual(['u', 'u', 'u', 'u', 'u', 'u']);
    }
  });

  it('with the pack: the number series - the rows of numbers; the patterns - the rows of figures, the table, the sticks; sorting - the figures to count, the square; putting together - the sticks', () => {
    joinPack(pack);
    expect(WIDE_PACK).toEqual({ series: ['seq'], pattern: ['rowfix', 'matrix', 'sticks'], classify: ['figcount', 'latin'], assemble: ['sticks'] });
    // every kind of the pack is given by some skill, and each is a task in breadth for the level rule
    expect([...new Set(Object.values(WIDE_PACK).flat())].sort()).toEqual([...LOGIC_TYPES].sort());
    for (const type of LOGIC_TYPES) expect(isWide(type), type).toBe(true);
    expect([wideKinds('series'), wideKinds('pattern'), wideKinds('classify'), wideKinds('assemble')]).toEqual([['seq'], ['rowfix', 'matrix', 'sticks'], ['figcount', 'latin'], ['sticks']]);
    // addition and take away keep their own
    expect([wideKinds('add'), wideKinds('sub'), wideKinds('count')]).toEqual([[...WIDE.add], [...WIDE.sub], []]);
  });

  it('on the top level with a run of clean solves only, as the tasks in breadth of addition', () => {
    joinPack(pack);
    const save = onTop('pattern');
    expect(wideOn(save, 'pattern')).toBe(true);
    save.skills.pattern.streak = 1;
    expect([wideOn(save, 'pattern'), turns(save, 'pattern', 3)]).toEqual([false, ['u', 'u', 'u']]);
    save.skills.pattern = { level: 4, streak: 2, tasks: 8, first: 8, errors: 0 };
    expect(wideOn(save, 'pattern')).toBe(false);
    // the level fixed by the parent at the top turns them on, below it - off
    save.fixed.pattern = 5; save.skills.pattern.streak = 2;
    expect(wideOn(save, 'pattern')).toBe(true);
    save.fixed.pattern = 3;
    expect(wideOn(save, 'pattern')).toBe(false);
  });

  it('two times of three for the number series, the patterns and sorting; every other time for the rest', () => {
    joinPack(pack);
    expect(WIDE_ROW).toEqual({ series: 2, pattern: 2, classify: 2 });
    const wide = (list: string[]) => list.map((t) => (t === 'u' ? 'u' : 'w')).join('');
    for (const skill of ['series', 'pattern', 'classify'] as const) expect(wide(turns(onTop(skill), skill, 12)), skill).toBe('wwuwwuwwuwwu');
    expect(wide(turns(onTop('assemble'), 'assemble', 8))).toBe('wuwuwuwu');
    expect(wide(turns(onTop('add'), 'add', 8))).toBe('wuwuwuwu');
  });

  it('never the same kind twice in a row where the skill has another; in 300 tasks every kind comes', () => {
    joinPack(pack);
    for (const skill of ['pattern', 'classify'] as const) {
      const given = turns(onTop(skill), skill, 300, 7).filter((t) => t !== 'u');
      expect(new Set(given), skill).toEqual(new Set(WIDE_PACK[skill]));
      given.forEach((t, i) => { if (i) expect(t, `${skill} #${i}`).not.toBe(given[i - 1]); });
    }
    // a skill of one kind gives that kind
    expect(new Set(turns(onTop('series'), 'series', 30).filter((t) => t !== 'u'))).toEqual(new Set(['seq']));
  });

  it('only in the place of the usual task of the skill: sorting gives them for the odd one out and for the baskets, the series for the neighbours of its top level', () => {
    joinPack(pack);
    const classify = onTop('classify'), rng = mulberry32(3);
    expect(['figcount', 'latin']).toContain(mixWide(classify, 'classify', 'odd', rng));
    expect(['figcount', 'latin']).toContain(mixWide(classify, 'classify', 'sort', rng));
    expect(mixWide(classify, 'classify', 'sort', rng)).toBe('sort');
    // the series on its top level (8, LEARN-44) plays the neighbours of a number: the row of numbers in their place, two of
    // three; a type that is no task of the series is never replaced
    const series = onTop('series');
    expect([mixWide(series, 'series', 'neighbors', rng), mixWide(series, 'series', 'neighbors', rng), mixWide(series, 'series', 'neighbors', rng)]).toEqual(['seq', 'seq', 'neighbors']);
    expect(mixWide(series, 'series', 'count', rng)).toBe('count');
  });
});

describe('the stage of a kind', () => {
  const solve = (s: Save, skill: SkillId, type: string, ...wrongs: number[]) => { for (const w of wrongs) recordTask(s, skill, w, false, { type }); };

  it('starts at the first; two clean solves in a row are a stage; one wrong answer ends the run; two or more take a stage down', () => {
    joinPack(pack);
    expect(STAGE_STEPS).toBe(2);
    const s = onTop('pattern');
    expect([stageOf(s, 'matrix'), s.stages]).toEqual([1, undefined]);
    solve(s, 'pattern', 'matrix', 0);
    expect([stageOf(s, 'matrix'), s.stages]).toEqual([1, { matrix: 1 }]);
    solve(s, 'pattern', 'matrix', 0);
    expect(stageOf(s, 'matrix')).toBe(2);
    // one wrong answer: the stage stays, the run starts again - two more clean ones for the next stage
    solve(s, 'pattern', 'matrix', 0, 1);
    expect([stageOf(s, 'matrix'), s.stages]).toEqual([2, { matrix: 2 }]);
    solve(s, 'pattern', 'matrix', 0);
    expect(stageOf(s, 'matrix')).toBe(2);
    solve(s, 'pattern', 'matrix', 0);
    expect(stageOf(s, 'matrix')).toBe(3);
    // two wrong answers (the second rung of the hint): a stage down, the run gone; three - the same, one stage
    solve(s, 'pattern', 'matrix', 0, 2);
    expect([stageOf(s, 'matrix'), s.stages]).toEqual([2, { matrix: 2 }]);
    solve(s, 'pattern', 'matrix', 3);
    expect(stageOf(s, 'matrix')).toBe(1);
    // never below the first: the kind is as at the start, nothing of it is kept
    solve(s, 'pattern', 'matrix', 2, 3);
    expect([stageOf(s, 'matrix'), s.stages]).toEqual([1, {}]);
  });

  it('the top stage is the last: clean solves keep her there, two wrong answers take one stage down from it', () => {
    joinPack(pack);
    const s = onTop('pattern');
    solve(s, 'pattern', 'matrix', ...Array<number>(30).fill(0));
    expect(stageOf(s, 'matrix')).toBe(4);
    solve(s, 'pattern', 'matrix', 2);
    expect(stageOf(s, 'matrix')).toBe(3);
  });

  it('a helper taken ends the run and keeps the stage', () => {
    joinPack(pack);
    const s = onTop('classify');
    solve(s, 'classify', 'latin', 0, 0, 0);
    recordTask(s, 'classify', 0, true, { type: 'latin' });
    expect([stageOf(s, 'latin'), s.stages]).toEqual([2, { latin: 2 }]);
  });

  it('a clean solve that took long, or one out of the measure, raises no stage: it stands and the run starts again (LEARN-15)', () => {
    joinPack(pack);
    const QUICK = 8_000, LONG = 46_000;        // the bound of a row and of a table is 45 s (src/game/answers.ts)
    for (const [skill, type] of [['pattern', 'matrix'], ['pattern', 'rowfix'], ['series', 'seq']] as const) {
      const s = onTop(skill);
      const clean = (ms: number, away = false) => recordTask(s, skill, 0, false, { type, ms, ...(away ? { away } : {}) });
      clean(QUICK);
      expect(s.stages, type).toEqual({ [type]: 1 });
      // long: no step, and the step made before is gone - two clean solves in time for the next stage
      clean(LONG);
      expect([stageOf(s, type), s.stages], type).toEqual([1, {}]);
      clean(QUICK); clean(QUICK);
      expect([stageOf(s, type), s.stages], type).toEqual([2, { [type]: 2 }]);
      // out of the measure (the page was hidden): the same; never a stage down, however many of them
      clean(QUICK); clean(QUICK, true);
      expect([stageOf(s, type), s.stages], type).toEqual([2, { [type]: 2 }]);
      for (let i = 0; i < 5; i++) clean(LONG);
      expect(stageOf(s, type), type).toBe(2);
      // the parents' report marks the answer all the same, and it is a clean solve there
      expect(s.answers?.[skill]?.at(-1), type).toMatchObject({ t: type, ok: 1, p: expect.anything() });
    }
  });

  it('a kind long by its nature is not judged by the time, nor is a skill whose level the parent fixed', () => {
    joinPack(pack);
    for (const [skill, type] of [['classify', 'latin'], ['classify', 'figcount'], ['pattern', 'sticks']] as const) {
      const s = onTop(skill);
      recordTask(s, skill, 0, false, { type, ms: 200_000 });
      recordTask(s, skill, 0, false, { type, ms: 200_000 });
      expect(stageOf(s, type), type).toBe(2);
    }
    const s = onTop('pattern');
    s.fixed.pattern = 5;
    recordTask(s, 'pattern', 0, false, { type: 'matrix', ms: 46_000 });
    recordTask(s, 'pattern', 0, false, { type: 'matrix', ms: 46_000 });
    expect(stageOf(s, 'matrix')).toBe(2);
  });

  it('each kind has its own; the sticks have one whichever skill gave them', () => {
    joinPack(pack);
    const s = onTop('pattern', 'assemble');
    solve(s, 'pattern', 'sticks', 0, 0);
    solve(s, 'assemble', 'sticks', 0, 0);
    solve(s, 'pattern', 'rowfix', 0);
    expect([stageOf(s, 'sticks'), stageOf(s, 'rowfix'), stageOf(s, 'matrix')]).toEqual([3, 1, 1]);
  });

  it('nothing of the skill moves: not its level, not its run, not the end of its climb - only the count of its tasks', () => {
    joinPack(pack);
    const s = onTop('pattern');
    solve(s, 'pattern', 'matrix', 0, 1, 3);
    expect(s.skills.pattern).toEqual({ level: 5, streak: 2, tasks: 11, first: 9, errors: 4, wideMiss: 1 });
    // two such tasks in a row with two wrong answers or more end the run of clean solves, as for addition
    solve(s, 'pattern', 'rowfix', 2);
    expect([s.skills.pattern.level, s.skills.pattern.streak, 'wideMiss' in s.skills.pattern]).toEqual([5, 0, false]);
    // a usual task of the skill does not touch the stages
    const before = JSON.stringify(s.stages);
    recordTask(s, 'pattern', 0, false, { type: 'pattern' });
    expect(JSON.stringify(s.stages)).toBe(before);
  });
});

describe('the stages in the save', () => {
  const KEY = 'amw-save';
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); },
      get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null });
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  const load = (more: object) => { data.set(KEY, JSON.stringify({ ...defaultSave(), ...more })); return loadSave(); };

  it('written and read back as they are; a save without the field has none and every kind on its first stage', () => {
    const s = defaultSave();
    s.stages = { matrix: 3, sticks: 7 };
    storeSave(s);
    const back = loadSave();
    expect([back.stages, stageOf(back, 'matrix'), stageOf(back, 'sticks'), stageOf(back, 'seq')]).toEqual([{ matrix: 3, sticks: 7 }, 2, 4, 1]);
    const plain = load({});
    expect(['stages' in plain, stageOf(plain, 'matrix')]).toEqual([false, 1]);
    // read and written again with no field: none appears
    storeSave(plain);
    expect('stages' in JSON.parse(data.get(KEY)!)).toBe(false);
  });

  it('a damaged count is the first stage again; a kind this build does not know is kept', () => {
    const s = load({ stages: { matrix: -2, latin: 1.5, seq: 'x', sticks: 4, later_kind: 6 } });
    expect(s.stages).toEqual({ sticks: 4, later_kind: 6 });
    expect([stageOf(s, 'matrix'), stageOf(s, 'latin'), stageOf(s, 'seq'), stageOf(s, 'sticks')]).toEqual([1, 1, 1, 3]);
    expect(load({ stages: 'x' }).stages).toEqual({});
    storeSave(s);
    expect(JSON.parse(data.get(KEY)!).stages).toEqual({ sticks: 4, later_kind: 6 });
  });
});

describe('a task of the pack through the planner', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
  afterEach(() => { stagesFrom(null); vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

  it('is of the stage the save has, is not the task given just before, counts as logic among the subjects and leaves the kept examples alone', async () => {
    joinPack(pack);
    const save = onTop('classify');
    save.stages = { latin: 4 };              // the third stage: a square 4 x 4
    stagesFrom((type) => stageOf(save, type));
    const plan = createPlanner(save), rng = mulberry32(5);
    const shown: string[] = [];
    for (let i = 0; i < 4; i++) {
      document.body.innerHTML = MARKUP;
      const done = plan.runTask(packType('latin'), 5, hooks, rng);
      expect(document.querySelectorAll('#taskStage .lg-lc').length, `task ${i}`).toBe(16);
      shown.push(document.getElementById('taskStage')!.innerHTML);
      cheatTask();
      await vi.advanceTimersByTimeAsync(5000);
      expect(await done).toEqual({ solved: true, wrong: 0 });
    }
    shown.forEach((html, i) => { if (i) expect(html, `task ${i}`).not.toBe(shown[i - 1]); });
    expect(save.recent.slice(-4)).toEqual(['logic', 'logic', 'logic', 'logic']);
    expect(save.hard.list).toEqual([]);
  });
});
