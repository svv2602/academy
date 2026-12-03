/**
 * Chirika's letter by a picture (PLAY-51; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»,
 * the lead's «да» of the same day: three islands in turn, a letter a day): the rule of it, without the world. Once her
 * chain is done, an envelope lies by the signpost at the crossing of the bridges; on it a picture of an island - the
 * windmills, the airship of the pier or the observatory's tower. She takes it, finds the bridge by the picture (the post
 * shows pictures, no words, while she carries it) and puts it into the mailbox of that island: its flag goes up and stays.
 * A free game: no skill, no stars for an answer, no mistakes - a wrong mailbox takes nothing.
 *
 * What is kept: a mark of the world for each island (`ws.marks`, PLAY-46, src/core/save.ts): `letter_<island>`, `v`
 * 'delivered', `day` - the day of its last letter. The next letter goes to the island that has had none, else to the one
 * whose last letter is the oldest (in the order of LETTER_ISLANDS when equal): the three in turn. One a day: a letter
 * delivered today - no envelope until tomorrow. The envelope taken and not delivered is not kept: it lies by the post again.
 */

/** The islands of the letters: the three the crossing has bridges to with a picture each (the dragon's has the cloud gap). */
export const LETTER_ISLANDS = ['mills', 'pier', 'observatory'] as const;
export type LetterIsland = (typeof LETTER_ISLANDS)[number];

/** The mark of an island's letter (ws.marks), and its value. */
export const letterMark = (island: LetterIsland) => `letter_${island}`;
export const DELIVERED = 'delivered';

/** A mark as the save keeps it (src/game/marks.ts of PLAY-46). */
export interface LetterMark { readonly v: string; readonly day: string }
/** The world's marks by key; a damaged one reads as none. */
export type MarkOf = (key: string) => LetterMark | null;

/** The day of the island's last letter, null - none yet (or a damaged mark). */
export function lastLetter(markOf: MarkOf, island: LetterIsland): string | null {
  const m = markOf(letterMark(island));
  return m && m.v === DELIVERED && typeof m.day === 'string' && m.day !== '' ? m.day : null;
}

/**
 * The island of today's letter: null - none today (her chain not done, or a letter delivered today). The island with
 * none yet first, else the one whose last letter is the oldest; equal - by LETTER_ISLANDS.
 */
export function letterDue(chainDone: boolean, markOf: MarkOf, today: string): LetterIsland | null {
  if (!chainDone) return null;
  const days = LETTER_ISLANDS.map((i) => lastLetter(markOf, i));
  if (days.includes(today)) return null;
  let best = 0;
  for (let k = 1; k < LETTER_ISLANDS.length; k++) {
    const a = days[best], b = days[k];
    if (a === null) break;
    if (b === null || b < a) best = k;
  }
  return LETTER_ISLANDS[best];
}

/**
 * The signpost at the crossing is shared (the lead's word of 2026-12-03): Pip's request and a scroll of the day set
 * their own post there, with words. The post of pictures stands only while she carries the letter and no task of a
 * signpost stands; else the words' post is there and the letter waits (the mailboxes still take it).
 */
export const picturePost = (carried: boolean, signpostTask: boolean): boolean => carried && !signpostTask;

/** A tap on the mailbox of `at` with the letter for `to`: delivered only at its own island. */
export const delivers = (carried: LetterIsland | null, at: LetterIsland): boolean => carried === at;
