import type { TaskType } from '../../game/tasks/types';
import type { SkillStep } from '../../game/tasks/index';
import type { OldChain } from '../../game/chains';
import { lighten } from '../../game/own-tale';
import type { SpokenKey } from '../../ui/strings';

/**
 * A quest step is a panel mini-game, a skill whose mini-game follows its level (`compose`: the missing addend or the
 * number house, src/game/tasks/index.ts) or one of the two tasks played out in the 3D world.
 */
export type Step = TaskType | SkillStep | 'butterflies' | 'stars' | 'part' | 'hide' | 'tale';
/**
 * The steps the world gives its conversation a task for (src/worlds/fairy/index.ts, `tasks`): the four in the background
 * (the butterflies, the star search, a part hidden in the world, the queen's hide-and-seek) and the three played in the world. Every other step of
 * a chain must be a panel task - a step that is neither has nothing to play it (src/game/dialogue.ts).
 */
export const TASK_STEPS = ['butterflies', 'stars', 'sort', 'order', 'compare', 'part', 'hide'] as const;
/** The steps played in the world in its frame (PLAY-01; WorldDef.worldTasks): each has a task with `run`. */
export const WORLD_TASKS = ['sort', 'order', 'compare'] as const;
export interface QuestDef {
  id: 'unicorn' | 'fox' | 'mushking' | 'deer' | 'queen';
  emoji: string;
  x: number; z: number; heading: number;
  /**
   * Its chain (item 1 of 2026-12-11 «житель — одна задача»): its own story (`tale`, src/game/own-tale.ts) where its first
   * question stood, the deeds of the world as they were; the fox and the mushroom king hide their part in the world after
   * it (`part`, ./parts.ts).
   */
  steps: readonly Step[];
  /** Its first words when they are not its greeting `<id>_hi`: the queen's ask for her game. */
  hi?: SpokenKey;
  /** Its games again (CharacterDef.plays): the questions its chain asked before. */
  plays: readonly Step[];
  /** The chain before its story left it, and the stars the story paid (CharacterDef.was, A3c; ../../game/own-tale.ts `lighten`). */
  was?: readonly Step[]; taleStars?: number;
  shard: string;          // colour of the crystal shard this character guards
}

/**
 * World 1, the Fairy Kingdom: five characters, one story each and the deeds of the world, one shard of the Crystal of Light per character; the
 * fox and the mushroom king hide theirs in the world after their tasks and say where (WORLD-08: the step `part`).
 * The shared code sees them only as the world's `characters` (src/game/world.ts, CharacterDef).
 */
export const QUESTS: QuestDef[] = lighten([
  { id: 'unicorn', emoji: '🦄', x: 5.2, z: -11.5, heading: -2.2, steps: ['butterflies', 'tale'], plays: ['add', 'compare'], shard: '#ffe066' },
  { id: 'fox', emoji: '🦊', x: -13.5, z: 9.5, heading: 1.2, steps: ['tale', 'part'], plays: ['pattern', 'odd', 'pairs'], shard: '#ff9a5c' },
  { id: 'mushking', emoji: '🍄', x: -17.5, z: -22, heading: 0.9, steps: ['tale', 'part'], plays: ['count', 'sub', 'order'], shard: '#7be08a' },
  { id: 'deer', emoji: '🦌', x: 29, z: 7, heading: -1.9, steps: ['stars', 'tale'], plays: ['sort', 'compose'], shard: '#6fc8ff' },
  { id: 'queen', emoji: '👑', x: -7.2, z: -46.5, heading: 0.1, steps: ['hide'], plays: ['simon', 'compare', 'sub'], shard: '#c79bff',
    // her hide-and-seek in place of her story (the customer's word of 2026-12-22: «Королева без примера»): by hand, for `lighten`
    // takes a story out from beside a deed, and here the deed takes its place - 3 stars of the step and these 6 are the 9 it paid
    hi: 'queen_hide_ask', was: ['tale'], taleStars: 6 },
]);
/**
 * The chains before item 1 (src/game/chains.ts): a save begun under them is moved once as she enters the world. `asked`
 * - the indices of the questions the story took the place of.
 */
export const OLD_STEPS: Readonly<Record<QuestDef['id'], OldChain>> = {
  unicorn: { steps: ['butterflies', 'add', 'compare'], asked: [1, 2] },
  fox: { steps: ['pattern', 'odd', 'pairs', 'part'], asked: [0, 1, 2] },
  mushking: { steps: ['count', 'sub', 'order', 'part'], asked: [0, 1, 2] },
  deer: { steps: ['stars', 'sort', 'compose'], asked: [1, 2] },
  queen: { steps: ['simon', 'compare', 'sub'], asked: [0, 1, 2] },
};
export const SHRINE = { x: 22.5, z: -8 };

/** The chain of `q` is finished - its shard is in: every step of it done (the world's part of the save). */
export const chainDone = (ws: { quests: Record<string, number> }, q: Pick<QuestDef, 'id' | 'steps'>) => (ws.quests[q.id] ?? 0) >= q.steps.length;
