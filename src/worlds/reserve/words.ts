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
