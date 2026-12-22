// @vitest-environment node
/**
 * The chains of the first world (R34; item 1 of 2026-12-11 «житель — одна задача» made them one story each): the deer's second "add" is now a step of the composition of a number, whose
 * task follows the level - the missing addend (3, 5) or the number house (4). The number of steps of every chain is
 * the same as before, so the progress a save keeps (`quests.deer`: steps done) still means the same steps.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QUESTS } from './quests';
import { isSkillStep, typeOf } from '../../game/tasks/index';
import { SKILL } from '../../game/taskviews/panel';
import { LEVELS, levelFor } from '../../game/skills';
import { SAVE_VERSION, defaultSave, loadSave } from '../../core/save';

afterEach(() => { vi.unstubAllGlobals(); });

describe('the chains of the fairy kingdom', () => {
  it('the deer: the star search alone (its story left the chain, A3c 2026-12-15, its stars to the search); sorting and the composition its games again', () => {
    const deer = QUESTS.find((q) => q.id === 'deer')!;
    expect(deer.steps).toEqual(['stars']);
    expect(deer.was).toEqual(['stars', 'tale']);
    expect(deer.plays).toEqual(['sort', 'compose']);
  });

  it('one story a chain where its first question stood, the deeds of the world kept; the fox and the king their part after it (old saves: parts.ts, settleOldParts; chains before item 1: OLD_STEPS)', async () => {
    const { OLD_STEPS } = await import('./quests');
    const { newChain } = await import('../../game/chains');
    expect(Object.fromEntries(QUESTS.map((q) => [q.id, q.steps]))).toEqual({
      unicorn: ['butterflies'], fox: ['tale', 'part'], mushking: ['tale', 'part'], deer: ['stars'], queen: ['hide'] });
    for (const q of QUESTS) {
      const old = OLD_STEPS[q.id];
      expect(newChain(old.steps, old.asked).map((x) => x.step), q.id).toEqual(q.was ?? q.steps);
      expect(old.asked.map((i) => old.steps[i]), q.id).toEqual(q.plays);
      expect((q.was ?? q.steps).filter((x) => x === 'tale'), q.id).toHaveLength(1);
    }
  });

  it('the step "compose" plays the task of its level: 3 the missing addend, 4 the house, 5 the missing addend to 20, 6-8 to 100', () => {
    expect(isSkillStep('compose')).toBe(true);
    expect(isSkillStep('add')).toBe(false);
    const [min, max] = LEVELS.compose;
    expect(Array.from({ length: max - min + 1 }, (_, i) => typeOf('compose', min + i))).toEqual(['missing', 'house', 'missing', 'missing', 'missing', 'missing']);
    for (const type of ['missing', 'house'] as const) expect(SKILL[type]).toBe('compose');
    // a task type stays itself, whatever the level
    expect(typeOf('add', 4)).toBe('add');
  });

  it('the level of the step is the level of its skill: a fixed "1" for every skill is a 3 for the composition', () => {
    const s = defaultSave();
    expect(typeOf('compose', levelFor(s, 'compose'))).toBe('missing');
    s.fixed.compose = 4;
    expect(typeOf('compose', levelFor(s, 'compose'))).toBe('house');
    s.fixed.compose = 1;
    expect(levelFor(s, 'compose')).toBe(3);
  });

  it.each([0, 1, 2])('a save with the deer at step %i reads back unchanged and points at the same step', (done) => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); },
      removeItem: (k: string) => { data.delete(k); }, get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null,
    });
    const old = defaultSave();
    old.worlds.fairy = { quests: { unicorn: 2, deer: done }, final: false, starsTaken: [], flags: { chains1: true }, pos: null };
    data.set('amw-save', JSON.stringify({ ...old, v: SAVE_VERSION }));
    const s = loadSave();
    expect(s.worlds.fairy.quests.deer).toBe(done);
    const deer = QUESTS.find((q) => q.id === 'deer')!;
    // the chain before A3c (`was`): the step after the steps done is the same one - the search, then its story (the second move, chains2, takes the story out as she enters the world)
    expect((deer.was ?? deer.steps)[done] ?? 'finished').toBe(['stars', 'tale', 'finished'][done]);
  });
});

describe('the steps of the chains and the tasks of the world', () => {
  it('every step is a panel task or one the world gives a task for: none is left with nothing to play it', async () => {
    const { TASK_STEPS, WORLD_TASKS } = await import('./quests');
    const tasks: readonly string[] = TASK_STEPS;
    for (const q of QUESTS) for (const s of q.steps) expect(s === 'tale' || s in SKILL || isSkillStep(s) || tasks.includes(s), `${q.id}: "${s}"`).toBe(true);
    for (const q of QUESTS) for (const s of q.plays) expect(s in SKILL || isSkillStep(s), `${q.id}: "${s}"`).toBe(true);
    // the steps played in the world are among them, and each is a game again of some resident (src/game/dialogue.ts)
    for (const id of WORLD_TASKS) {
      expect(tasks).toContain(id);
      expect(QUESTS.some((q) => (q.plays as readonly string[]).includes(id)), id).toBe(true);
    }
  });

  it('the world checks it as it is built: each named step has its task, those played in the world a "run"', async () => {
    const { readFileSync } = await import('node:fs');
    const index = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    expect(index).toMatch(/TASK_STEPS\.filter\(\(id\) => !tasks\[id\]\)/);
    expect(index).toMatch(/worldTaskProblems\(WORLD_TASKS, tasks\)/);
    expect(index).toMatch(/worldTasks: WORLD_TASKS/);
    // the check itself (worldTaskProblems) is tested with the probe world: src/worlds/probe/items.test.ts
  });
});
