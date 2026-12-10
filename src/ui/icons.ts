/**
 * The menus' signs by name (the customer's word of 2026-12-11 «да, рисуем, страницы сказочной книги»: the menus drawn as
 * the pages of a fairy-tale book, the emoji of the menus replaced by drawn signs). A place asks for a sign by its name -
 * `iconHtml('star')` - and gets the emoji it always showed, marked with the name (`data-ico`) and the emoji (`data-icon`).
 * When the build has a drawn sign of that name (`ui-<name>` in the bank of pictures, src/core/art.ts) the emoji gives way
 * to it once it is loaded: an image as high as the emoji, in its place. With no drawn sign, no network and nothing cached,
 * the emoji stays - a build with no signs looks exactly as before, and what the walkthrough reads stays the emoji: it reads
 * `data-icon` (or the text, where there is no picture), so a sign does not depend on when its picture came.
 *
 * The places are dressed by one watcher of the page (`watchIcons`): a sign put in by any markup is found when it enters
 * the page, so no place needs a call of its own after it is drawn.
 */
import { artNames } from '../core/art';
import { artOf, artThere, type ArtSource, setArtSource } from './book-art';

/** The signs of the menus by name: the emoji each place shows until its drawn sign is there. */
export const ICONS = {
  star: '⭐',
  shop: '🛍️',
  book: '📖',
  crystal: '💎',
} as const satisfies Record<string, string>;
export type IconName = keyof typeof ICONS;

/** The name of a sign's picture in the bank. */
export const iconArt = (name: string): string => `ui-${name}`;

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

/** Puts the drawn sign in place of the emoji of `el` (a `[data-ico]`) when the build has it; else nothing. */
export function dressIcon(el: HTMLElement): void {
  const name = el.dataset.ico;
  if (!name || el.classList.contains('drawn')) return;
  const art = iconArt(name);
  if (!artThere(art)) return;
  void artOf(art).then((img) => {
    if (!img || el.classList.contains('drawn')) return;
    const c = img.cloneNode(false) as HTMLImageElement;
    c.alt = ''; c.draggable = false; c.className = 'ico-art';
    // the box of the emoji it takes the place of, so no row moves (hidden yet: an emoji's usual box, style.css `.ico.drawn`)
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) { el.style.width = `${r.width}px`; el.style.height = `${r.height}px`; }
    el.replaceChildren(c);
    el.classList.add('drawn');
  });
}

/** Dresses every sign in `root` (and `root` itself, if it is one). */
export function dressIcons(root: ParentNode): void {
  if (root instanceof HTMLElement && root.dataset.ico) dressIcon(root);
  root.querySelectorAll<HTMLElement>('[data-ico]').forEach(dressIcon);
}

let watcher: MutationObserver | null = null;

/**
 * Watches the page for signs coming in (once, at the start of the game): each is dressed as it enters. While the build
 * has no drawn sign at all, nothing is watched - the page is exactly as before.
 */
export function watchIcons(root: HTMLElement = document.body, any = (): boolean => artNames().some((n) => n.startsWith(iconArt('')))): void {
  if (watcher || !any()) return;
  dressIcons(root);
  watcher = new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n instanceof HTMLElement) dressIcons(n);
  });
  watcher.observe(root, { childList: true, subtree: true });
}

/** Stops the watcher (tests). */
export function unwatchIcons(): void { watcher?.disconnect(); watcher = null; }

export { setArtSource, type ArtSource };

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
