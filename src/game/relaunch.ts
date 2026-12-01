/**
 * Whether the screen is free for a new version to come in (TECH-13, the customer's decision of 2026-12-02): a played
 * page that comes back from half an hour or more in the background reloads into a version that waited - only if that
 * breaks nothing on screen (src/core/update.ts `idle`). Free is the game's own calm moment, the one a stop point of
 * "Play" may come in at (src/game/stops.ts `mayStop`): no task, no scene or talk, no card, no open panel (the book,
 * the shop, the parents' section, the board, the cauldron, the easel) - and no offer of a break on screen, and the
 * picture not lost. The cat asleep after an accepted break is free too: nothing is played there, and it is the very
 * screen a child comes back to after a long break.
 */
import { mayStop, type StopHost } from './stops';

export interface RelaunchHost extends StopHost {
  readonly dark: boolean;
  started(): boolean;
}

/** Whether the element `id` of the page is on screen (it is there and not hidden). */
export type Shown = (id: string) => boolean;
const onPage: Shown = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };

export function freeScreen(g: RelaunchHost, shown: Shown = onPage): boolean {
  if (g.dark) return false;
  if (shown('sleep')) return true;
  return g.started() && !shown('breakCard') && mayStop(g, 'play');
}
