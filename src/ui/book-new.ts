/**
 * What is new in the book of treasures (the customer's «…книгу начинаем» of 2026-12-07; the plan of the lead's): the book
 * remembers what it has shown her (`save.bookSeen`), and what the game holds that it has not shown yet is new - a dot on
 * the button of the book and on its tab, and the book opens where the newest of it lies, the tiles new lit there.
 *
 * A thing is a key of what a tab shows as a tile or a place (`ach:<id>`, `pet:<id>`, `find:<world>:<n>`, …), with its tab,
 * its page of the tab and the page's number where the tab has numbered pages. It is shown - and stops being new - when
 * its tab and page are open. The first opening with this takes in all she already has quietly: no flood of dots on a
 * game played before. Pure: the things come in, read from the save by the book (./book.ts `bookThings`).
 */
import type { Save } from '../core/save';

/**
 * The walkthrough's lever (window.__game.bookNew, ?debug only, src/game/debug.ts): under ?debug the book opens on the
 * shelf with nothing lit until it is let go - the blocks of every piece open the book and read the shelf, and the
 * achievements they earn on the way would turn it to theirs. What is shown is written all the same.
 */
export const bookNewState = { held: false };

export type BookTab = 'shelf' | 'secrets' | 'collect' | 'picture' | 'pets' | 'ach' | 'scenes' | 'words';
export interface BookThing {
  key: string;
  tab: BookTab;
  /** The page of the tab it lies on (the shelf's 'shelf' | 'changes' | 'riddles', the collections' 'sets' | 'recipes' | …). */
  page?: string;
  /** The number of the page of tiles it lies on (the achievements', the stories'). */
  sub?: number;
  /** When it was got, where the save knows it (the achievements): the newest opens the book. */
  at?: number;
}

/**
 * Which new thing the book opens on, first to last: an achievement, a pet, the shelf (an artifact back, chains done),
 * the picture, the collections, the secrets, a story solved, a change in the worlds, a word. Among the same, the newest.
 * Before all of them, the recipe of a potion she wants (a place told of, a world's wings short of it).
 */
const RANK: readonly string[] = ['ach', 'pets', 'shelf/shelf', 'picture', 'collect', 'secrets', 'shelf/riddles', 'shelf/changes', 'words'];
// before them all, the recipe of a potion she wants (`wish:`, ./book.ts): the cat has just sent her to the book for it
const rankOf = (x: BookThing) => { if (x.key.startsWith('wish:')) return -1; const i = RANK.indexOf(`${x.tab}/${x.page ?? ''}`); return i >= 0 ? i : RANK.indexOf(x.tab); };

/** The keys the book has shown (a damaged field is none). */
export const seenOf = (s: Pick<Save, 'bookSeen'>): Set<string> => new Set(Array.isArray(s.bookSeen) ? s.bookSeen.filter((k) => typeof k === 'string') : []);

/** The first opening with this: all she has is taken in as shown. True - taken in now. */
export function takeIn(s: Pick<Save, 'bookSeen'>, things: readonly BookThing[]): boolean {
  if (Array.isArray(s.bookSeen)) return false;
  s.bookSeen = [...new Set(things.map((x) => x.key))];
  return true;
}

/** The things not shown yet (none before the first opening: it takes all in). */
export function freshOf(s: Pick<Save, 'bookSeen'>, things: readonly BookThing[]): BookThing[] {
  if (!Array.isArray(s.bookSeen)) return [];
  const seen = seenOf(s);
  return things.filter((x) => !seen.has(x.key));
}

/** The new thing the book opens on (see RANK), or null. */
export function firstOf(fresh: readonly BookThing[]): BookThing | null {
  return [...fresh].sort((a, b) => rankOf(a) - rankOf(b) || (b.at ?? 0) - (a.at ?? 0))[0] ?? null;
}

/** Whether `x` lies on the tab and page open now. */
export const onPage = (x: BookThing, tab: BookTab, page?: string, sub?: number): boolean =>
  x.tab === tab && (x.page === undefined || x.page === page) && (x.sub === undefined || x.sub === sub);

/** The things shown now written as shown; true - some were new. */
export function markSeen(s: Pick<Save, 'bookSeen'>, shown: readonly BookThing[]): boolean {
  const seen = seenOf(s), add = shown.map((x) => x.key).filter((k) => !seen.has(k));
  if (!add.length) return false;
  s.bookSeen = [...seen, ...new Set(add)];
  return true;
}
