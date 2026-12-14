/**
 * The bank of pictures (public/art/<name>.webp): the pictures of the funny word problems and of the book. As the banks of
 * clips (src/core/clip-address.ts) it is no part of the first load: a picture is fetched when first shown, the service
 * worker keeps it in the cache "art" (vite.config.ts `runtimeCaching`) at an address with the revision of its bytes,
 * `art/<name>.webp?h=<revision>` - a picture made anew under its old name is a new address, fetched once.
 *
 * Nothing here may break a card or a page: no picture in the build, no network and none kept, or one too slow - the
 * answer is null and the place shows what it showed before pictures were. Nothing is written to the console (the
 * walkthrough fails on a warning) and without network nothing is asked for: only a picture kept before is shown, at
 * its address or an earlier one of the same file (`keptAddress`).
 *
 * The book uses it as the cards do (artKnown / loadArt / preloadArt); the names are the users' own: `<riddle id>`,
 * `job-*`, `plot-*` (src/s3/riddle-art.ts, src/game/tasks/job-art.ts), `book-*`, `sky-post-*` (the book's).
 */
import { keptAddress, revisionsOf } from './clip-address';

/** The revisions of the pictures, from the build (`__ART_REV__`, vite.config.ts): the names of the pictures there are. */
const REVISIONS = revisionsOf(() => __ART_REV__);

/** How long a picture may take to come and be decoded before the place goes on without it. */
export const ART_WAIT_MS = 1500;

/**
 * The state the walkthrough reads and moves (window.__game.art, only with ?debug): `pending` - the loads not settled yet
 * (a picture of the book is taken once it is 0); `off` - every picture as if the build had none, to measure the layout
 * of both.
 */
export const artState = { pending: 0, off: false };

/** Whether the build holds the picture `name` (and pictures are not switched off). */
export const artKnown = (name: string): boolean => !artState.off && Object.prototype.hasOwnProperty.call(REVISIONS, name);

/** The names of the pictures the build holds. */
export const artNames = (): string[] => Object.keys(REVISIONS).sort();

/**
 * The address of the picture `name`: `<base>art/<name>.webp?h=<revision>`; a picture of a next world's own files,
 * `<world>:<file>` (src/game/reserve-cards.ts), is `<base>story/<world>/<file>.webp` with no revision - the world's
 * route of the service worker takes no address with a query, and keeps the file with the world.
 */
export function artUrl(name: string, revisions: Readonly<Record<string, string>> = REVISIONS, href = location.href): string {
  const at = name.indexOf(':');
  if (at > 0) return new URL(`${import.meta.env.BASE_URL}story/${name.slice(0, at)}/${name.slice(at + 1)}.webp`, href).href;
  const rev = revisions[name];
  return new URL(`${import.meta.env.BASE_URL}art/${name}.webp${rev ? `?h=${rev}` : ''}`, href).href;
}

/** The address to show the picture of `url` from, or null: online its own; without network only one kept before. */
async function sourceOf(url: string): Promise<string | null> {
  if (navigator.onLine !== false) return url;
  try { return typeof caches === 'undefined' ? null : await keptAddress(url); } catch { return null; }
}

/**
 * The picture `name`, loaded and decoded (so the place never shows an empty frame), or null: none in the build, none
 * kept without network, failed, or not ready within `waitMs`. A picture too slow goes on loading and is kept for the
 * next time. Never throws.
 */
export async function loadArt(name: string, { waitMs = ART_WAIT_MS }: { waitMs?: number } = {}): Promise<HTMLImageElement | null> {
  if (!artKnown(name)) return null;
  artState.pending++;
  try {
    const src = await sourceOf(artUrl(name));
    if (src === null) return null;
    const img = new Image();
    img.decoding = 'async';
    img.alt = '';
    img.src = src;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<false>((resolve) => { timer = setTimeout(() => resolve(false), waitMs); });
    const ready = await Promise.race([img.decode().then(() => true, () => false), late]);
    clearTimeout(timer);
    return ready && !artState.off ? img : null;
  } catch { return null; } finally { artState.pending--; }
}

/**
 * Warms the cache with the pictures `names` (the book as it opens): online each is asked for once, the service worker
 * keeps it; nothing is awaited, nothing fails aloud. Without network nothing is asked for.
 */
export function preloadArt(names: readonly string[]): void {
  if (navigator.onLine === false || typeof fetch === 'undefined') return;
  for (const name of names) if (artKnown(name)) fetch(artUrl(name)).catch(() => {});
}
