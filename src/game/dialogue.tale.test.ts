// @vitest-environment happy-dom
/**
 * A resident's own task in a conversation (item 1 «житель — одна задача» of the customer's plan of 2026-12-11;
 * src/game/dialogue.ts with the real planner, panel and cards): the step TALE_STEP asks the resident's own story on her
 * level of «Задачі» - one above while her last answers are clean (then noted as a harder example), never above a level
 * the parents fixed - and pays three stars for each question it took the place of. Met again after its chain, the
 * resident asks «А ще одну?» before a game of its own (CharacterDef.plays); a part the move of a save owes
 * (src/game/chains.ts) is given at the next meeting with its fanfare; a game of the world is played in the world.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../core/save';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import type { Game } from './context';
import { createDialogue } from './dialogue';
import { createPlanner } from './planner';
import { statOf } from './skills';
import { partOwed } from './chains';
import { cheatTask, type TaskHooks, type TaskResult } from './taskviews/panel';
import { WON_MAX_MS } from './taskviews/fly';
import type { TaskType } from './tasks/types';
import type { TaskSpec } from './tasks/index';
import { dareState } from '../ui/dare';
import type { CharacterDef, Npc, WorldTask } from './world';

const fanfares: string[] = [];
vi.mock('../ui/achieve', () => ({ bindAchievements: () => {} }));
vi.mock('../ui/ui', () => ({ fanfare: (title: string) => { fanfares.push(title); return Promise.resolve(); } }));
vi.mock('./stops', () => ({ stopPoint: () => Promise.resolve() }));
vi.mock('./stage', () => ({ playScene: (_s: unknown, _n: string, f: () => Promise<void>) => f() }));

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const LONG = 60_000;

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; dareState.open = false; fanfares.length = 0; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

const spoken = () => Promise.resolve() as Spoken;
const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: spoken, hint: spoken };
const taskUp = () => !document.getElementById('task')!.classList.contains('hidden');
const moreUp = () => !!document.querySelector('#trade:not(.hidden) .more-card');

interface Play {
  /** 'close' closes the task instead of solving it. */
  task?: 'solve' | 'close';
  /** What she taps on «А ще одну?» (default: «Так!»). */
  more?: 'yes' | 'no';
}

/** A world of the fox whose chain is `steps`, its old questions `plays`, with the real planner, panel and cards. */
function world(steps: string[], plays?: string[], inWorld: Record<string, WorldTask> = {}, more: Partial<CharacterDef> = {}, others: CharacterDef[] = []) {
  const save = defaultSave(), ws = defaultWorld(), stars: number[] = [], said: string[] = [];
  const specs: TaskSpec[] = [], given: TaskType[] = [];
  const def = { id: 'fox', emoji: '🦊', x: 0, z: 0, heading: 0, steps, plays, shard: '#fff', asks: steps.map((s) => (s === 'tale' ? 'fox_tale' : undefined)), ...more } as unknown as CharacterDef;
  const planner = createPlanner(save);
  const g = {
    save, ws, rng: mulberry32(7),
    plan: {
      ...planner,
      runSpec: (spec: TaskSpec, h: TaskHooks, asked?: boolean) => { specs.push(spec); return planner.runSpec(spec, h, asked); },
      runTask: (type: TaskType, lvl: number, h: TaskHooks, rng: () => number, asked?: boolean) => { given.push(type); return planner.runTask(type, lvl, h, rng, asked); },
    },
    hero: { root: new THREE.Object3D(), play: () => {} }, cat: { play: () => {} }, cam: {}, sparks: { burst: () => {} },
    persist: () => {}, refreshHud: () => {}, addStars: (n: number) => { stars.push(n); }, above: () => new THREE.Vector3(),
    fault: () => {}, praise: () => Promise.resolve(),
    task: (run: () => Promise<TaskResult>) => run(),
    hooksFor: () => hooks,
    speech: { line: (k: string, _p: string, _ms?: number, who?: string) => { said.push(`${k}${who ? ` ${who}` : ''}`); return Promise.resolve(); } },
  } as unknown as Game;
  const d = createDialogue(g, {} as never, { characters: [def, ...others], lines: { partGiven: 'npc_next', allParts: 'go_next', partTitle: 'part_title', partText: 'go_next' } as never, tasks: { nuts: { skill: 'count', start: () => {} } as WorldTask, ...inWorld } });
  const npc = { def, actor: { has: () => false }, pos: new THREE.Vector3() } as unknown as Npc;
  /** The skill «Задачі» at `level`; `clean`: her last ten answers of it all right. */
  /** Her sums to 20: the residents' own stories keep their numbers to her addition and subtraction (tasks/number-cap.ts). */
  const sumsTo20 = () => { for (const k of ['add', 'sub'] as const) Object.assign((save.skills[k] ??= statOf(save, k)), { level: 5 }); };
  const problems = (level: number, clean = false) => {
    Object.assign((save.skills.problems ??= statOf(save, 'problems')), { level, streak: 0, settled: true });
    if (clean) (save.answers ??= {}).problems = Array.from({ length: 10 }, () => ({ t: 'riddle', ok: 1 as const, ms: 9000, d: '2026-12-10' }));
  };

  /** One conversation; tells how often «А ще одну?» came up. */
  async function talk(how: Play = {}) {
    // a funny word problem just before: a game again is the fox's own, not a problem (src/s2/subjects.ts storyKinds)
    (save.recentSkills ??= []).push('problems');
    const done = d.talk(npc);
    let ended = false, cards = 0;
    void done.then(() => { ended = true; });
    for (let turn = 0; turn < 40 && !ended; turn++) {
      await vi.advanceTimersByTimeAsync(0);
      if (moreUp()) {
        cards++;
        document.getElementById(how.more === 'no' ? 'more_no' : 'more_yes')!.click();
      } else if (taskUp()) {
        if (how.task === 'close') document.getElementById('taskClose')!.click();
        else { cheatTask(); await vi.advanceTimersByTimeAsync(WON_MAX_MS); }
      } else await vi.advanceTimersByTimeAsync(LONG);
    }
    await done;
    return cards;
  }
  return { save, ws, stars, said, specs, given, problems, sumsTo20, talk };
}

describe('the resident\'s own story in its chain (item 1 of 2026-12-11)', () => {
  it('asks its own story on her level after its words, pays 3 stars a question it replaced, the chain moves on', async () => {
    const w = world(['tale', 'nuts'], ['add', 'sub']);
    w.problems(2);
    w.sumsTo20();
    await w.talk();
    expect(w.said[0]).toBe('fox_tale 🦊');
    expect(w.specs.map((s) => [s.type, s.level, (s.body as { id: string }).id])).toEqual([['riddle', 2, 'fox_own_2']]);
    expect(w.ws.quests.fox).toBe(1);
    expect(w.stars).toEqual([3, 3]);
    expect(w.save.skills.problems.level).toBe(2);
    expect(w.save.answers?.problems?.at(-1)).toMatchObject({ t: 'riddle', ok: 1 });
    expect(w.said).toContain('npc_next 🦊');
  });

  it('a story without old questions pays three stars, and the last step of the chain gives its part', async () => {
    const w = world(['tale']);
    w.problems(1);
    await w.talk();
    expect(w.stars).toEqual([3]);
    expect(w.ws.quests.fox).toBe(1);
    expect(fanfares).toEqual(['part_title']);
  });

  it('one level above while her last answers are clean - and solved, that level is hers', async () => {
    const w = world(['tale', 'nuts'], ['add']);
    w.problems(2, true);
    w.sumsTo20();
    await w.talk();
    expect(w.specs.map((s) => [s.level, (s.body as { id: string }).id])).toEqual([[3, 'fox_own_3']]);
    expect(w.save.skills.problems.level).toBe(3);
  });

  it('a level fixed by the parents stays: no story above it', async () => {
    const w = world(['tale', 'nuts'], ['add']);
    w.problems(2, true);
    w.save.fixed.problems = 2;
    await w.talk();
    expect(w.specs.map((s) => s.level)).toEqual([2]);
    expect(w.save.skills.problems.level).toBe(2);
  });

  it('closed by her: nothing moves, nothing is lost - the story waits for the next meeting', async () => {
    const w = world(['tale', 'nuts'], ['add']);
    w.problems(2);
    await w.talk({ task: 'close' });
    expect(w.ws.quests.fox ?? 0).toBe(0);
    expect(w.stars).toEqual([]);
    await w.talk();
    expect(w.ws.quests.fox).toBe(1);
  });
});

describe('met again after its chain (item 1 of 2026-12-11)', () => {
  it('«А ще одну?» first: «Так!» plays a game of its old questions, «Іншим разом» ends the talk with nothing lost', async () => {
    const w = world(['tale'], ['add', 'sub']);
    w.ws.quests.fox = 1;
    expect(await w.talk({ more: 'no' })).toBe(1);
    expect(w.given).toEqual([]);
    expect(w.stars).toEqual([]);
    expect(w.said.at(-1)).toBe('npc_again 🦊');
    expect(await w.talk({ more: 'yes' })).toBe(1);
    expect(w.given).toHaveLength(1);
    expect(['add', 'sub']).toContain(w.given[0]);
    expect(w.stars[0]).toBe(1);
    expect(document.querySelector('.more-card')).toBeNull();
  });

  it('a part the move of the save owes: given at the next meeting with its fanfare, once, before any game', async () => {
    const w = world(['tale'], ['add']);
    w.ws.quests.fox = 1;
    w.ws.flags[partOwed('fox')] = true;
    expect(await w.talk()).toBe(0);
    expect(fanfares).toEqual(['part_title']);
    expect(w.ws.flags[partOwed('fox')]).toBeUndefined();
    expect(w.given).toEqual([]);
    expect(await w.talk()).toBe(1);             // after that, a game again as always
    expect(fanfares).toEqual(['part_title']);
  });

  it('a game the world plays in 3D is played in the world, not on the panel', async () => {
    const run = vi.fn(() => Promise.resolve({ solved: true, wrong: 0 } as TaskResult));
    const w = world(['tale'], ['add'], { add: { skill: 'add', run } });
    w.ws.quests.fox = 1;
    Object.assign((w.save.skills.add ??= statOf(w.save, 'add')), { level: 2 });
    await w.talk();
    expect(run).toHaveBeenCalledTimes(1);
    expect(w.given).toEqual([]);
    expect(w.stars[0]).toBe(1);
  });
});

describe('«А ще одну?» right after the chain (the plan of item 1, 2026-12-11)', () => {
  const OWL = { id: 'owl', emoji: '🦉', x: 0, z: 0, heading: 0, steps: ['tale'], shard: '#fff' } as unknown as CharacterDef;

  it('asked once after the thanks of its part: «Так!» plays a game of its old questions in the same conversation', async () => {
    const w = world(['tale'], ['add'], {}, {}, [OWL]);
    w.problems(1);
    expect(await w.talk({ more: 'yes' })).toBe(1);
    expect(fanfares).toEqual(['part_title']);
    expect(w.given).toEqual(['add']);
    expect(w.stars).toEqual([3, 1]);
  });

  it('«Іншим разом»: the conversation ends, nothing lost', async () => {
    const w = world(['tale'], ['add'], {}, {}, [OWL]);
    w.problems(1);
    expect(await w.talk({ more: 'no' })).toBe(1);
    expect(w.given).toEqual([]);
    expect(w.stars).toEqual([3]);
  });

  it('not asked when the resident names her next deed (CharacterDef.after), nor after the last part of the world', async () => {
    const named = world(['tale'], ['add'], {}, { after: 'go_next' } as Partial<CharacterDef>, [OWL]);
    named.problems(1);
    expect(await named.talk()).toBe(0);
    const last = world(['tale'], ['add']);
    last.problems(1);
    expect(await last.talk()).toBe(0);
    expect(last.given).toEqual([]);
  });
});
