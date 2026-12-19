import type { Save } from '../core/save';
import { seasonStale } from './season';

/**
 * The parent's «Пора року» applies at once (the customer's word of 2026-12-19: «чтобы изменения применялись сразу»):
 * as their section is closed, the place played is built anew where she stands when it would show another season now
 * (src/game/travel.ts `again`, handed in by src/game/start.ts; the closed frame of a change of world). Not in the middle of a scene or of a change:
 * then it waits until the game is calm again. «Час доби» needs nothing of this: the loop reads it every frame.
 */

/** What to do about the season of the place played: nothing, build it anew now, or wait for a calm moment. */
export type SeasonApply = 'no' | 'now' | 'wait';
export function seasonApplyDue(o: { stale: boolean; travelling: boolean; busy: boolean; paused: boolean }): SeasonApply {
  if (!o.stale) return 'no';
  return o.travelling || o.busy || o.paused ? 'wait' : 'now';
}

/** ms between two looks for a calm moment, and how long it is waited for (a scene that does not end: the next launch shows it). */
export const APPLY_POLL_MS = 500, APPLY_WAIT_MS = 120000;

/** Called as the book or the parents' section is closed (src/game/start.ts): builds the place anew if its season changed. */
export function applySeasonLater(g: { busy: boolean; paused: boolean }, save: Pick<Save, 'season'>, travel: { again(): Promise<boolean>; active(): boolean }): void {
  const until = Date.now() + APPLY_WAIT_MS;
  const look = () => {
    const due = seasonApplyDue({ stale: seasonStale(save), travelling: travel.active(), busy: g.busy, paused: g.paused });
    if (due === 'now') void travel.again();
    else if (due === 'wait' && Date.now() < until) setTimeout(look, APPLY_POLL_MS);
  };
  look();
}
