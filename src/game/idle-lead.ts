/**
 * The nudge after a stand-still (the lead of the first minutes, 2026-12-15): she has stood on a calm screen for IDLE_FIRST
 * s - no card, no task, no scene, no word of the cat sounding - and the cat says where to go (the line of the goal
 * the sparkles lead to now) and the sparkles show the way; once more IDLE_SECOND s after the first, then nothing until she
 * moves. Never a penalty or a clock on an answer: it is only a word and a trail. The rule is pure and tested apart.
 */
import type { Game } from './context';
import { calmScreen } from './say-later';
import { exploreLeadOf } from './explore-lead';
import { guideState } from './guide-rule';

/** Off under ?debug (src/game/debug.ts, as the guard of the offers): a walkthrough stands still on purpose; `__game.idle.on()` turns it on. */
export const idleLead = { on: true };
export const IDLE_FIRST = 20;
export const IDLE_SECOND = 40;
/** A step shorter than this (m a frame) is no step: standing in the wind. */
export const MOVED_M = 0.02;

export interface IdleState { idle: number; said: number }
export const fresh = (): IdleState => ({ idle: 0, said: 0 });

/**
 * One frame: `calm` - the screen is hers, `moved` - she stepped. Returns whether the cat speaks now. A step or a screen that
 * is not hers starts the count again (and the two nudges come again after the next stand-still).
 */
export function idleStep(s: IdleState, dt: number, calm: boolean, moved: boolean): boolean {
  if (moved || !calm) { s.idle = 0; s.said = 0; return false; }
  s.idle += dt;
  const due = s.said === 0 ? IDLE_FIRST : s.said === 1 ? IDLE_SECOND : Infinity;
  if (s.idle < due) return false;
  s.idle = 0; s.said++;
  return true;
}

/**
 * The nudge in the game's frame (./loop.ts): `to` is where the sparkles lead now (null - nowhere, nothing to say). The
 * word is the one of the goal she was led to - the explorer's pick, else the cat's «go on» - said at the next calm moment,
 * and the sparkles show the whole way for a while (the same as a tap on the cat).
 */
export function createIdleLead(g: Game): (dt: number, canMove: boolean, to: unknown) => void {
  const s = fresh();
  let x = NaN, z = NaN;
  return (dt, canMove, to) => {
    const p = g.hero.root.position, moved = !(Math.hypot(p.x - x, p.z - z) < MOVED_M);
    x = p.x; z = p.z;
    if (!idleLead.on) return;
    const calm = !!to && g.started() && calmScreen(g, canMove);
    if (!idleStep(s, dt, calm, moved)) return;
    // «go on to a new friend» only while a friend is left to meet; with every shard back and no other goal: nothing
    const friendLeft = (g.world.characters ?? []).some((c) => (g.ws.quests[c.id] ?? 0) < c.steps.length);
    const key = exploreLeadOf(g)?.goalLine() ?? (friendLeft ? 'go_next' : null);
    if (!key) return;
    g.speech.later(key, 0, { life: 8, then: (said) => { if (said) guideState.ask(); } });
  };
}
