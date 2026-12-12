import type { TaskHooks } from '../../game/taskviews/panel';
import type { SpokenKey } from '../../ui/strings';

/**
 * The hooks of a deed of the reserve with the cat's own hints of the deed (docs/worlds/world-6-lines.md «Дела в мире»,
 * `reserve_<deed>_hint_*`) in place of the shared ones, one a rung in their order, the last kept for the rungs after it
 * (as the Sky Islands' route, ../sky/ship.ts ROUTE_HINTS). The shared hint's act (a pulse, a glow) is the task's own and
 * stays.
 */
export function ownHints(hooks: TaskHooks, keys: readonly SpokenKey[]): TaskHooks {
  let rung = 0;
  return { ...hooks, hint: () => hooks.hint(keys[Math.min(rung++, keys.length - 1)]) };
}

/**
 * The cat's words of the magic of the feathers given back (WORLD-09): at the first, the third and the fifth. Each is about
 * something that lasts - the birds are back, the fan waits on the roof - so it is not let go after a wait (VOICE-17).
 */
export const MAGIC_WORDS: readonly (readonly [number, SpokenKey])[] = [[1, 'reserve_magic_1'], [3, 'reserve_magic_3'], [5, 'reserve_magic_5']];

/**
 * The words of the magic due when the feathers given back grow from `said` to `given`, in order: every step passed is
 * spoken, even when two feathers come back in one frame.
 */
export function magicWords(said: number, given: number): SpokenKey[] {
  return MAGIC_WORDS.filter(([n]) => said < n && n <= given).map(([, k]) => k);
}
