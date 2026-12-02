/**
 * "Give me what I ask" (Season 2, step 3, part A; LEARN-34, docs/18-season-2-step3.md): Pip asks for things in English -
 * a number, a colour, a thing - and she puts them into his basket by tapping them. A thing he did not ask for shakes and
 * stays (a mistake that takes nothing away); there is no taking back - only what was asked goes into the basket.
 * How hard - by the level of `en_phrases`:
 * - 2 (and 1): "Give me… one… fish." - one thing, of three kinds of things;
 * - 3: "Give me… three… shells." - a number and a thing, things of two kinds;
 * - 4: "Give me… two… red… sweets." - a number, a colour and a thing, the thing in three colours and another thing;
 * - 5: "Give me… two… red… sweets… and… one… green." - two parts, the same thing in two colours.
 * More of the asked things lie out than are asked for (else there would be nothing to choose), never more than five.
 * The voice is the frame and the words apart (the lead's decision of 2026-11-26 for "listen and touch"): "Give me…", the
 * number, the colour, the thing - singular for one, plural for more (Isabella's clips; Zephyr's in time, R32).
 * Recorded to `en_phrases`, noted for `count` as well (the parents see it there); only `en_phrases` moves its level.
 */
import { pick, randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { WordId } from '../../s2/types';
import type { EnSpec, Hint, TaskModel } from './types';

/** The things he asks for: each has a clip of its plural (fish is its own plural). */
export const GIVE_THINGS = ['shell', 'sweet', 'star', 'flower', 'balloon', 'apple', 'cake', 'cloud', 'mushroom', 'fish'] as const satisfies readonly WordId[];
export type GiveThing = (typeof GIVE_THINGS)[number];
/** The things the panel draws in a colour (a shape of its own, filled): the only ones asked with a colour. */
export const COLOURED = ['star', 'balloon', 'sweet', 'flower', 'apple'] as const satisfies readonly GiveThing[];
/** The colours he names (the words of the book). */
export const GIVE_COLOURS = ['red', 'yellow', 'pink', 'green', 'blue'] as const satisfies readonly WordId[];
export type GiveColour = (typeof GIVE_COLOURS)[number];
/** The numbers he says (the words of the book, one…five). */
export const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five'] as const satisfies readonly WordId[];
/** The most of one thing on the panel, and of all things. */
export const MOST_OF_ONE = 5, MOST = 9;

/** A thing on the panel: what it is and its colour (null - drawn as itself). */
export interface GiveItem { word: GiveThing; colour: GiveColour | null }
/** A part of the ask: how many, and of which colour (null - any). */
export interface GivePart { n: number; colour: GiveColour | null }
export interface EnGiveBody {
  /** The thing asked for. */
  word: GiveThing;
  /** One part, or two (level 5: the same thing in two colours). */
  parts: GivePart[];
  /** The things on the panel, in their order. */
  items: GiveItem[];
  /** The skill noted besides `en_phrases` (its level not moved): counting. */
  also: 'count';
}
export type EnGiveSpec = EnSpec<'en_give', EnGiveBody>;
/** What is in the basket: the items given (their indices) and how many of each part. */
export interface EnGiveState { given: number[]; got: number[] }

/** The clip of the thing: singular for one, plural for more. */
export const nounClip = (w: GiveThing, n: number): string => (n === 1 || w === 'fish' ? `wb_w_${w}` : `wb_pl_${w}`);
/** What he says: "Give me…", then each part - the number, its colour, the thing (once, in the first part) - "and…" between. */
export function giveClips(word: GiveThing, parts: readonly GivePart[]): string[] {
  const out = ['wb_give'];
  parts.forEach((p, i) => {
    if (i > 0) out.push('wb_and');
    out.push(`wb_w_${NUMBER_WORDS[p.n - 1]}`);
    if (p.colour) out.push(`wb_w_${p.colour}`);
    if (i === 0) out.push(nounClip(word, p.n));
  });
  return out;
}

const HINT: Hint = { rungs: [
  { key: null, steps: [{ do: 'replay' }] },
  { key: null, steps: [{ do: 'askCard' }] },
  { key: 'h3_show', steps: [{ do: 'pulseNext' }] },
] };

const others = <T>(all: readonly T[], not: readonly T[], n: number, rng: Rng): T[] => shuffle(all.filter((x) => !not.includes(x)), rng).slice(0, n);

/** The task on `level`: what is asked and what lies out, every choice from `rng`. */
export function generate(level: number, rng: Rng): EnGiveSpec {
  let word: GiveThing, parts: GivePart[];
  const items: GiveItem[] = [];
  const lay = (w: GiveThing, colour: GiveColour | null, n: number) => { for (let i = 0; i < n; i++) items.push({ word: w, colour }); };
  if (level <= 2) {
    // one thing of three kinds, two of each
    word = pick(GIVE_THINGS, rng);
    parts = [{ n: 1, colour: null }];
    for (const w of [word, ...others(GIVE_THINGS, [word], 2, rng)]) lay(w, null, 2);
  } else if (level === 3) {
    // a number of a thing; more of it than asked, and some of another thing
    word = pick(GIVE_THINGS, rng);
    const n = randInt(2, 4, rng);
    parts = [{ n, colour: null }];
    lay(word, null, randInt(n + 1, MOST_OF_ONE, rng));
    lay(others(GIVE_THINGS, [word], 1, rng)[0], null, randInt(2, 3, rng));
  } else if (level === 4) {
    // a number of a thing of a colour; the thing in two more colours, and another thing
    word = pick(COLOURED, rng);
    const [c, ...rest] = shuffle([...GIVE_COLOURS], rng);
    const n = randInt(2, 3, rng);
    parts = [{ n, colour: c }];
    lay(word, c, n + 1);
    lay(word, rest[0], 2);
    lay(word, rest[1], 1);
    lay(others(COLOURED, [word], 1, rng)[0], c, 1);
  } else {
    // two parts: the same thing in two colours, and a third colour of it
    word = pick(COLOURED, rng);
    const [c1, c2, c3] = shuffle([...GIVE_COLOURS], rng);
    const n1 = randInt(1, 3, rng), n2 = randInt(1, 2, rng);
    parts = [{ n: n1, colour: c1 }, { n: n2, colour: c2 }];
    lay(word, c1, n1 + 1);
    lay(word, c2, n2 + 1);
    lay(word, c3, MOST - items.length >= 2 ? 2 : 1);
  }
  return {
    type: 'en_give', level, prompt: null, screen: { key: 'q_en_give', en: giveClips(word, parts) }, hint: HINT,
    body: { word, parts, items: shuffle(items, rng), also: 'count' },
  };
}

/** The part an item of the panel would go to now, or -1: not asked for, or that part is full. */
export function partOf(s: EnGiveSpec, st: EnGiveState, i: number): number {
  const it = s.body.items[i];
  if (!it || it.word !== s.body.word || st.given.includes(i)) return -1;
  return s.body.parts.findIndex((p, k) => (p.colour === null || p.colour === it.colour) && st.got[k] < p.n);
}

export const en_give: TaskModel<EnGiveSpec, EnGiveState, number> = {
  generate,
  start: (s) => ({ given: [], got: s.body.parts.map(() => 0) }),
  answer(s, st, i) {
    if (st.given.includes(i)) return 'ignored';
    const k = partOf(s, st, i);
    if (k < 0) return 'wrong';
    st.given.push(i);
    st.got[k]++;
    return s.body.parts.every((p, j) => st.got[j] === p.n) ? 'right' : 'step';
  },
  // the items to give, part by part, the first fitting ones of the panel
  solution(s, st) {
    const got = [...st.got], given = [...st.given], out: number[] = [];
    s.body.parts.forEach((p, k) => {
      for (let i = 0; i < s.body.items.length && got[k] < p.n; i++) {
        const it = s.body.items[i];
        if (it.word === s.body.word && (p.colour === null || p.colour === it.colour) && !given.includes(i)) { out.push(i); given.push(i); got[k]++; }
      }
    });
    return out;
  },
};
