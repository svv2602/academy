/**
 * The steps of Pip's request made of the world's own (Season 2, step 3, part B: WORLD-27; plan §2): in the worlds 3-5 his
 * "listen and touch" names a thing of the world and the sign to read is the world's (part A's signs, ./tasks/tell.ts);
 * ./pip-world.ts shows them on the panel. The note of the sea is still the note of step 2 (no bottle post written yet).
 */
import type { Rng } from '../core/rng';
import { pick } from '../core/util';
import type { WordId } from '../s2/types';
import type { TaskSpec } from './tasks';
import { enTapExample } from './tasks/en_tap';
import { tellExample, tellsFor } from './tasks/tell';

/** The things of each world of the worlds 3-5 his "listen and touch" names (plan §2), words of the book. */
export const WORLD_WORDS: Readonly<Record<string, readonly WordId[]>> = {
  sea: ['fish', 'crab', 'shell'], sweet: ['cake', 'sweet', 'ice_cream'], sky: ['cloud', 'rainbow', 'star', 'sun'],
};
/**
 * A step of his request made of the world's own (the worlds 3-5): "listen and touch" a thing of `world`, its sign to read
 * (part A's signs of the world, src/game/tasks/tell.ts); null - the planner's task (the worlds 1-2, the other steps, a
 * world with no sign of the level).
 */
export function worldStep(type: string, level: number, world: string, rng: Rng): TaskSpec | null {
  const words = WORLD_WORDS[world];
  if (!words) return null;
  if (type === 'en_tap') return enTapExample(level, pick(words, rng), rng);
  if (type === 'tell') { const ids = tellsFor(level, world); return ids.length ? tellExample(level, pick(ids, rng), rng) : null; }
  return null;
}

