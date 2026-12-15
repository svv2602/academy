// @vitest-environment happy-dom
/**
 * An example in breadth at a mysterious star (LEARN-27; src/game/mystery-stars.ts with the real planner and panel):
 * the blue stars (addition) and the red ones (take away) show it every other time once the skill is on its top level
 * with a run of clean solves; the green ones never; the star is solved and gives its stars as with any task, and the
 * task is recorded by the rule of its own type.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../core/save';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import { createPlanner } from './planner';
import { createMystery, mysteryHold, type MysteryHost } from './mystery-stars';
import { LEVELS, statOf, type SkillId } from './skills';
import { dailyStars, MYSTERY_REWARDS } from './mystery';

/** The top level of the numerical skills - where the tasks in breadth come: 8 with the numbers to 100 (LEARN-44; the customer, «На 8-м, у потолка»). */
const TOP = LEVELS.add[1];
import { cheatTask, type TaskHooks, type TaskResult } from './taskviews/panel';
import { WON_MAX_MS } from './taskviews/fly';

vi.mock('./stage', () => ({ playScene: (_s: unknown, _n: string, f: () => Promise<void>) => f() }));

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const LONG = 60_000, DAY = '2030-03-05';
/** A day on which two green or red stars play `step` (the day draws five stars, so not every day has two of one step). */
function dayWith(step: string, count = 2): string {
  for (let d = 1; d <= 28; d++) {
    const day = `2030-03-${String(d).padStart(2, '0')}`;
    if (dailyStars('fairy', day, 24).filter((x) => x.step === step && x.kind !== 'blue').length >= count) return day;
  }
  throw new Error(`no day with ${count} stars of ${step}`);
}
/** What the first `n` unsolved green or red stars of `step` of a day pay, in the order they are opened. */
const paid = (day: string, step: string, n: number) =>
  dailyStars('fairy', day, 24).filter((x) => x.step === step).slice(0, n).map((x) => MYSTERY_REWARDS[x.kind as 'green' | 'red']);

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; mysteryHold.held = false; mysteryHold.day = DAY; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; mysteryHold.day = null; });

const spoken = () => Promise.resolve() as Spoken;
const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: spoken, hint: spoken };
const shown = () => (document.getElementById('task')!.classList.contains('hidden') ? '' : document.getElementById('taskStage')!.className.split(' ')[1].slice(2));
/** The kinds in breadth of the two skills. */
const KINDS = { add: ['sum3', 'chain', 'exprs'], sub: ['gap', 'chain', 'story'] } as const;

/** A world with places for the stars of DAY; `levels`: the skills put on a level with a run of clean solves. */
function world(levels: Partial<Record<SkillId, [level: number, streak: number]>>, day = DAY) {
  mysteryHold.day = day;
  const save = defaultSave(), ws = defaultWorld(), stars: number[] = [];
  for (const [skill, [level, streak]] of Object.entries(levels) as [SkillId, [number, number]][]) {
    Object.assign((save.skills[skill] ??= statOf(save, skill)), { level, streak, settled: true });
  }
  const spots = Array.from({ length: 24 }, (_, i) => ({ x: (i % 6) * 10, z: Math.floor(i / 6) * 10 }));
  const g = {
    scene: new THREE.Scene(), save, ws, world: { id: 'fairy', mystery: { spots } },
    ground: { resolve: () => {} }, groundY: () => 0,
    hero: { root: new THREE.Object3D() }, cam: {}, speech: { line: () => Promise.resolve() }, sparks: { burst: () => {} },
    task: (run: () => Promise<TaskResult>) => run(), hooksFor: () => hooks, plan: createPlanner(save), rng: mulberry32(21),
    addStars: (n: number) => { stars.push(n); }, above: () => new THREE.Vector3(), praise: () => Promise.resolve(), persist: () => {},
  } as unknown as MysteryHost;
  const m = createMystery(g, null, () => ({}) as never);
  /** Opens the first unsolved star of `step`, tells the type of its task and solves it. */
  async function open(step: string) {
    const at = m.today.findIndex((s) => s.step === step && !s.solved);
    if (at < 0) throw new Error(`no unsolved star of "${step}" on ${mysteryHold.day}`);
    m.spots[at].run!();
    await vi.advanceTimersByTimeAsync(0);
    const type = shown();
    cheatTask();
    await vi.advanceTimersByTimeAsync(WON_MAX_MS);
    await vi.advanceTimersByTimeAsync(LONG);
    return type;
  }
  return { save, stars, m, open };
}

describe('an example in breadth at a mysterious star (LEARN-27)', () => {
  it('the day has green and red stars of addition and take away to open', () => {
    expect(dayWith('add')).toBeTruthy();
    expect(dayWith('sub')).toBeTruthy();
  });

  it('a star of addition on its top level and a run of clean solves: an example in breadth, then the usual one; each star pays its colour, the level unmoved', async () => {
    const day = dayWith('add');
    const { save, stars, m, open } = world({ add: [TOP, 2] }, day);
    const given = [await open('add'), await open('add')];
    expect(KINDS.add as readonly string[]).toContain(given[0]);
    expect(given[1]).toBe('add');
    expect(stars).toEqual(paid(day, 'add', 2));
    expect(m.today.filter((s) => s.solved)).toHaveLength(2);
    expect(save.skills.add).toMatchObject({ level: TOP, streak: 3, tasks: 2, first: 2 });
    expect(save.answers?.add.map((a) => a.t)).toEqual(given);
  });

  it('a star with take away on its top level: one of its kinds in breadth, then the usual example', async () => {
    const day = dayWith('sub');
    const { save, open } = world({ sub: [TOP, 4] }, day);
    const given = [await open('sub'), await open('sub')];
    expect(KINDS.sub as readonly string[]).toContain(given[0]);
    expect(given[1]).toBe('sub');
    expect(save.skills.sub).toMatchObject({ level: TOP, streak: 5, tasks: 2 });
  });

  it('below the top level, or with a short run: the usual examples', async () => {
    const day = dayWith('add', 1);
    const low = world({ add: [4, 3], sub: [TOP, 1] }, day);
    expect(await low.open('add')).toBe('add');
  });

  it('a green star is never replaced, however well its skill goes', async () => {
    const day = dayWith('pattern', 1);
    const { open } = world({ pattern: [5, 6], compare: [TOP, 6], add: [TOP, 2], sub: [TOP, 2] }, day);
    const step = 'pattern';
    expect(await open(step)).toBe('pattern');
  });
});
