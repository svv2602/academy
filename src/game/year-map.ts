import type { Save } from '../core/save';
import { SEASONS, type Season } from './season';

/**
 * «Карта року» (WORLD-31 step 2, docs/worlds/seasons.md «Книга: «Карта року» і карточки обичаїв»): a grid of the five
 * worlds by the four seasons, a sticker in a cell for a request of a resident done in that world and season
 * (`save.year.stickers['<world>:<season>']`, written by the request: src/game/dialogue.ts), and under it the cards of
 * the customs, each opened when she met the custom in the game (`save.year.customs[<id>]`; the customer's word: «когда
 * обычай встречен», not by the date).
 *
 * A cell is
 *   - 'got'   - its sticker in colour;
 *   - 'waits' - the request of that cell is made in the game (`YEAR_REQUESTS`) and its world is done: a silhouette of
 *               the sticker, «тут ще чекає житель»;
 *   - 'cloud' - not yet: a cloud over the cell.
 * Nothing here gives a star or records a task.
 */

/** The rows: the five worlds in the order of the shelf. */
export const YEAR_WORLDS = ['fairy', 'forest', 'sea', 'sweet', 'sky'] as const;
/** The columns, as the grid shows them. */
export const YEAR_SEASONS: readonly Season[] = SEASONS;

/** The sticker of each cell: its picture in the bank of pictures (`year-sticker-<name>`) and an emoji before it comes. */
export const STICKERS: Readonly<Record<string, { art: string; emoji: string }>> = {
  'fairy:winter': { art: 'snowman', emoji: '⛄' }, 'fairy:spring': { art: 'pysanka', emoji: '🥚' }, 'fairy:summer': { art: 'wreath', emoji: '💐' }, 'fairy:autumn': { art: 'leaves', emoji: '🍁' },
  'forest:winter': { art: 'tracks-nut', emoji: '🐾' }, 'forest:spring': { art: 'snowdrops', emoji: '🌼' }, 'forest:summer': { art: 'berry-basket', emoji: '🫐' }, 'forest:autumn': { art: 'acorn-box', emoji: '🌰' },
  'sea:winter': { art: 'lantern-ice', emoji: '🏮' }, 'sea:spring': { art: 'fry-fish', emoji: '🐟' }, 'sea:summer': { art: 'shells-two', emoji: '🐚' }, 'sea:autumn': { art: 'crab-shell', emoji: '🦀' },
  'sweet:winter': { art: 'sugar-snowflake', emoji: '❄️' }, 'sweet:spring': { art: 'candy-bed', emoji: '🌷' }, 'sweet:summer': { art: 'wheat-sheaf', emoji: '🌾' }, 'sweet:autumn': { art: 'pumpkin-scales', emoji: '🎃' },
  'sky:winter': { art: 'feeder-bird', emoji: '🐦' }, 'sky:spring': { art: 'birdhouse', emoji: '🏠' }, 'sky:summer': { art: 'kite', emoji: '🪁' }, 'sky:autumn': { art: 'bird-wedge', emoji: '🕊️' },
};
export const stickerArt = (key: string): string => `year-sticker-${STICKERS[key]?.art ?? key}`;

/** The requests of the map made in the game so far (the steps of docs/worlds/seasons.md, one by one). */
export const YEAR_REQUESTS: readonly string[] = ['fairy:winter', 'fairy:spring', 'fairy:summer', 'fairy:autumn', 'sweet:winter', 'sea:winter', 'forest:winter', 'sweet:spring', 'sweet:autumn', 'sweet:summer', 'sea:spring', 'sea:autumn', 'sea:summer', 'sky:winter', 'sky:autumn', 'forest:spring', 'forest:autumn', 'sky:spring', 'sky:summer', 'forest:summer'];

export type CellState = 'got' | 'waits' | 'cloud';
export const yearKey = (world: string, season: Season): string => `${world}:${season}`;

/** The state of a cell for `save`. */
export function cellState(save: Pick<Save, 'year' | 'worlds'>, world: string, season: Season): CellState {
  const key = yearKey(world, season);
  if (save.year?.stickers?.[key] === true) return 'got';
  // a request appears once its world is done - its artifact back (docs/worlds/seasons.md «Просьбы жителей»)
  return YEAR_REQUESTS.includes(key) && save.worlds[world]?.final === true ? 'waits' : 'cloud';
}

/**
 * The cards of the customs (the facts checked by two sources each: docs/worlds/seasons.md, the table of the cards):
 * their season, the picture (`year-custom-<id>`), an emoji before it comes. A card is opened when she meets its custom.
 */
export const CUSTOMS: readonly { id: string; season: Season; emoji: string }[] = [
  { id: 'koliadky', season: 'winter', emoji: '⭐' },
  { id: 'sviatvechir', season: 'winter', emoji: '🌟' },
  // the Old Oak of the forest in its season (B1): met at its foot (src/worlds/forest/index.ts)
  { id: 'oak_spring', season: 'spring', emoji: '🌳' },
  { id: 'oak_autumn', season: 'autumn', emoji: '🌳' },
];
export const customArt = (id: string): string => `year-custom-${id}`;

/** The customs opened, in the order of CUSTOMS. */
export const customsOpen = (save: Pick<Save, 'year'>): string[] => CUSTOMS.filter((c) => save.year?.customs?.[c.id] === true).map((c) => c.id);

/** Whether the page is in the book: a sticker got or a custom met. */
export const yearShown = (save: Pick<Save, 'year'>): boolean =>
  Object.values(save.year?.stickers ?? {}).some(Boolean) || customsOpen(save).length > 0;

/** Opens the card of a custom met (once; the caller writes the save). Returns whether it is new. */
export function meetCustom(save: Pick<Save, 'year'>, id: string): boolean {
  if (!CUSTOMS.some((c) => c.id === id) || save.year?.customs?.[id] === true) return false;
  const year = (save.year ??= {});
  year.customs = { ...year.customs, [id]: true };
  return true;
}
