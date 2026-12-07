/**
 * When the cat's sparkles show (src/game/guide.ts): the same in every world and the hub (the customer's «ок» of
 * 2026-12-07 ≈20:38, GUIDE in src/core/tuning.ts) - a new goal shown and faded, then nothing while she makes progress, a
 * short flash after a long while with none; the help asked by a tap on the cat and the parent's choice over it. Pure: no
 * Three.js, no page.
 */
import type { HintsChoice, Save, WorldState } from '../core/save';
import { GUIDE } from '../core/tuning';

/** The parent's choice (Save.hints, the parents' section): as the game has it, always, or only when asked by a tap on the cat. */
export type { HintsChoice };
/** What the guide draws: the beam and the whole trail, a short flash towards the goal, or nothing. */
export type GuideShow = 'trail' | 'flash' | null;
/** What the guide draws and how strongly (`a`: 1 whole, falling to 0 as it fades out). */
export interface GuideNow { show: GuideShow; a: number }

/** 1 while `t` is short of the last `fade` seconds of `len`, then down to 0 at `len`. */
const fadeOut = (t: number, len: number, fade: number) => Math.max(0, Math.min(1, (len - t) / fade));

/**
 * What shows now: `fresh` - seconds of game time since the goal became new (Infinity - long ago), `quiet` - seconds with
 * no progress, `asked` - seconds since a tap on the cat asked for the way (null - not asked), `choice` - the parent's.
 */
export function guideShows(fresh: number, quiet: number, asked: number | null, choice: HintsChoice = 'world'): GuideNow {
  if (choice === 'always') return { show: 'trail', a: 1 };
  if (asked !== null && asked >= 0 && asked < GUIDE.askedS) return { show: 'trail', a: fadeOut(asked, GUIDE.askedS, GUIDE.fadeS) };
  if (choice === 'asked') return { show: null, a: 0 };
  if (fresh >= 0 && fresh < GUIDE.goalS) return { show: 'trail', a: fadeOut(fresh, GUIDE.goalS, GUIDE.fadeS) };
  if (quiet >= GUIDE.idleS) {
    const t = (quiet - GUIDE.idleS) % GUIDE.flashEveryS;
    if (t < GUIDE.flashS) return { show: 'flash', a: fadeOut(t, GUIDE.flashS, GUIDE.flashS / 3) };
  }
  return { show: null, a: 0 };
}

/** Whether the goal `to` is a new one after the goal of the frame before, `was` (none before - new). */
export const goalIsNew = (was: { x: number; z: number } | null, to: { x: number; z: number }): boolean =>
  !was || Math.hypot(to.x - was.x, to.z - was.z) > GUIDE.newGoalM;

/**
 * The progress of the game as one number that only grows while she plays on: the tasks of every skill recorded, the
 * steps of the chains of the world, its finds, its flags set (secrets, items done, scenes). Any change is progress.
 */
export function progressOf(save: Pick<Save, 'skills'>, ws: Pick<WorldState, 'quests' | 'flags'> & { found?: number[] }): number {
  let n = 0;
  for (const k of Object.values(save.skills)) n += k?.tasks ?? 0;
  for (const q of Object.values(ws.quests ?? {})) n += typeof q === 'number' ? q : 0;
  n += ws.found?.length ?? 0;
  for (const f of Object.values(ws.flags ?? {})) if (f === true) n++;
  return n;
}

/**
 * What the guide shows and why (?debug, the walkthrough): `show` now and how strongly (`a`), `fresh` - seconds since the
 * goal became new, `quiet` - seconds with no progress in this world, `asked` - a tap on the cat asked for the way
 * (`ask()`) and its time is not over, `choice` - the parent's. Here, not in ./guide.ts, so the heroine's taps and the
 * debug part read it without the guide's textures.
 */
export const guideState: { show: GuideShow; a: number; fresh: number; quiet: number; asked: boolean; choice: HintsChoice; ask(): void } = {
  show: null, a: 0, fresh: Infinity, quiet: 0, asked: false, choice: 'world',
  ask() { askedAt = -2; },
};
/** The time a tap on the cat asked for the way: -1 none, -2 asked and not yet seen by a frame. */
let askedAt = -1;
/** The time of the last ask, a fresh one stamped with `time` (the guide's frame). */
export function askedTime(time: number): number {
  if (askedAt === -2) askedAt = time;
  return askedAt;
}
