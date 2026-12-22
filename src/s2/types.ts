/**
 * The contract of Season 2, step 2 (idea/proposal/season2-step2-plan-2026-11-27, part A): the types and the empty entry
 * points the parts of the later waves write against, so that they go side by side instead of one after the other.
 * - the subjects the planner alternates (`Subject`, the parents' shares of them);
 * - the voice of English (`EnVoice`): silent here, the real one is set by part B (`setEnVoice`);
 * - Pip's state in the save (`PipState`);
 * - the words of the step's book (`WORDS`, the wordbook's first 40).
 * The fields of the save they live in: src/core/save.ts, version 5.
 */

/** The four subjects (PROPOSAL §5, layout §4): every kind of task belongs to one of them. */
export const SUBJECTS = ['math', 'logic', 'en', 'read'] as const;
export type Subject = (typeof SUBJECTS)[number];
export const isSubject = (x: unknown): x is Subject => (SUBJECTS as readonly unknown[]).includes(x);

/** The parent's choice for a subject (layout §4.4): less, as it is, more - x0.5, x1, x1.5 of its share, then normalised. */
export const SHARE_STEPS = [0.5, 1, 1.5] as const;
export type Share = (typeof SHARE_STEPS)[number];
export const isShare = (x: unknown): x is Share => (SHARE_STEPS as readonly unknown[]).includes(x);

/** How many of the last tasks' subjects the save keeps (`save.recent`, layout §4.3: the shares over the last 20). */
export const RECENT_KEPT = 20;

/** The colours of Pip's cap: the daughter chose purple (decision 2026-11-26); the only one there is. */
export const PIP_CAPS = ['purple'] as const;
export type PipCap = (typeof PIP_CAPS)[number];

/** The colours of the balloon of Pip's grandpa's airship (step 3, WORLD-28): blue unless she chooses another. */
export const BALLOONS = ['blue', 'red', 'green', 'yellow', 'purple', 'pink'] as const;
export type Balloon = (typeof BALLOONS)[number];

/**
 * Pip in the save (`save.pip`): whether she has met him, the pieces of his map she has found (their numbers, each once)
 * and the colour of his cap. Step 3 (WORLD-28, PLAY-43, PLAY-44) adds fields that are absent until they happen - the save
 * keeps version 5: his grandpa met, the grandpa's stories heard (their ids) and the day of the last new story in each
 * world, the day Pip flew home, the day of their last visit, the colour of the airship's balloon she chose. `told` - the
 * keys of the lines about him said once in a game (the cat's word of the first golden star, of his flying off when English
 * is switched off, of his new cap): a line in it is not said again.
 */
export interface PipState {
  met: boolean; pieces: number[]; cap: PipCap;
  grandpa?: { met: boolean };
  stories?: string[];
  storyDay?: Record<string, string>;
  home?: string;
  visit?: string;
  balloon?: Balloon;
  told?: string[];
}

/**
 * The words of the talking book (idea/proposal/season2-wordbook-2026-11-26/wordbook.md §1), by world: the hub 5, the
 * fairies 10, the forest 9 (step 2: 24 words), the sea 6, the Sweet Land 5, the sky 5 (step 3); and the special find of
 * each world last on its page (PLAY-41, the customer's word of 2026-12-01: Pip names the five new kinds) - 45 words. The id is the word
 * itself, a space as `_`. A word lies in the book (`save.words`) once she has met it at Pip's.
 */
export const WORDS = [
  'hello', 'goodbye', 'cat', 'bird', 'tree',
  'flower', 'butterfly', 'bee', 'house', 'red', 'yellow', 'pink', 'one', 'two', 'three', 'clover',
  'owl', 'fox', 'hedgehog', 'rabbit', 'frog', 'mushroom', 'green', 'four', 'five', 'fern_flower',
  'fish', 'crab', 'shell', 'boat', 'blue', 'sun', 'pearl',
  'cake', 'sweet', 'ice_cream', 'biscuit', 'apple', 'candy',
  'cloud', 'rainbow', 'star', 'balloon', 'sheep', 'kite',
] as const;
export type WordId = (typeof WORDS)[number];
export const isWord = (x: unknown): x is WordId => (WORDS as readonly unknown[]).includes(x);

/**
 * The voice of English (part B, src/core/voice-en.ts: Zephyr for Pip and the book, George for grandpa; lazily loaded clips). `say`
 * plays the clip of `id` - or of each id of a list, one after the other with a short pause (the frame, then the word
 * apart: `say(['wb_find', 'wb_w_owl'])`) - and resolves when it ends (at once when there is none); `has` - whether that
 * clip exists. An id may name a set of variants (`variant_of` of src/s2/strings-en.ts): one of them is said.
 */
export interface EnVoice { say(id: string | readonly string[]): Promise<void>; has(id: string): boolean }

/** The voice before part B sets one: silent, it has no clip. */
const SILENT: EnVoice = { say: () => Promise.resolve(), has: () => false };
let current: EnVoice = SILENT;
/** Sets the voice of English (part B); null gives back the silent one. */
export function setEnVoice(v: EnVoice | null): void { current = v ?? SILENT; }
/** The voice of English now: the silent one until part B sets its own. */
export const enVoice = (): EnVoice => current;
