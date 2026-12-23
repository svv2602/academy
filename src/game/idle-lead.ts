/**
 * The nudge after a stand-still (the lead of the first minutes, 2026-12-15): she has stood on a calm screen for IDLE_FIRST
 * s - no card, no task, no scene, no word of the cat sounding - and the cat says where to go (the line of the goal
 * the sparkles lead to now) and the sparkles show the way; once more IDLE_SECOND s after the first, then nothing until she
 * moves. The same in every place where something must be done next - a world before and after its final, the first morning at
 * home and on the glade, the Great Tree (the customer's word of 2026-12-22) -; where nothing must, silence. Never a penalty or a clock on an answer: it is only a word and a trail. The rule is pure and tested apart.
 */
import type { SpokenKey } from '../ui/strings';
import { wayOnOf, type WayOn } from './arch';
import type { Game } from './context';
import { EXPLORE_WORDS } from './explore-lead';
import { calmScreen } from './say-later';
import { guideState } from './guide-rule';

/** Off under ?debug (src/game/debug.ts, as the guard of the offers): a walkthrough stands still on purpose; `__game.idle.on()` turns it on. `skip` - s of standing the walkthrough adds at once; `said` - the words chosen so far. */
export const idleLead = { on: true, skip: 0, said: [] as string[] };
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

/** What the nudge reads of the game to choose its word (`idleWord`). */
export interface IdleSight {
  /** The place's own word (WorldFrame.nudge: the hub, «Моя галявина», a resident's game under way): null - it stays silent; undefined - it has none. */
  own?: SpokenKey | 'sparkles' | null;
  /** The world has residents; one of them has a step left. */
  friends: boolean;
  friendLeft: boolean;
  final: boolean;
  /** A part of the artifact still lies in the world. */
  partLeft: boolean;
  /** The sparkles lead to the easel, or by the lead after the final (./explore-lead.ts) - not to the world's own goal. */
  toEasel: boolean;
  byLead: boolean;
  /** The way on after this world (./arch.ts). */
  arch: WayOn | null;
  /** The world's own word of where she stopped (WorldDef.left): the Great Tree calls. */
  left: SpokenKey | null;
}

/**
 * The word of the nudge: what the sparkles lead to now, in a line that is recorded already. 'sparkles' - the way is a must but
 * no line fits it: the trail alone; null - nothing she must do (an errand, a game of her own): silence.
 */
export function idleWord(s: IdleSight): SpokenKey | 'sparkles' | null {
  if (s.own !== undefined) return s.own;
  if (s.friendLeft) return 'go_next';
  if (!s.friends) return null;
  if (!s.final) return s.partLeft || s.toEasel ? 'sparkles' : 'left_before_final';
  if (s.arch === 'picture' && (s.byLead || s.toEasel)) return EXPLORE_WORDS.picture;
  if (s.arch === 'woke' && s.byLead) return EXPLORE_WORDS.woke;
  // the feast at the Tree: the world's own word of it, or the trail alone
  if (s.arch === 'tree' && s.byLead) return s.left ?? 'sparkles';
  return s.left;
}

/**
 * The nudge in the game's frame (./loop.ts): `to` is where the sparkles lead now (null - nowhere, nothing to say), `byLead` -
 * by the lead after the final, `own` - the place's own word. The word is said at the next calm moment, and the sparkles show
 * the whole way for a while (the same as a tap on the cat).
 */
export function createIdleLead(g: Game): (dt: number, canMove: boolean, to: { x: number; z: number } | null, o?: { byLead?: boolean; own?: () => SpokenKey | 'sparkles' | null | undefined }) => void {
  const s = fresh();
  let x = NaN, z = NaN;
  return (dt, canMove, to, o = {}) => {
    const p = g.hero.root.position, moved = !(Math.hypot(p.x - x, p.z - z) < MOVED_M);
    x = p.x; z = p.z;
    if (!idleLead.on) return;
    if (idleLead.skip > 0) { s.idle += idleLead.skip; idleLead.skip = 0; }
    const calm = !!to && g.started() && calmScreen(g, canMove);
    if (!idleStep(s, dt, calm, moved)) return;
    const chars = g.world.characters ?? [], easel = g.easel.goal();
    const word = idleWord({
      own: o.own?.(), friends: chars.length > 0, friendLeft: chars.some((c) => (g.ws.quests[c.id] ?? 0) < c.steps.length),
      final: g.ws.final === true, partLeft: g.world.partLeft?.() === true,
      toEasel: !!easel && !!to && Math.hypot(easel.x - to.x, easel.z - to.z) < 0.5, byLead: o.byLead === true,
      arch: wayOnOf(g.save, g.worldId), left: g.world.left?.(g.ws, g.save, 'tap') ?? null,
    });
    if (word === null) return;
    idleLead.said.push(word);
    if (word === 'sparkles') { guideState.ask(); return; }
    g.speech.later(word, 0, { life: 8, then: (said) => { if (said) guideState.ask(); } });
  };
}
