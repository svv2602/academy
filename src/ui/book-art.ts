/**
 * The pictures of the book (the customer's Magnific pictures, 2026-12-10): a tile of «Що змінилось у світах», a medal of
 * an achievement, the postcard of a world - each by the name of its file in the bank of pictures (`public/art/`, outside
 * the core). A thing with no file is shown as before, by its emoji: the tile is drawn with it at once and the picture
 * takes its place when it is there, so the book never waits and never shows an empty tile; with no network and nothing
 * cached the emoji stays.
 *
 * The bank itself (which files the build has, the loading, its cache) is not the book's: src/core/art.ts; the walkthrough
 * gives the book pictures of its own (`setArtSource`, ?debug).
 */
import { artKnown, loadArt } from '../core/art';

/** What the book needs of the bank: whether the build has a file, and the file loaded (null - none, no network). */
export interface ArtSource {
  known(name: string): boolean;
  load(name: string): Promise<HTMLImageElement | null>;
}

/** The bank of the build (src/core/art.ts): its list of files, its loading (no network - from its cache only). */
export const bankSource: ArtSource = { known: artKnown, load: (name) => loadArt(name) };
let source: ArtSource = bankSource;
/** The pictures loaded (or found missing), by name: a page drawn again shows them at once, with no blink of the emoji. */
const loaded = new Map<string, HTMLImageElement | null>();
const waiting = new Map<string, Promise<HTMLImageElement | null>>();

export function setArtSource(s: ArtSource): void { source = s; loaded.clear(); waiting.clear(); }

/** The names of the book's pictures in the bank. */
// (a tile of «Що змінилось у світах» - its look's: src/game/changes.ts artOfLook)
export const achArt = (id: string): string => `book-ach-${id}`;
export const cardArt = (world: string): string => `book-card-${world}`;

/** The build has the picture (no request). */
export const artThere = (name: string): boolean => { try { return source.known(name); } catch { return false; } };

/** The picture, loaded once a page; null - none. Never throws. */
export function artOf(name: string): Promise<HTMLImageElement | null> {
  if (loaded.has(name)) return Promise.resolve(loaded.get(name)!);
  if (!artThere(name)) return Promise.resolve(null);
  let p = waiting.get(name);
  if (!p) {
    p = source.load(name).catch(() => null).then((img) => { loaded.set(name, img); waiting.delete(name); return img; });
    waiting.set(name, p);
  }
  return p;
}

/** A copy of the picture to put in a page (one image element cannot stand in two places). */
const copy = (img: HTMLImageElement, cls: string): HTMLImageElement => {
  const c = img.cloneNode(false) as HTMLImageElement;
  c.className = cls; c.alt = ''; c.draggable = false;
  // its aspect from the loaded one: a copy has no size of its own until the browser has drawn it
  if (img.naturalWidth && img.naturalHeight) c.dataset.ar = String(img.naturalWidth / img.naturalHeight);
  return c;
};

/**
 * Puts the picture `name` in place of the emoji of `ic` (the tile's `.ic`) once it is there: at once if loaded before,
 * else when it comes - if `ic` is still in the page. The tile gets the class `art` (its size rules); nothing else changes.
 */
export function putArt(ic: HTMLElement | null, name: string): void {
  if (!ic || !artThere(name)) return;
  const put = (img: HTMLImageElement | null) => {
    if (!img) return;   // (a tile drawn over since: the picture goes into the old one, out of the page - harmless)
    // the sign it had stays known (data-icon): what the tile is does not depend on when its picture came
    if (ic.dataset.icon === undefined) ic.dataset.icon = ic.textContent ?? '';
    ic.replaceChildren(copy(img, 'art'));
    ic.classList.add('art');
    ic.parentElement?.classList.add('has-art');
  };
  if (loaded.has(name)) { put(loaded.get(name)!); return; }
  void artOf(name).then(put);
}

/** A copy of a loaded picture for the large view; null - not loaded (none, or not yet). */
export const artNow = (name: string, cls = 'dv-art'): HTMLImageElement | null => {
  const img = loaded.get(name);
  return img ? copy(img, cls) : null;
};

/** The loaded picture itself, to paint on a canvas (never put it in a page: `artNow` gives a copy); null - not loaded. */
export const artLoaded = (name: string): HTMLImageElement | null => loaded.get(name) ?? null;

/** How many pictures are being loaded now (the walkthrough waits for none before a picture of the page, ?debug). */
export const artPending = (): number => waiting.size;
