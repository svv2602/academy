// @vitest-environment happy-dom
/**
 * The magic board gives the kinds in breadth (LEARN-27, LEARN-33; the customer's «2 — да» of 2026-12-01): a session of
 * a skill on its top level with a run of clean solves plays its kinds in breadth in the place of the usual task, by the
 * rule of every place that gives tasks (./wide.ts `mixWide`) - every other time for addition and take away, two times
 * of three for the patterns, the number rows and sorting once the pack of the logic tasks is here.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { joinPack } from './pack';
import { LEVELS, statOf, type SkillId } from './skills';

/** The top level of the numerical skills - where the tasks in breadth come: 8 with the numbers to 100 (LEARN-44; the customer, «На 8-м, у потолка»). */
const TOP = LEVELS.add[1];
import { TRAIN_TASKS, runTraining, type TrainHost } from './trainer';
import type { TaskResult } from './taskviews/panel';
import type { TaskType } from './tasks/types';
import { pack } from '../logic/index';

/** A host whose tasks are all solved cleanly; `turnedAway`: the numbers of the tasks the game does not open (0-based). */
function host(levels: Partial<Record<SkillId, [level: number, streak: number]>>, turnedAway: number[] = []) {
  const save = defaultSave();
  for (const [skill, [level, streak]] of Object.entries(levels) as [SkillId, [number, number]][]) {
    Object.assign((save.skills[skill] ??= statOf(save, skill)), { level, streak, settled: true });
  }
  const asked: TaskType[] = [];
  let n = 0;
  const g = {
    save, rng: () => 0.5,
    task: (open: () => Promise<TaskResult>) => (turnedAway.includes(n++) ? Promise.resolve({ solved: false, wrong: 0 }) : open()),
    plan: { runTask: (type: TaskType) => { asked.push(type); return Promise.resolve({ solved: true, wrong: 0 }); } },
    hooksFor: () => ({}), addStars: () => {}, above: () => new THREE.Vector3(), hero: { root: { position: new THREE.Vector3() } },
    praise: async () => {}, persist: () => {},
  } as unknown as TrainHost;
  return { g, save, asked };
}
const ADD = ['sum3', 'chain', 'exprs'], PATTERNS = ['rowfix', 'matrix', 'sticks'];

describe('the board gives the kinds in breadth', () => {
  it('the session is four tasks', () => { expect(TRAIN_TASKS).toBe(4); });

  it('addition on its top level with a run of two: a kind in breadth every other time, another one the next time', async () => {
    const h = host({ add: [TOP, 2] });
    expect(await runTraining(h.g, 'add')).toBe('done');
    const [a, b, c, d] = h.asked;
    expect(ADD).toContain(a);
    expect(b).toBe('add');
    expect(ADD).toContain(c);
    expect(c).not.toBe(a);
    expect(d).toBe('add');
  });

  it('below the top level, or with no run of clean solves there: the usual task every time', async () => {
    const low = host({ add: [4, 3] }), fresh = host({ add: [TOP, 0] });
    await runTraining(low.g, 'add');
    expect(low.asked.slice(0, 2)).toEqual(['add', 'add']);
    await runTraining(fresh.g, 'add');
    expect(fresh.asked.slice(0, 2)).toEqual(['add', 'add']);
  });

  it('without the pack the patterns have no kind in breadth; with it - two times of three, then the usual row', async () => {
    const before = host({ pattern: [5, 2] });
    await runTraining(before.g, 'pattern');
    expect(before.asked).toEqual(['pattern', 'pattern', 'pattern', 'pattern']);
    joinPack(pack);
    const h = host({ pattern: [5, 2] });
    await runTraining(h.g, 'pattern');
    const [a, b, c, d] = h.asked;
    expect(PATTERNS).toContain(a);
    expect(PATTERNS).toContain(b);
    expect(b).not.toBe(a);
    expect(c).toBe('pattern');
    expect(PATTERNS).toContain(d);
    expect(d).not.toBe(b);
  });

  it('the answers of a session are the skill\'s own, a kind in breadth or not: four tasks counted', async () => {
    const h = host({ add: [TOP, 2] }), was = h.save.skills.add.tasks;
    await runTraining(h.g, 'add');
    expect(h.save.skills.add.tasks).toBe(was + 4);
    expect(h.save.skills.add.level).toBe(TOP);
  });

  it('a task the game turns away takes no turn: the session ends there, and the next one starts with a kind in breadth', async () => {
    const h = host({ add: [TOP, 2] }, [0]);
    expect(await runTraining(h.g, 'add')).toBe('closed');
    expect(h.asked).toEqual([]);
    await runTraining(h.g, 'add');
    expect(ADD).toContain(h.asked[0]);
    expect(h.asked[1]).toBe('add');
  });
});
