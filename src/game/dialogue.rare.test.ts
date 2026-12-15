// @vitest-environment happy-dom
/**
 * A resident pays a rare find for a harder example (PLAY-41, the customer's word of 2026-12-01; src/game/dialogue.ts with
 * the real planner, panel and card): the replay of a finished chain pays one find of its world she has fewest of
 * (PLAY-40); a harder example taken and solved pays one more - a rare one of its world, the rare one she has fewest of;
 * never a special find. Mutations it must catch: the harder example paying a common find, or the game paying a rare one
 * by the rule of the harder example.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld, type Save } from '../core/save';
import { mulberry32 } from '../core/util';
import type { Spoken } from '../core/audio';
import type { Game } from './context';
import { createDialogue } from './dialogue';
import { createPlanner } from './planner';
import { statOf, type SkillId } from './skills';
import { cheatTask, type TaskHooks, type TaskResult } from './taskviews/panel';
import { WON_MAX_MS } from './taskviews/fly';
import type { TaskType } from './tasks/types';
import { setEnVoice } from '../s2/types';
import { dareState } from '../ui/dare';
import type { CharacterDef, Npc } from './world';

vi.mock('../ui/achieve', () => ({ bindAchievements: () => {} }));
vi.mock('../ui/ui', () => ({ fanfare: () => Promise.resolve() }));
// a game again comes on «Так!» of «А ще одну?» (item 1 of 2026-12-11): taken at once here; ./dialogue.tale.test.ts plays the card
vi.mock('../ui/dare', async (real) => ({ ...(await real<typeof import('../ui/dare')>()), askOneMore: () => Promise.resolve(true) }));
vi.mock('./stops', () => ({ stopPoint: () => Promise.resolve(), grantNow: () => {} }));
vi.mock('./stage', () => ({ playScene: (_s: unknown, _n: string, f: () => Promise<void>) => f() }));

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const LONG = 60_000;

// the voice of English is a stand-in that says nothing: the real one would load its clips
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; dareState.open = false; setEnVoice({ say: () => Promise.resolve(), has: () => true }); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

const spoken = () => Promise.resolve() as Spoken;
const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: spoken, hint: spoken };
const taskUp = () => !document.getElementById('task')!.classList.contains('hidden');
const cardUp = () => !!document.querySelector('#trade:not(.hidden) .dare-card');

/**
 * A world of one character whose chain `steps` is `done` steps along (all of them: finished), with the real planner
 * and panel. `prepare` sets the save up before the game reads it.
 */
function world(steps: TaskType[], prepare: (save: Save) => void = () => {}, done = steps.length, seed = 11, card: 'yes' | 'no' = 'yes') {
  const save = defaultSave(), ws = defaultWorld(), stars: number[] = [], given: [TaskType, number][] = [];
  prepare(save);
  const def = { id: 'elf', emoji: '🧝', x: 0, z: 0, heading: 0, steps, shard: '#fff' } as unknown as CharacterDef;
  ws.quests[def.id] = done;
  const planner = createPlanner(save);
  const g = {
    save, ws, rng: mulberry32(seed), world: FAIRIES,
    plan: { ...planner, runTask: (type: TaskType, lvl: number, h: TaskHooks, rng: () => number, asked?: boolean) => { given.push([type, lvl]); return planner.runTask(type, lvl, h, rng, asked); } },
    hero: { root: new THREE.Object3D(), play: () => {} }, cat: { play: () => {} }, cam: {}, sparks: { burst: () => {} },
    persist: () => {}, refreshHud: () => {}, addStars: (n: number) => { stars.push(n); }, above: () => new THREE.Vector3(),
    fault: () => {}, praise: () => Promise.resolve(),
    task: (run: () => Promise<TaskResult>) => run(),
    hooksFor: () => hooks,
    speech: { line: () => Promise.resolve() },
  } as unknown as Game;
  const d = createDialogue(g, {} as never, { characters: [def], lines: { partGiven: 'npc_next', allParts: 'go_next', partTitle: 'go_next', partText: 'go_next' } as never, tasks: {} });
  const npc = { def, actor: { has: () => false }, pos: new THREE.Vector3() } as unknown as Npc;

  /** One conversation, every task solved cleanly, the card (if it comes) taken or put off by `card`; tells how often the card came up. */
  async function talk() {
    // a funny word problem just before (LEARN-41): the replay is the character's own game, not a problem (src/s2/subjects.ts storyKinds)
    (save.recentSkills ??= []).push('problems');
    const over = d.talk(npc);
    let ended = false, cards = 0;
    void over.then(() => { ended = true; });
    for (let turn = 0; turn < 40 && !ended; turn++) {
      await vi.advanceTimersByTimeAsync(0);
      if (cardUp()) { cards++; document.getElementById(`dare_${card}`)!.click(); }
      else if (taskUp()) { cheatTask(); await vi.advanceTimersByTimeAsync(WON_MAX_MS); }
      else await vi.advanceTimersByTimeAsync(LONG);
    }
    await over;
    return cards;
  }
  return { save, ws, stars, given, talk };
}


/** The fairies' world as the dialogue reads it: places of the find of the day, sets of a common kind and two rare ones. */
const FAIRIES = {
  id: 'fairy', daily: { places: [{ x: 0, z: 0 }] },
  collect: { items: [...Array(6).fill({ kind: 'butterfly' }), ...Array(6).fill({ kind: 'mushroom' }), ...Array(6).fill({ kind: 'feather' })] },
};
/** A skill on `level`, its fast climb over, no run: one clean solve is no step up, so a harder example may be offered. */
const steady = (save: Save, skill: SkillId, level: number) => { Object.assign((save.skills[skill] ??= statOf(save, skill)), { level, streak: 0, settled: true }); };

describe('a harder example pays a rare find (PLAY-41)', () => {
  it('the game: the find she has fewest of (a common one here); the harder example solved: the rare one she has fewest of', async () => {
    const { save, talk } = world(['add'], (s) => { steady(s, 'add', 3); s.stash = { mushroom: 4, feather: 4 }; });
    expect(await talk()).toBe(1);
    // the game: a butterfly (none of it); the harder example: a mushroom (a rare one, the first of the two tied), not a butterfly
    expect(save.stash).toEqual({ butterfly: 1, mushroom: 5, feather: 4 });
  });

  it('put off: the game\'s find alone, no rare one', async () => {
    const { save, talk } = world(['add'], (s) => { steady(s, 'add', 3); s.stash = { butterfly: 3, feather: 2 }; }, 1, 11, 'no');
    expect(await talk()).toBe(1);
    expect(save.stash).toEqual({ butterfly: 3, feather: 2, mushroom: 1 });     // the game's: the one she had fewest of
    expect(Object.values(save.stash!).reduce((a, b) => a + b, 0)).toBe(6);
  });
});
