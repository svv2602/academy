/**
 * The menus' signs by name (the customer's word of 2026-12-11 «да, рисуем, страницы сказочной книги»: the menus drawn as
 * the pages of a fairy-tale book, the emoji of the menus replaced by drawn signs). A place asks for a sign by its name -
 * `iconHtml('star')` - and gets the emoji it always showed, marked with the name (`data-ico`) and the emoji (`data-icon`).
 * A drawn sign of that name (`SIGN_FILE`, a picture of ./signs/) takes the emoji's place in a box of an emoji's size; a
 * sign with no picture keeps its emoji, and what the walkthrough reads stays the emoji: it reads `data-icon` (or the text,
 * where there is no picture), so a sign does not depend on whether its picture came.
 *
 * The pictures are part of the core (the lead's choice of 2026-12-11: «Б — значки в ядро, без нового предела»): built as
 * files of their own (never inlined into the code), in the installation's cache, loaded and decoded once at the start of
 * the game - so a menu shows them from its first frame, with no network too, and the emoji does not blink first. The
 * places are dressed by one watcher of the page (`watchIcons`): a sign put in by any markup is dressed as it enters the
 * page, before it is drawn, so no place needs a call of its own.
 */

/** The drawn signs of the build, by file name (./signs/<name>.webp): their addresses. */
const FILES = import.meta.glob<string>('./signs/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
const BUILT: Record<string, string> = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url]));

/** Where the drawn signs come from: the files of the build; a test gives its own. */
export interface SignSource { files: Readonly<Record<string, string>>; load(url: string): Promise<HTMLImageElement | null> }

/** A picture loaded and decoded; null - failed (never throws). */
async function loadImage(url: string): Promise<HTMLImageElement | null> {
  try { const img = new Image(); img.decoding = 'async'; img.alt = ''; img.src = url; await img.decode(); return img; } catch { return null; }
}

let source: SignSource = { files: BUILT, load: loadImage };
const loaded = new Map<string, HTMLImageElement | null>();
const waiting = new Map<string, Promise<HTMLImageElement | null>>();

/** Gives the signs another source (tests); forgets what was loaded. */
export function setSignSource(s: SignSource): void { source = s; loaded.clear(); waiting.clear(); }

/** The signs of the menus by name: the emoji each place shows until its drawn sign is there. */
export const ICONS = {
  star: '⭐',
  shop: '🛍️',
  book: '📖',
  crystal: '💎',
  close: '✕',
  gift: '🎁',
  check: '✓',
  hint: '💡',
  sound: '🔊',
  back: '↩',
  forward: '⏭',
  trophy: '🏆',
  sprout: '🌱',
  scroll: '📜',
} as const satisfies Record<string, string>;
export type IconName = keyof typeof ICONS;

/**
 * The picture of each sign whose name is not its file's: one picture serves several places (the trophy: the book's tab
 * and its shelf's page).
 */
export const SIGN_FILE: Readonly<Record<string, string>> = {
  'tab-dress': 'shop-dress', 'tab-shoes': 'shop-shoe', 'tab-hair': 'shop-hair', 'tab-season': 'shop-season', 'tab-wings': 'shop-wings', 'tab-head': 'shop-crown',
  'tab-wand': 'shop-wand', 'tab-trail': 'shop-sparkles', 'tab-cat': 'shop-pet', 'tab-helpers': 'hint', shop: 'shop-stall',
  'book-shelf': 'trophy', 'book-secrets': 'key', 'book-collect': 'treasure-butterfly', 'book-picture': 'puzzle', 'book-pets': 'paw',
  'book-ach': 'treasure-medal', gift: 'treasure-gift', sound: 'sound-on', sprout: 'treasure-sprout', chest: 'treasure-chest',
};

/** The file of the drawn sign `name`, or null - none (the emoji stays). */
export function signFile(name: string): string | null {
  const f = SIGN_FILE[name] ?? name;
  return Object.prototype.hasOwnProperty.call(source.files, f) ? f : null;
}

/** The picture of the file `f`, loaded once; null - failed. */
function pictureOf(f: string): Promise<HTMLImageElement | null> {
  if (loaded.has(f)) return Promise.resolve(loaded.get(f)!);
  let p = waiting.get(f);
  if (!p) {
    p = source.load(source.files[f]).catch(() => null).then((img) => { loaded.set(f, img); waiting.delete(f); return img; });
    waiting.set(f, p);
  }
  return p;
}

/**
 * The markup of a sign named `name` whose emoji is `emoji` (a place that keeps its signs in a table of its own: the shop's
 * tabs `tab-<id>`, its things `item-<id>`): the emoji, marked so that the watcher can put the drawn sign in its place.
 */
export function signHtml(name: string, emoji: string, cls = ''): string {
  return `<span class="ico${cls ? ` ${cls}` : ''}" data-ico="${name}" data-icon="${emoji}">${emoji}</span>`;
}

/** The markup of the sign `name` of the common table. */
export const iconHtml = (name: IconName, cls = ''): string => signHtml(name, ICONS[name], cls);

/** The sign `name` as an element (the same as `iconHtml`). */
export function icon(name: IconName, cls = ''): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = cls ? `ico ${cls}` : 'ico';
  s.dataset.ico = name; s.dataset.icon = ICONS[name]; s.textContent = ICONS[name];
  return s;
}

/** What a sign shows, for what reads a place: its emoji, whether its picture came or not. */
export const iconOf = (el: Element): string => (el as HTMLElement).dataset?.icon ?? el.textContent ?? '';

/** Puts the drawn sign in place of the emoji of `el` (a `[data-ico]`): at once when loaded, else when it comes; none - nothing. */
export function dressIcon(el: HTMLElement): void {
  const name = el.dataset.ico;
  if (!name || el.classList.contains('drawn')) return;
  const f = signFile(name);
  if (f === null) return;
  const put = (img: HTMLImageElement | null) => {
    if (!img || el.classList.contains('drawn')) return;
    const c = img.cloneNode(false) as HTMLImageElement;
    c.alt = ''; c.draggable = false; c.className = 'ico-art';
    el.replaceChildren(c);
    el.classList.add('drawn');   // its box: an emoji's (style.css `.ico.drawn`), so no row moves
  };
  if (loaded.has(f)) put(loaded.get(f)!); else void pictureOf(f).then(put);
}

/**
 * The buttons of the task panel that show a sign as their whole text (the panel builds its markup as before, so a seed
 * keeps building the very same task: src/game/tasks/characterize.test.ts): the watcher makes the text a sign as the
 * button enters the page. Only a button whose whole text is the sign's emoji.
 */
const BY_CLASS: readonly (readonly [string, IconName])[] = [['.en-again, .talk-hear', 'sound'], ['.np-ok', 'check']];

/** Makes the text of `el` the sign `name`, when it is that sign's emoji and nothing else. */
function signOfText(el: Element, name: IconName): void {
  if (el instanceof HTMLElement && el.childNodes.length === 1 && el.textContent === ICONS[name]) el.replaceChildren(icon(name));
}

/** Dresses every sign in `root` (and `root` itself, if it is one). */
export function dressIcons(root: ParentNode): void {
  for (const [sel, name] of BY_CLASS) {
    if (root instanceof Element && root.matches(sel)) signOfText(root, name);
    root.querySelectorAll(sel).forEach((e) => signOfText(e, name));
  }
  if (root instanceof HTMLElement && root.dataset.ico) dressIcon(root);
  root.querySelectorAll<HTMLElement>('[data-ico]').forEach(dressIcon);
}

let watcher: MutationObserver | null = null;

/**
 * Loads every drawn sign and watches the page for signs coming in (once, at the start of the game): each is dressed as
 * it enters. With no drawn sign in the build nothing is watched - the page is exactly as before.
 */
export function watchIcons(root: HTMLElement = document.body): Promise<unknown> {
  const files = Object.keys(source.files);
  if (watcher || !files.length) return Promise.resolve();
  const all = Promise.all(files.map(pictureOf));
  dressIcons(root);
  watcher = new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n instanceof HTMLElement) dressIcons(n);
  });
  watcher.observe(root, { childList: true, subtree: true });
  return all;
}

/** Stops the watcher (tests). */
export function unwatchIcons(): void { watcher?.disconnect(); watcher = null; }

/** How many drawn signs are being loaded now (the walkthrough waits for none before a picture of the page, ?debug). */
export const signsPending = (): number => waiting.size;

/** The signs a line of text may carry (a price «Купити за 5 ⭐»): put as signs by `signText`, the rest of the text as it is. */
const IN_TEXT: readonly IconName[] = ['star'];
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The markup of a line of text with its signs (`IN_TEXT`) as signs: `signText('Купити за 5 ⭐')`. */
export function signText(text: string): string {
  let html = esc(text);
  for (const name of IN_TEXT) html = html.split(ICONS[name]).join(iconHtml(name));
  return html;
}

/** Puts a line of text with its signs into `el` (in place of `el.textContent = text`). */
export function setSignText(el: HTMLElement, text: string): void { el.innerHTML = signText(text); }

/**
 * The text of `el` as it reads with its emoji - a drawn sign read as the emoji it stands for (`data-icon`): what the
 * walkthrough reads of a price or a tab (`__game.icons.text`, ?debug), whether the pictures came or not.
 */
export function textOf(el: Node): string {
  if (el instanceof HTMLElement && el.dataset.ico !== undefined) return el.dataset.icon ?? '';
  if (el.nodeType === Node.TEXT_NODE) return el.textContent ?? '';
  let s = '';
  for (const c of el.childNodes) s += textOf(c);
  return s;
}
