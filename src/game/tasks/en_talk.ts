/**
 * Answer the guest (Season 2, step 3, part A; LEARN-37, docs/18-season-2-step3.md): the one who asks - Pip, or his
 * grandfather (part B) - asks in English with his own clip; the panel shows what the question is about and two answers
 * (levels 1-3 of `en_phrases`) or three (4-5): a picture and its English words, each with a button to hear it - the book's
 * Isabella reads it (the customer's 5б of 2026-12-02). A tap on an answer is the choice.
 * The pairs are about what is seen, one answer right; no question asks her name (it is never said or written).
 * Given where someone is there to ask in English: Pip's and the grandfather's scenes (part B), and Pip's golden star.
 * Never in a resident's replay: the residents speak Ukrainian.
 */
import { pick, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { WordId } from '../../s2/types';
import type { EnSpec, Hint, TaskModel } from './types';

/** Who asks: his voice says the question. */
export type Asker = 'pip' | 'grandpa';
/** What an answer means, for rung 2 of the hint: 👍 / 👎, the dots of a number, or nothing. */
export type Means = 'yes' | 'no' | { n: number } | null;
/** One answer: its clip (read by the book's voice), and what it means. */
export interface TalkAnswer { clip: string; means: Means }
/**
 * A pair: who asks and his clip, what it is about (a picture of a word, or a number of stars), the right answer and the
 * wrong ones (at least two: three answers from level 4), and the lowest level of `en_phrases` it is asked on.
 */
export interface TalkPair { asker: Asker; q: string; about: { word: WordId; n?: number } | null; right: TalkAnswer; wrong: readonly TalkAnswer[]; level: number }

const a = (clip: string, means: Means = null): TalkAnswer => ({ clip, means });
/**
 * Pip's pairs (his questions, Isabella until Zephyr records them). The grandfather's pairs come with his voice (part B,
 * WORLD-28): they are added here by `asker: 'grandpa'`.
 */
export const TALK: Readonly<Record<string, TalkPair>> = {
  hello: { asker: 'pip', q: 'talk_hello', about: null, right: a('wb_w_hello'), wrong: [a('wb_p_goodbye'), a('ans_good_night')], level: 1 },
  bye: { asker: 'pip', q: 'talk_bye', about: null, right: a('wb_p_goodbye'), wrong: [a('wb_w_hello'), a('ans_cake')], level: 1 },
  thanks: { asker: 'pip', q: 'talk_thanks', about: null, right: a('ans_welcome'), wrong: [a('ans_good_night'), a('ans_fish')], level: 2 },
  fine: { asker: 'pip', q: 'talk_fine', about: null, right: a('ans_fine'), wrong: [a('ans_good_night'), a('ans_cake')], level: 2 },
  fish_yes: { asker: 'pip', q: 'talk_fish', about: { word: 'fish' }, right: a('ans_yes_is', 'yes'), wrong: [a('ans_no_isnt', 'no'), a('ans_star')], level: 3 },
  fish_no: { asker: 'pip', q: 'talk_fish', about: { word: 'crab' }, right: a('ans_no_isnt', 'no'), wrong: [a('ans_yes_is', 'yes'), a('ans_cake')], level: 3 },
  sun: { asker: 'pip', q: 'talk_sun', about: { word: 'sun' }, right: a('wb_p_yellow'), wrong: [a('wb_p_blue'), a('wb_p_pink')], level: 4 },
  many_stars: { asker: 'pip', q: 'talk_stars', about: { word: 'star', n: 3 }, right: a('wb_w_three', { n: 3 }), wrong: [a('wb_w_five', { n: 5 }), a('wb_w_two', { n: 2 })], level: 4 },
  // the grandfather's (part B, WORLD-28, plan §3.4): George asks
  gp_how: { asker: 'grandpa', q: 'talk_how', about: null, right: a('ans_fine'), wrong: [a('ans_cake'), a('ans_five')], level: 1 },
  gp_help: { asker: 'grandpa', q: 'talk_help', about: null, right: a('ans_yes_can', 'yes'), wrong: [a('ans_good_night'), a('ans_star')], level: 1 },
  gp_sea: { asker: 'grandpa', q: 'talk_sea', about: { word: 'fish' }, right: a('ans_yes_do', 'yes'), wrong: [a('ans_five'), a('ans_cake')], level: 2 },
  gp_ready: { asker: 'grandpa', q: 'talk_ready', about: null, right: a('ans_yes_am', 'yes'), wrong: [a('ans_blue'), a('ans_good_night')], level: 2 },
  gp_cap: { asker: 'grandpa', q: 'talk_cap', about: null, right: a('ans_blue'), wrong: [a('ans_fish'), a('ans_star')], level: 3 },
};
export type TalkId = keyof typeof TALK;

/** How many answers on `level` of `en_phrases`. */
export const answersAt = (level: number) => (level <= 3 ? 2 : 3);

export interface EnTalkBody {
  pair: TalkId;
  asker: Asker;
  about: TalkPair['about'];
  /** The answers in their order on the panel. */
  options: TalkAnswer[];
  answer: number;
}
export type EnTalkSpec = EnSpec<'en_talk', EnTalkBody>;

const HINT: Hint = { rungs: [
  { key: null, steps: [{ do: 'replay' }] },
  { key: null, steps: [{ do: 'markAbout' }] },
  { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] },
] };

/** The task of the pair `id` on `level`: which wrong answers and their order from `rng`. */
export function enTalkExample(level: number, id: TalkId, rng: Rng): EnTalkSpec {
  const p = TALK[id];
  const options = shuffle([p.right, ...shuffle([...p.wrong], rng).slice(0, answersAt(level) - 1)], rng);
  return {
    type: 'en_talk', level, prompt: null, screen: { key: 'q_en_talk', en: [p.q] }, hint: HINT,
    body: { pair: id, asker: p.asker, about: p.about, options, answer: options.indexOf(p.right) },
  };
}

/** The pairs `asker` asks on `level`: those of it and below. */
export const pairsFor = (level: number, asker: Asker = 'pip'): TalkId[] =>
  Object.keys(TALK).filter((id) => TALK[id].asker === asker && TALK[id].level <= Math.max(1, level));

export function generate(level: number, rng: Rng): EnTalkSpec {
  return enTalkExample(level, pick(pairsFor(level), rng), rng);
}

export const en_talk: TaskModel<EnTalkSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, i) => (i === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
