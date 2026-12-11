// @vitest-environment happy-dom
/**
 * Shustriachka's sapling (./sapling.ts, WORLD-35): the stages by the days - planted, its first question at once; a later
 * day, a stage taller, its question waiting; a question not answered holds the growth; the clock back brings nothing;
 * three stages and the oak gives shade, Shustriachka moves under it. Every question goes to the measures; planting
 * itself records nothing; the step of the chain is done with the first answer.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState } from '../../core/save';
import { createRng } from '../../core/rng';
import type { TaskResult } from '../../game/taskviews/panel';

let answer: TaskResult = { solved: true, wrong: 0 };
const asked: { type: string; unit: string; thing: string }[] = [];
vi.mock('../../game/taskviews/panel', () => ({
  showTask: async (spec: { type: string; body: { unit: string; thing: string } }) => { asked.push({ type: spec.type, unit: spec.body.unit, thing: spec.body.thing }); return answer; },
  answerOf: () => ({}),
}));
vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));

const { addStrings } = await import('../../ui/strings');
addStrings((await import('./strings')).strings, false);
const { createSapling, dayBefore, nextStage, readSapling, saplingValue, shady, PLANT_AT, UNDER_OAK, SAPLING_MARK, STAGES } = await import('./sapling');
const { HOMES } = await import('./layout');

describe('the stages by the days', () => {
  const st = (stage: number, answered: boolean, day = '2026-12-10') => readSapling({ v: saplingValue(stage, answered), day });
  it('reads its own values only', () => {
    expect(st(2, false)).toEqual({ stage: 2, answered: false, day: '2026-12-10' });
    expect(readSapling({ v: '4:ok', day: 'x' })).toBeNull();
    expect(readSapling({ v: 'brook:moved', day: 'x' })).toBeNull();
    expect(readSapling(null)).toBeNull();
  });
  it('a later day: the next stage, only once answered, never past the last; the clock back - nothing', () => {
    expect(nextStage(st(1, true), '2026-12-11')).toBe(2);
    expect(nextStage(st(2, true), '2026-12-12')).toBe(3);
    expect(nextStage(st(1, false), '2026-12-11')).toBeNull();
    expect(nextStage(st(1, true), '2026-12-10')).toBeNull();
    expect(nextStage(st(1, true), '2026-12-09')).toBeNull();
    expect(nextStage(st(STAGES, true), '2026-12-20')).toBeNull();
    expect(nextStage(null, '2026-12-20')).toBeNull();
  });
  it('shade: the last stage answered', () => {
    expect(shady(st(3, true))).toBe(true);
    expect(shady(st(3, false))).toBe(false);
    expect(shady(st(2, true))).toBe(false);
  });
  it('the day before, across a month and a year', () => {
    expect(dayBefore('2026-12-01')).toBe('2026-11-30');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  });
});

function host(measure: number) {
  const save = defaultSave();
  save.skills.measure = { level: measure, streak: 0, tasks: 0, first: 0, errors: 0 };
  const ws = worldState(save, 'reserve');
  const g = {
    scene: new THREE.Scene(), save, ws, groundY: () => 0, rng: createRng('sapling'), busy: false,
    hero: { root: new THREE.Object3D() }, sparks: { burst: vi.fn() },
    speech: { caption: vi.fn(), line: vi.fn(() => Promise.resolve()), shown: null },
    task: (open: () => Promise<TaskResult>) => open(), hooksFor: () => ({}), persist: vi.fn(),
  };
  g.hero.root.position.set(999, 0, 999);
  const shu = { def: { id: 'shustriachka', emoji: '🐿️' }, pos: new THREE.Vector3(HOMES.shustriachka.x, 0, HOMES.shustriachka.z), actor: { root: new THREE.Object3D() } };
  return { g, ws, shu };
}
const tasks = (g: ReturnType<typeof host>['g']) => g.save.skills.measure!.tasks;

describe('the sapling in the world', () => {
  it('planted: its question at once, then the step is done; a later day a stage taller, asked by it; three - shade, and she moves under it', async () => {
    answer = { solved: true, wrong: 0 }; asked.length = 0;
    const { g, ws, shu } = host(2), s = createSapling(g as never, ws, () => shu as never), done = vi.fn();
    s.start!(shu as never, done);
    expect(s.goal()!.x).toBeCloseTo(PLANT_AT.x);
    // walking about elsewhere plants nothing
    s.update(0.016, 0, true);
    expect(s.debug.state()).toBeNull();
    g.hero.root.position.set(PLANT_AT.x, 0, PLANT_AT.z);
    s.update(0.016, 1, true);
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(asked).toEqual([{ type: 'measure', unit: expect.any(String), thing: '🌱' }]);
    expect(tasks(g)).toBe(1);
    expect(s.debug.state()).toMatchObject({ stage: 1, answered: true });
    expect(s.active!()).toBe(false);
    // the same day: nothing grows
    s.debug.state();
    expect(nextStage(s.debug.state(), s.debug.state()!.day)).toBeNull();
    for (let stage = 2; stage <= STAGES; stage++) {
      g.hero.root.position.set(999, 0, 999);
      s.debug.nextDay();
      expect(s.debug.state()).toMatchObject({ stage, answered: false });
      expect(s.goal()).not.toBeNull();
      g.hero.root.position.set(PLANT_AT.x + 1, 0, PLANT_AT.z);
      s.update(0.016, stage, true);
      await vi.waitFor(() => expect(s.debug.state()).toMatchObject({ stage, answered: true }));
      expect(tasks(g)).toBe(stage);
    }
    expect(shu.pos.x).toBeCloseTo(UNDER_OAK.x);
    expect(shu.actor.root.position.z).toBeCloseTo(UNDER_OAK.z);
    // the last stage: the lever grows nothing more
    s.debug.nextDay();
    expect(s.debug.state()).toMatchObject({ stage: STAGES, answered: true });
  });

  it('a question closed waits: the growth held, nothing recorded; asked again by the sapling', async () => {
    answer = { solved: false, wrong: 0 }; asked.length = 0;
    const { g, ws, shu } = host(1), s = createSapling(g as never, ws, () => shu as never), done = vi.fn();
    s.start!(shu as never, done);
    g.hero.root.position.set(PLANT_AT.x, 0, PLANT_AT.z);
    s.update(0.016, 1, true);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    expect(done).not.toHaveBeenCalled();
    expect(tasks(g)).toBe(0);
    s.debug.nextDay();
    expect(s.debug.state()).toMatchObject({ stage: 1, answered: false });
    answer = { solved: true, wrong: 1 };
    s.update(0.016, 2, true);
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(tasks(g)).toBe(1);
  });

  it('a world entered on a later day grows it as it loads; its mark is the world\'s', () => {
    const { g, ws, shu } = host(1);
    ws.marks = { [SAPLING_MARK]: { v: saplingValue(1, true), day: '2026-01-01' } };
    const s = createSapling(g as never, ws, () => shu as never);
    expect(s.debug.state()).toMatchObject({ stage: 2, answered: false });
  });
});
