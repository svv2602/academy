/**
 * Chirika's own letter (a story of a deed, the customer's «я думаю ей понравится - давай делаем все по очереди», 2026-12-07):
 * the postwoman who knows everyone's address and never had a letter herself. The rule and the places, pure (the scene:
 * ./postcard-play.ts).
 *
 * Due once her chain is done, until the postcard is hers (her letters to the islands, PLAY-51 ./letter.ts, go on as
 * they were: this is a scene of its own, once in the game). By her, out of her talk's reach, the action button: her sadness; she picks a picture for the card
 * (any is right); on the envelope, in the place of an address, three signs - wings, a forked tail, a postbag; Chirika
 * opens her map and wonders who it is - a tap on the bag at her side, and after a breath, in another voice: «Мені?..»
 * She opens it, glad, and keeps it: a corner of the picture peeps out of her bag from then on. No task, no timer, no
 * stars, no skill, nothing to get wrong. Walked off before the bag - the scene waits from the start.
 *
 * Kept: the world's mark `postcard` (src/game/marks.ts): the picture she chose, the day.
 */
import { ISLANDS } from './layout';
import type { MarkOf } from './letter-rule';

/** The pictures of the card, in the card's order. */
export const PICTURES = ['sun', 'flower', 'heart'] as const;
export type Picture = (typeof PICTURES)[number];
export const isPicture = (v: unknown): v is Picture => (PICTURES as readonly unknown[]).includes(v);
/** The world's mark of her letter. */
export const POSTCARD_MARK = 'postcard';

/** Where Chirika sits on her mailbox and which way she looks (./index.ts FRIENDS: the mills' middle + (-3, 3), 4.4). */
export const CHIRIKA_AT = { x: ISLANDS.mills.x - 3, z: ISLANDS.mills.z + 3, heading: 4.4 } as const;
/** Her talk's reach (./index.ts talkSpot, 3 m): the button of the letter is further, so her replays stay hers. */
export const TALK_R = 3;
/** m from her, in front of her: where the action button «✉️ Лист для Цвіріньки» is, and its reach. */
export const POST_OFF = 5, POST_R = 1.6;
export const POST_AT = { x: CHIRIKA_AT.x + Math.sin(CHIRIKA_AT.heading) * POST_OFF, z: CHIRIKA_AT.z + Math.cos(CHIRIKA_AT.heading) * POST_OFF } as const;
/** m from her: walked further than this before the bag - the scene starts over. */
export const GIVE_UP = 14;
/** s of game time: the bag glows if not tapped by then; the breath before her «Мені?». */
export const GLOW_S = 6, BREATH_S = 1;

/** The steps of the scene. */
export type Phase = 'idle' | 'ask' | 'pick' | 'signs' | 'map' | 'bag' | 'mine' | 'open' | 'done';

/** The picture of her postcard, if she has it (a damaged mark - none). */
export function postcardOf(markOf: MarkOf): Picture | null {
  const m = markOf(POSTCARD_MARK);
  return m && isPicture(m.v) ? m.v : null;
}
/** The scene is due: her chain done, the postcard not hers yet. */
export const postcardDue = (chainDone: boolean, markOf: MarkOf): boolean => chainDone && !postcardOf(markOf);
/** Walked away before the bag was tapped: the scene starts over. */
export const givenUp = (phase: Phase, at: { x: number; z: number }): boolean =>
  ['ask', 'pick', 'signs', 'map', 'bag'].includes(phase) && Math.hypot(at.x - CHIRIKA_AT.x, at.z - CHIRIKA_AT.z) > GIVE_UP;
