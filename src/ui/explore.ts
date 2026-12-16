import type { Explored } from '../game/explore';
import type { Waiting } from '../game/explore-lead';
import { cellBackground } from './easel';
import { t, tf } from './strings';

/**
 * The explorer's key on screen (PLAY-36, src/game/explore.ts): the points of a world as a row of dots - one a point,
 * filled when got. Under the counters of the world
 * played (its own row of #hud: the row of the counters keeps its width, the bubble keeps its place - src/style.css
 * --hud) and in the shelf of the book, for the world of the place picked.
 */

/** The dots of a world's points, as HTML. */
export function exploreDots(e: Explored): string {
  let out = '';
  for (let i = 0; i < e.of; i++) out += `<i class="${i < e.got ? 'on' : ''}"></i>`;
  return out;
}

let row: HTMLElement | null = null, shown = '';
/** The row of the points under the counters; null hides it (the hub, a world off the shelf). */
export function setExploreRow(e: Explored | null): void {
  if (!row) {
    const hud = document.getElementById('hud');
    if (!hud) return;
    row = document.createElement('div');
    row.id = 'explore';
    row.className = 'hidden';
    hud.appendChild(row);
  }
  const html = e && e.of > 0 ? exploreDots(e) : '';
  if (html === shown) return;
  shown = html;
  row.innerHTML = html ? `<span>🧭</span>${html}` : '';
  row.classList.toggle('hidden', !html);
  row.setAttribute('aria-label', e ? `${t('book_explored')} ${e.got} / ${e.of}` : '');
  row.dataset.got = e ? String(e.got) : '';
  row.dataset.of = e ? String(e.of) : '';
}

/**
 * Whether the row of the points shows (the lead of the first minutes, 2026-12-15): not before the first point is got - twelve
 * empty dots explain nothing to a child who has not found anything. A world already played (its final) or with a point got
 * shows it at once: a game played before sees the row as it always did.
 */
export const exploreRowShows = (e: Explored | null, final: boolean): boolean => !!e && e.of > 0 && (e.got > 0 || final);

let chip: HTMLButtonElement | null = null, chipShown = '';
/**
 * The picture still to set, under the counters (../game/explore-lead.ts): its frame with the pieces found on their cells
 * and «3 з 6»; every piece found - it pulses with the easel by it, time to set them. A tap on it: `ask`. Null hides it.
 */
export function setPictureChip(w: Waiting | null, ask: () => void): void {
  const hud = document.getElementById('hud');
  if (!hud) return;
  if (!chip || !chip.isConnected) {
    chip = document.createElement('button');
    chip.id = 'picleft'; chip.type = 'button'; chip.className = 'hidden';
    chipShown = '';
    hud.appendChild(chip);
  }
  chip.onclick = ask;
  const state = w ? `${w.world}:${w.found.join(',')}` : '';
  if (state === chipShown) return;
  chipShown = state;
  chip.classList.toggle('hidden', !w);
  chip.classList.toggle('ready', !!w?.ready);
  chip.dataset.found = w ? String(w.found.length) : '';
  chip.dataset.of = w ? String(w.of) : '';
  if (!w) { chip.innerHTML = ''; return; }
  const { picture: pic } = w, count = tf('picture_left', { n: w.found.length, of: w.of });
  chip.setAttribute('aria-label', count);
  const frame = document.createElement('span');
  frame.className = 'pl-frame';
  frame.style.setProperty('--cols', String(pic.cols));
  for (let cell = 0; cell < w.of; cell++) {
    const c = document.createElement('i');
    if (w.found.includes(cell)) {
      const bg = cellBackground(pic, cell);
      c.className = 'on';
      c.style.backgroundImage = `url("${import.meta.env.BASE_URL}${pic.image}.webp")`;
      c.style.backgroundSize = bg.size; c.style.backgroundPosition = bg.position;
    }
    frame.appendChild(c);
  }
  const text = document.createElement('b');
  text.textContent = count;
  chip.replaceChildren(frame, text);
  if (w.ready) { const go = document.createElement('em'); go.textContent = '🖼️'; chip.appendChild(go); }
}
