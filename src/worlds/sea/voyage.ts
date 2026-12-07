/**
 * Pantsyr's voyage at the captain's porthole (a story of a deed, the customer's «я думаю ей понравится - давай делаем все
 * по очереди», its texts and limit «тексты ок, предел 13», 2026-12-07): the old turtle knows every plank of his ship and
 * never saw what a voyage looks like from a cabin. The rule and the places, pure (the scene: ./voyage-play.ts).
 *
 * Due once his chain is done and his pearl back (the hold open, ./hold.ts), until the voyage is played. Before him, out of
 * his talk's reach, the action button: his wish; the heroine and he in the hold at its big porthole; she picks what he
 * sees first - Iskorka's far lighthouse or Bulk's bubbles - and knocks on the glass, the sign to the friends; the second
 * act at her second knock; then, unasked, Kleshnya with seaweed on his head, «a sea monster»; he gives her his seat and
 * the three wave in the window together. No task, no timer, no stars, no skill, nothing to get wrong. Left the hold or
 * the porthole before the end, or ✕ on the card - it starts over.
 *
 * Kept: the world's mark `voyage` (src/game/marks.ts): the order of the two acts she chose, the day.
 */
import { HOLD } from './layout';

/** The acts she picks from, in the card's order: Iskorka's lighthouse, Bulk's bubbles. */
export const ACTS = ['light', 'bubbles'] as const;
export type Act = (typeof ACTS)[number];
/** The world's mark of the voyage. */
export const VOYAGE_MARK = 'voyage';
/** The value of the mark: the acts in the order she gave them. */
export const voyageValue = (order: readonly Act[]): string => order.join(',');

/** Where Pantsyr lives and which way he looks (./index.ts FRIENDS: the ship's zone + (-2, 4), 2.6) - the test compares. */
export const PANTSYR_HEADING = 2.6;
/** His talk's reach (src/game/talk-spot.ts, 3 m): the button of the voyage is further, so his replays stay his. */
export const TALK_R = 3;
/** m from him, behind him (the side of the way from the square): the action button «🪟 До ілюмінатора», its reach. */
export const INVITE_OFF = 5, INVITE_R = 1.6;
export function inviteAt(home: { x: number; z: number }): { x: number; z: number } {
  const a = PANTSYR_HEADING + Math.PI;
  return { x: home.x + Math.sin(a) * INVITE_OFF, z: home.z + Math.cos(a) * INVITE_OFF };
}

/** The captain's porthole in the middle of the hold's back wall: its middle (y over the floor) and its radius, m. */
export const PORTHOLE = { x: HOLD.x, y: 1.6, z: HOLD.z - HOLD.half, r: 0.55 } as const;
/**
 * Where she stands at it (to its right, out of the reach of the chest's button: a card goes while a button shows), and he
 * (to its left, low, between it and the chest); the camera between them sees through it.
 */
export const SEAT = { x: HOLD.x + 1.15, z: HOLD.z - HOLD.half + 1.5 } as const;
export const HIS_SEAT = { x: HOLD.x - 0.95, z: HOLD.z - HOLD.half + 0.95 } as const;
/** Where he steps back to when he gives her his seat. */
export const ASIDE = { x: HOLD.x - 0.9, z: HOLD.z - HOLD.half + 2.0 } as const;
/** The camera of the scene: m behind the porthole's middle, its pitch down. */
export const VIEW_DIST = 3.3, VIEW_PITCH = 0.12;
/** Where the cat sits in the scene: behind her, out of the camera's line to the porthole. */
export const CAT_SEAT = { x: HOLD.x + 1.9, z: HOLD.z - HOLD.half + 2.6 } as const;
/** m beyond the glass the friends swim across; from and to (x off the porthole's middle). */
export const OUT = 1.6, FROM_X = -3.2, TO_X = 3.2;
/** s of game time: a swim from the side to the middle, and away. */
export const SWIM_S = 2.2;
/** s of game time: the glass glows if no knock comes by then; the three wave in the window at the end. */
export const GLOW_S = 6, WAVE_S = 3;
/** m from the porthole: further than this (or out of the hold) before the end - it starts over. */
export const GIVE_UP = 5;
/** m from his home: walked further than this before the hold - it starts over. */
export const GIVE_UP_OUT = 14;

/** The steps of the scene. */
export type Phase = 'idle' | 'ask' | 'in' | 'pick' | 'knock' | 'act' | 'monster' | 'turn' | 'wave' | 'done';

type MarkOf = (key: string) => { v: string; day: string } | null;
/** The order she chose, if the voyage is played (a damaged mark - none). */
export function voyageOf(markOf: MarkOf): Act[] | null {
  const m = markOf(VOYAGE_MARK);
  if (!m) return null;
  const order = m.v.split(',');
  return order.length === ACTS.length && ACTS.every((a) => order.includes(a)) ? (order as Act[]) : null;
}
/** The scene is due: his chain done, the hold open, the voyage not played yet. */
export const voyageDue = (chainDone: boolean, holdOpen: boolean, markOf: MarkOf): boolean => chainDone && holdOpen && !voyageOf(markOf);
/** The phases played in the hold. */
const INSIDE: readonly Phase[] = ['in', 'pick', 'knock', 'act', 'monster', 'turn', 'wave'];
/**
 * She gave it up: before the hold walked far from him, or in the hold left it or the porthole. `in` - she is in the hold.
 * The fade into the hold (`in`) is not judged: she is moved there in it.
 */
export function givenUp(phase: Phase, at: { x: number; z: number }, inside: boolean, home: { x: number; z: number }): boolean {
  if (phase === 'ask') return Math.hypot(at.x - home.x, at.z - home.z) > GIVE_UP_OUT;
  if (phase === 'in' || !INSIDE.includes(phase)) return false;
  return !inside || Math.hypot(at.x - PORTHOLE.x, at.z - PORTHOLE.z) > GIVE_UP;
}
