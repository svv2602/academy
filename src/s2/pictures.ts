/**
 * The words of the book that a picture can show, by kind, and their pictures (Season 2, step 2, part D1: "listen and
 * touch", src/game/tasks/en_tap.ts; step 3 adds the words of the sea, the Sweet Land and the sky for its kinds). "hello"
 * and "goodbye" have no picture. A kind has at least 4 words: the most pictures of a task (PROPOSAL §11: one kind).
 * Here with the words of the book, not in the shared code: a word may be a character's name in a world.
 */
import type { CollectKind } from '../game/collections';
import type { WordId } from './types';

export const EN_KINDS = {
  // the animals of step 2, then those of the sea, the Sweet Land and the sky (step 3, docs/18-season-2-step3.md)
  animal: ['cat', 'bird', 'butterfly', 'bee', 'owl', 'fox', 'hedgehog', 'rabbit', 'frog', 'fish', 'crab', 'sheep'],
  // and the special finds of the five worlds (PLAY-41: Pip names the five new kinds), pictured as the finds themselves;
  // then the things of the worlds of step 3
  thing: ['tree', 'flower', 'house', 'mushroom', 'clover', 'fern_flower', 'pearl', 'candy', 'kite',
    'shell', 'boat', 'sun', 'cake', 'sweet', 'ice_cream', 'biscuit', 'apple', 'cloud', 'rainbow', 'star', 'balloon'],
  colour: ['red', 'yellow', 'pink', 'green', 'blue'],
  number: ['one', 'two', 'three', 'four', 'five'],
} as const satisfies Record<string, readonly WordId[]>;
export type EnKind = keyof typeof EN_KINDS;
/**
 * The words "listen and touch" asks by itself (`generate`): those of step 2 - the hub's, the fairies', the forest's and the
 * special finds. The words of the worlds of step 3 are asked where they are met: by Pip in his world (part B asks a word
 * by `enTapExample`) - a child is never asked "crab" in the fairies' valley before she has seen the sea.
 */
export const STEP2_WORDS: readonly WordId[] = [
  'cat', 'bird', 'butterfly', 'bee', 'owl', 'fox', 'hedgehog', 'rabbit', 'frog',
  'tree', 'flower', 'house', 'mushroom', 'clover', 'fern_flower', 'pearl', 'candy', 'kite',
  'red', 'yellow', 'pink', 'green', 'one', 'two', 'three', 'four', 'five',
];

/**
 * What a picture of a word shows: an animal or a thing as its emoji, a colour as a spot of it, a number as its digit, a
 * special find as the picture of the find (src/ui/finds.ts findIcon: the golden candy is not the book's "sweet").
 */
export type Picture = { emoji: string } | { colour: string } | { digit: number } | { find: CollectKind };
/** The words that are special finds (PLAY-41), with the kind of each: drawn as the find, in the panel and in the book. */
export const WORD_FIND = { clover: 'clover', fern_flower: 'fernflower', pearl: 'pearl', candy: 'goldcandy', kite: 'kite' } as const satisfies Partial<Record<WordId, CollectKind>>;
export const PICTURE: Readonly<Record<(typeof EN_KINDS)[EnKind][number], Picture>> = {
  cat: { emoji: '🐱' }, bird: { emoji: '🐦' }, butterfly: { emoji: '🦋' }, bee: { emoji: '🐝' }, owl: { emoji: '🦉' },
  fox: { emoji: '🦊' }, hedgehog: { emoji: '🦔' }, rabbit: { emoji: '🐰' }, frog: { emoji: '🐸' },
  fish: { emoji: '🐟' }, crab: { emoji: '🦀' }, sheep: { emoji: '🐑' },
  tree: { emoji: '🌳' }, flower: { emoji: '🌸' }, house: { emoji: '🏠' }, mushroom: { emoji: '🍄' },
  shell: { emoji: '🐚' }, boat: { emoji: '⛵' }, sun: { emoji: '☀️' }, cake: { emoji: '🎂' }, sweet: { emoji: '🍬' },
  ice_cream: { emoji: '🍦' }, biscuit: { emoji: '🍪' }, apple: { emoji: '🍎' }, cloud: { emoji: '☁️' },
  rainbow: { emoji: '🌈' }, star: { emoji: '⭐' }, balloon: { emoji: '🎈' },
  ...(Object.fromEntries(Object.entries(WORD_FIND).map(([w, find]) => [w, { find }])) as Record<keyof typeof WORD_FIND, Picture>),
  red: { colour: '#e8413c' }, yellow: { colour: '#ffd23f' }, pink: { colour: '#ff8fc8' }, green: { colour: '#4cba5a' },
  blue: { colour: '#3f8cff' },
  one: { digit: 1 }, two: { digit: 2 }, three: { digit: 3 }, four: { digit: 4 }, five: { digit: 5 },
};
