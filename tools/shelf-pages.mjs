// The buttons of the pages of the book's shelf (src/ui/book.ts renderShelfPages) the block «changes» of tools/shot.mjs
// accepts, by their data-page in the order shown: the page of the changes (PLAY-54) only once one thing changed; besides
// it only the map of the year (src/game/year-map.ts yearShown) - by name, since a whole session plays the block seasons
// (its sticker kept) before the block changes. Any other page there is a failure of the block.

/** The rows with silhouettes only: no row of pages at all, or the shelf and the map of the year - never the changes. */
export const SHELF_SILHOUETTES = ['', 'shelf year'];
/** The rows once a thing changed: the shelf and the changes, the map of the year besides. */
export const SHELF_WITH_CHANGES = ['shelf changes', 'shelf changes year'];

/** Whether the row `pages` (the pages' ids in the order shown) is one of `allowed`. */
export const shelfRowOk = (pages, allowed) => allowed.includes(pages.join(' '));
