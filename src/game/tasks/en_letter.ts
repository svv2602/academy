/**
 * "The first letter" (Season 2, step 3, part A; LEARN-35, docs/18-season-2-step3.md; the customer's 6а of 2026-12-02):
 * a picture, the voice of the book says "What letter?" and the word; she picks the letter the word begins with - of two on
 * level 1 of `en_read`, of three on level 2. The letter is shown as a capital and a small one ("Oo"). Right: "O — owl!".
 * The first two rungs of reading in English, before a written word (LEARN-36); the book plays the same game, with no
 * stars and no skill (PLAY-32).
 * Only the words whose first letter sounds as it is written (wordbook §3.4): not one, two, hedgehog, sheep, shell, ice
 * cream. The other letters are the first letters of other such words; no two letters on the panel sound alike (c / k).
 */
import { pick, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import { LETTER_WORDS } from '../../s2/read-words';
import type { EnSpec, Hint, TaskModel } from './types';

/** The words of the game, each with its picture, whose first letter is heard as written (src/s2/read-words.ts). */
export { LETTER_WORDS };
export type LetterWord = (typeof LETTER_WORDS)[number];
/** Letters too alike to the ear to stand side by side. */
const ALIKE: readonly (readonly [string, string])[] = [['C', 'K']];
const alike = (a: string, b: string) => ALIKE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

/** How many letters to choose from on `level` of `en_read`. */
export const lettersAt = (level: number) => (level <= 1 ? 2 : 3);
export const firstLetter = (w: LetterWord) => w[0].toUpperCase();
/** The clip said after the right letter. */
export const letterClip = (w: LetterWord) => `wb_lw_${w}`;

export interface EnLetterBody { word: LetterWord; letters: string[]; answer: number }
export type EnLetterSpec = EnSpec<'en_letter', EnLetterBody>;

const HINT: Hint = { rungs: [
  { key: null, steps: [{ do: 'replay' }] },
  { key: null, steps: [{ do: 'showWord' }] },
  { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] },
] };

/** The task of the word `word` on `level`: the other letters and their order from `rng`. */
export function enLetterExample(level: number, word: LetterWord, rng: Rng): EnLetterSpec {
  const right = firstLetter(word);
  const pool = [...new Set(LETTER_WORDS.map(firstLetter))].filter((l) => l !== right);
  // no two letters on the panel alike to the ear: neither with the right one nor with each other
  const chosen = [right];
  for (const l of shuffle(pool, rng)) {
    if (chosen.length === lettersAt(level)) break;
    if (!chosen.some((c) => alike(c, l))) chosen.push(l);
  }
  const letters = shuffle(chosen, rng);
  return {
    type: 'en_letter', level, prompt: null, screen: { key: 'q_en_letter', en: ['wb_letter', `wb_w_${word}`] }, hint: HINT,
    body: { word, letters, answer: letters.indexOf(right) },
  };
}

export function generate(level: number, rng: Rng): EnLetterSpec {
  return enLetterExample(level, pick(LETTER_WORDS, rng), rng);
}

export const en_letter: TaskModel<EnLetterSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, i) => (i === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
