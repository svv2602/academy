/**
 * The words of reading in English (Season 2, step 3; LEARN-35, LEARN-36): the season's data, kept here and not in the
 * tasks (src/game is shared code and names no character of a world; ARCH-10). Each word has its picture
 * (./pictures.ts) and its recorded word (./strings-en.ts).
 */
import type { WordId } from './types';

/**
 * "The first letter": the words whose first letter is heard as written (wordbook §3.4) - not one, two, hedgehog, sheep,
 * shell, ice cream; each has its clip "O — owl!".
 */
export const LETTER_WORDS = [
  'cat', 'bird', 'bee', 'butterfly', 'tree', 'flower', 'house', 'red', 'yellow', 'pink', 'green', 'blue', 'owl', 'fox',
  'rabbit', 'frog', 'mushroom', 'fish', 'crab', 'boat', 'sun', 'cake', 'biscuit', 'apple', 'cloud', 'rainbow', 'star',
  'balloon', 'kite', 'pearl', 'candy',
] as const satisfies readonly WordId[];

/** "A word under a picture": the words read on level 3 - short ones, read letter by letter. */
export const READ_3 = ['cat', 'sun', 'red', 'fox', 'bee', 'owl', 'frog', 'crab', 'fish', 'pink', 'bird', 'star'] as const satisfies readonly WordId[];
/** And those read from level 4. */
export const READ_4 = [...READ_3, 'cake', 'tree', 'boat', 'cloud', 'house', 'green', 'blue', 'yellow', 'apple', 'kite'] as const satisfies readonly WordId[];
