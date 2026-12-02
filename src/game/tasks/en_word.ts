/**
 * A word under a picture (Season 2, step 3, part A; LEARN-36, docs/18-season-2-step3.md): reading in English, levels 3-5
 * of `en_read` (the first two are "the first letter", ./en_letter.ts):
 * - 3 `read`: a written word, three pictures of one kind - find its picture;
 * - 4 `name`: a picture, three written words of one kind - pick its word;
 * - 5 `build`: a picture and the tiles of the letters of its word and one more - put the word together in order; a wrong
 *   letter is a mistake at once, a tile used is no tap.
 * The word is not said before the answer (else it is a task for the ear); after the right answer the book says it. The
 * words are those read letter by letter, by level; the choices are of one kind (three animals, never an animal, a colour
 * and a thing: PROPOSAL §11).
 */
import { pick, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { WordId } from '../../s2/types';
import { EN_KINDS, type EnKind } from '../../s2/pictures';
import { READ_3, READ_4 } from '../../s2/read-words';
import type { EnSpec, Hint, TaskModel } from './types';

/** The words read on level 3 and from level 4 (src/s2/read-words.ts). */
export { READ_3, READ_4 };
/** The words put together on level 5: three to five letters. */
export const BUILD = READ_4.filter((w) => w.length >= 3 && w.length <= 5);
export type WordMode = 'read' | 'name' | 'build';
export const modeAt = (level: number): WordMode => (level <= 3 ? 'read' : level === 4 ? 'name' : 'build');
/** The letters a tile more than the word may show (none of them in the word). */
const EXTRA = 'abdefghiklmnoprstuwy';

export interface EnWordBody {
  mode: WordMode;
  word: WordId;
  kind: EnKind;
  /** `read`: the pictures; `name`: the written words - all of `kind`, in their order. Empty for `build`. */
  options: WordId[];
  /** The index of the right option; -1 for `build`. */
  answer: number;
  /** `build`: the tiles, the letters of the word and one more, in their order. Empty otherwise. */
  tiles: string[];
}
export type EnWordSpec = EnSpec<'en_word', EnWordBody>;
/** `build`: how many letters are in place, and the tiles used. */
export interface EnWordState { next: number; used: number[] }

const kindOf = (w: WordId): EnKind => (Object.keys(EN_KINDS) as EnKind[]).find((k) => (EN_KINDS[k] as readonly WordId[]).includes(w))!;
const FRAME: Record<WordMode, { key: 'q_en_word_read' | 'q_en_word_which' | 'q_en_word_build'; clip: string }> = {
  read: { key: 'q_en_word_read', clip: 'wb_read' }, name: { key: 'q_en_word_which', clip: 'wb_which' }, build: { key: 'q_en_word_build', clip: 'wb_build' },
};
const HINT = (mode: WordMode): Hint => ({ rungs: [
  { key: null, steps: [{ do: 'spellOut' }] },
  { key: null, steps: mode === 'build' ? [{ do: 'sayWord' }] : [{ do: 'sayWord' }, { do: 'firstLetters' }] },
  { key: 'h3_show', steps: [{ do: mode === 'build' ? 'pulseNext' : 'pulseAnswer' }] },
] });

/** The task of the word `word` on `level`: the other choices, the tiles and their order from `rng`. */
export function enWordExample(level: number, word: WordId, rng: Rng): EnWordSpec {
  const mode = modeAt(level), kind = kindOf(word);
  let options: WordId[] = [], answer = -1, tiles: string[] = [];
  if (mode === 'build') {
    const extra = shuffle([...EXTRA].filter((l) => !word.includes(l)), rng)[0];
    tiles = shuffle([...word, extra], rng);
  } else {
    // a written choice is a word she can read too; a picture may be any of the kind
    const pool = (mode === 'name' ? (READ_4 as readonly WordId[]) : (EN_KINDS[kind] as readonly WordId[])).filter((w) => w !== word && kindOf(w) === kind);
    options = shuffle([word, ...shuffle(pool, rng).slice(0, 2)], rng);
    answer = options.indexOf(word);
  }
  return {
    type: 'en_word', level, prompt: null, screen: { key: FRAME[mode].key, en: [FRAME[mode].clip] }, hint: HINT(mode),
    body: { mode, word, kind, options, answer, tiles },
  };
}

/** The words of `level`. */
export const wordsAt = (level: number): readonly WordId[] => (modeAt(level) === 'read' ? READ_3 : modeAt(level) === 'name' ? READ_4 : BUILD);

export function generate(level: number, rng: Rng): EnWordSpec {
  return enWordExample(level, pick(wordsAt(level), rng), rng);
}

export const en_word: TaskModel<EnWordSpec, EnWordState, number> = {
  generate,
  start: () => ({ next: 0, used: [] }),
  answer(s, st, i) {
    if (s.body.mode !== 'build') return i === s.body.answer ? 'right' : 'wrong';
    if (st.used.includes(i) || i < 0 || i >= s.body.tiles.length) return 'ignored';
    if (s.body.tiles[i] !== s.body.word[st.next]) return 'wrong';
    st.used.push(i);
    return ++st.next === s.body.word.length ? 'right' : 'step';
  },
  // `build`: for each letter left, the first unused tile of it
  solution(s, st) {
    if (s.body.mode !== 'build') return [s.body.answer];
    const used = [...st.used], out: number[] = [];
    for (const l of s.body.word.slice(st.next)) {
      const i = s.body.tiles.findIndex((t, k) => t === l && !used.includes(k));
      used.push(i); out.push(i);
    }
    return out;
  },
};
