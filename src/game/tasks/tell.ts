/**
 * Read it to the guest (Season 2, step 3, part A; LEARN-38, docs/18-season-2-step3.md): Pip holds a sign in Ukrainian and
 * cannot read it. The cat asks her to read it and show him the picture (`q_tell`); she picks it of three (level 1 of
 * `read`) or four, and Pip says its word in English and thanks her: the Ukrainian read, the English heard.
 * The signs are a list (src/s2/tells.ts) by the level of `read`; the hint is the note's (LEARN-24): rung 1 the words of
 * the sign light one by one, nothing said; rung 2 "read it again, slowly" with its key words; rung 3 "look at what glows"
 * and the right picture pulses - the cat never reads a sign (a clip for every sign would be a recording for every text).
 * Recorded to `read`, noted for `en_words` as well (its level not moved).
 */
import { pick, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import { TELLS, TELL_IDS, type TellId } from '../../s2/tells';
import type { WordId } from '../../s2/types';
import type { Hint, Spec, TaskModel } from './types';

/** How many pictures on `level` of `read`. */
export const picturesAt = (level: number) => (level <= 1 ? 3 : 4);

export interface TellBody {
  /** A sign of the list (TellId), or a text of the day (a scroll: `scroll_<place>`). */
  id: TellId | `scroll_${string}`;
  uk: string; ru: string; key: readonly string[];
  /** The word Pip says once she has shown it; none for a scroll. */
  word?: WordId;
  /** The pictures in their order on the panel. */
  options: string[];
  answer: number;
  /** What Pip says: before (he asks what it says) and after the right picture (its word, his thanks); none for a scroll. */
  pip?: { ask: string; after: readonly string[] };
  /** The skill noted besides `read` (its level not moved): the English words; none for a scroll. */
  also: 'en_words' | null;
  /** How the text is drawn: Pip's sign (by default), or a scroll of the day (PLAY-42, src/game/scrolls.ts). */
  look?: 'scroll';
}
export type TellSpec = Spec<'tell', TellBody>;

const HINT: Hint = { rungs: [
  { key: null, steps: [{ do: 'readAlong' }] },
  { key: 'h2_note', steps: [{ do: 'slowly' }] },
  { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] },
] };

/** The signs for `level` of `read` (those of it and below; of a world, when one is named). */
export const tellsFor = (level: number, world?: string): TellId[] =>
  TELL_IDS.filter((id) => TELLS[id].level <= Math.max(1, level) && (!world || TELLS[id].world === world));

/** The task of the sign `id` on `level`: which wrong pictures and their order from `rng`. */
export function tellExample(level: number, id: TellId, rng: Rng): TellSpec {
  const d = TELLS[id];
  const options = shuffle([d.right, ...shuffle([...d.wrong], rng).slice(0, picturesAt(level) - 1)], rng);
  return {
    type: 'tell', level, prompt: 'q_tell', hint: HINT,
    body: {
      id, uk: d.uk, ru: d.ru, key: d.key, word: d.word, options, answer: options.indexOf(d.right),
      pip: { ask: 'pip_tell_ask', after: [`wb_p_${d.word}`, 'pip_tell_thanks'] }, also: 'en_words',
    },
  };
}

export function generate(level: number, rng: Rng): TellSpec {
  return tellExample(level, pick(tellsFor(level), rng), rng);
}

export const tell: TaskModel<TellSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, i) => (i === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
