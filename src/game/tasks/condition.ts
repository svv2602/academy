/**
 * The condition of a task, read and not said (the customer's «делаем, старые удаляем» of 2026-12-11, answering «вместо
 * цитирования условия задания, они говорят только общую фразу типа "Реши задачу" и условие пишется текстом»): who gives
 * the task says a general line (src/game/speech.ts `task`), the condition stands written on the panel, its numbers in
 * digits. A task in the world has no panel: its condition is shown in the bubble.
 */
import { t, tf, type Key } from '../../ui/strings';
import type { Cond } from './types';

/**
 * A question of a task (`t_*`): read, never said. The star search (`t_stars`, `t_stars_back`) is no question of a
 * task but a line of the search, said as ever.
 */
export const isQuestion = (key: string): boolean => key.startsWith('t_') && !key.startsWith('t_stars');

/** The text of the condition: the very example's (`cond`, with its numbers) when the task has one, else its question. */
export const conditionText = (prompt: Key, cond?: Cond): string => (cond ? tf(cond.key, cond.vars ?? {}) : t(prompt));

/** The types whose panel shows no line of condition: the text to read is the task itself (a funny word problem). */
export const NO_CONDITION: readonly string[] = ['riddle'];

/**
 * The words of a condition (LEARN-15: time to read it, `READ_MS` each): every piece between spaces, a number one word,
 * a sign alone («+», «−», «=») none.
 */
export const wordsOf = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** ms of reading one word of a condition: a first-former reads 30-40 words a minute, ~1.5-2 s a word (the plan of 2026-12-11). */
export const READ_MS = 1500;

/**
 * The words of a condition «Підкажи» lights (the plan of 2026-12-11): what the question turns on - how many together,
 * left, before, after, more, less, the odd one, what comes next, what is missing.
 */
export const KEY_WORDS: readonly string[] = [
  'разом', 'всього', 'залишилось', 'забрали', 'втік', 'перед', 'після', 'більше', 'менше', 'зайве', 'далі', 'не вистачає',
  'сховалося', 'найменшого', 'довша', 'знак', 'однакові', 'кольором', 'формою', 'метрів', 'літрів', 'кілограмів',
];

/** One piece of a condition as «Підкажи» shows it: `lit` - a number, a sign of an action or a key word. */
export interface CondPiece { text: string; lit: boolean }

/** The condition cut into pieces, the numbers, the signs of the actions and the key words lit. */
export function litPieces(text: string): CondPiece[] {
  const words = [...KEY_WORDS].sort((a, b) => b.length - a.length).map((w) => w.replace(/\s+/g, '\\s+'));
  const re = new RegExp(`(\\d+|[+−=<>]|(?<![\\p{L}])(?:${words.join('|')})(?![\\p{L}]))`, 'giu');
  const out: CondPiece[] = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > at) out.push({ text: text.slice(at, m.index), lit: false });
    out.push({ text: m[0], lit: true });
    at = m.index! + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), lit: false });
  return out;
}
