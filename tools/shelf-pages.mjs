// The buttons of the pages of the book's shelf (src/ui/book.ts renderShelfPages) the block «changes» of tools/shot.mjs
// accepts, by their data-page in the order shown: the page of the changes (PLAY-54) only once one thing changed; besides
// it only the map of the year (src/game/year-map.ts yearShown) - by name, since a whole session plays the block seasons
// (its sticker kept) before the block changes; and the page of the funny word problems solved (PLAY-63), there exactly
// when the save has one - a whole session solves residents' tales from its first block. Any other page is a failure.

/** The rows with silhouettes only: no row of pages at all, or the shelf and the map of the year - never the changes. */
export const SHELF_SILHOUETTES = ['', 'shelf year'];
/** The rows once a thing changed: the shelf and the changes, the map of the year besides. */
export const SHELF_WITH_CHANGES = ['shelf changes', 'shelf changes year'];

/** The rows `allowed` as the book draws them when `riddles` says a funny word problem is solved: its page after the shelf
 * and the changes, before the map of the year (src/ui/book.ts renderShelfPages). */
export const shelfRows = (allowed, riddles) => (!riddles ? allowed : allowed.map((row) => {
  const pages = row ? row.split(' ') : ['shelf'];
  const at = pages.includes('year') ? pages.indexOf('year') : pages.length;
  return [...pages.slice(0, at), 'riddles', ...pages.slice(at)].join(' ');
}));
/** Whether the row `pages` (the pages' ids in the order shown) is one of `allowed`. */
export const shelfRowOk = (pages, allowed) => allowed.includes(pages.join(' '));
