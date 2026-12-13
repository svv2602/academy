/**
 * «Карта року» - the fifth page of the book's shelf (WORLD-31 step 2, docs/worlds/seasons.md «Книга»; a page and not an
 * eighth tab: seven fill the row of a small phone): the grid of the four seasons (rows) by the five worlds (columns; src/game/year-map.ts)
 * - a sticker got in colour, a sticker waiting as its silhouette, a cell not yet under a cloud - and beside it the cards
 * of the customs met. A tap on a sticker or a card shows its picture large and says its name in the line under the
 * page - a card's with one of its facts, the next fact at the next tap. On a phone on its side the page has room for one
 * season's row: four buttons of the seasons beside it choose which (style: ./book-year.css). Nothing here gives a star
 * or records a task.
 */
import type { Save } from '../core/save';
import type { Season } from '../game/season';
import { CUSTOMS, STICKERS, YEAR_SEASONS, YEAR_WORLDS, cellState, customArt, customsOpen, stickerArt, yearKey } from '../game/year-map';
import { putArt } from './book-art';
import { t, type Key } from './strings';
import './book-year.css';

/** The heads of the columns. */
const SEASON_ICON: Readonly<Record<string, string>> = { winter: '❄️', spring: '🌱', summer: '☀️', autumn: '🍂' };

/** The name of a sticker and the text of a card, for the line under the page and a tile's label. */
export const stickerText = (key: string): string => t(`year_st_${key.replace(':', '_')}` as Key);
export const customText = (id: string, fact: 1 | 2 = 1): string => `${t(`custom_${id}` as Key)}. ${t(`custom_${id}_f${fact}` as Key)}`;

/** What is picked on the page (the walkthrough reads it, ?debug), the fact of a card shown, the season shown on a phone on its side. */
let picked: string | null = null, fact: 1 | 2 = 1, shown: Season | null = null;
export const yearPage = { picked: () => picked, fact: () => fact };
export const forgetYearPick = (): void => { picked = null; fact = 1; };

/**
 * Draws the page into `box` (emptied first) and its line into `line`. `icon` the badge of a world (the shelf's),
 * `isNew` lights a thing not shown before (./book-new.ts keys `year:<world>:<season>`, `custom:<id>`), `large` a
 * picture shown large over the book.
 */
export function renderYear(box: HTMLElement, line: HTMLElement, save: Pick<Save, 'year' | 'worlds'>, icon: (world: string) => string,
  isNew: (key: string) => boolean, large: (name: string) => void): void {
  box.innerHTML = '';
  const redraw = () => renderYear(box, line, save, icon, isNew, large);
  // the season of the row on a phone on its side: the one chosen, else the first with a sticker got, else the winter
  const show = shown ?? YEAR_SEASONS.find((x) => YEAR_WORLDS.some((w) => cellState(save, w, x) === 'got')) ?? 'winter';
  box.dataset.show = show;
  const seasons = document.createElement('div');
  seasons.className = 'yr-seasons';
  for (const x of YEAR_SEASONS) {
    const b = document.createElement('button');
    b.className = `tile yr-season${x === show ? ' sel' : ''}`; b.dataset.season = x; b.textContent = SEASON_ICON[x];
    b.addEventListener('click', () => { shown = x; redraw(); });
    seasons.appendChild(b);
  }
  box.appendChild(seasons);
  const grid = document.createElement('div');
  grid.className = 'yr-grid';
  // the seasons by rows and the worlds by columns: four rows and a head fit the page of a phone on its side, five do not
  grid.innerHTML = `<span class="yr-corner"></span>${YEAR_WORLDS.map((w) => `<span class="yr-badge" data-world="${w}">${icon(w)}</span>`).join('')}`;
  for (const season of YEAR_SEASONS) {
    const head = document.createElement('span');
    head.className = 'yr-head'; head.dataset.season = season; head.textContent = SEASON_ICON[season];
    grid.appendChild(head);
    for (const world of YEAR_WORLDS) {
      const key = yearKey(world, season), state = cellState(save, world, season), b = document.createElement('button');
      b.className = `tile yr-cell ${state}${picked === key ? ' sel' : ''}${state === 'got' && isNew(`year:${key}`) ? ' new' : ''}`;
      b.dataset.cell = key; b.dataset.state = state; b.dataset.season = season;
      b.innerHTML = state === 'cloud' ? '<span class="ic">☁️</span>' : `<span class="ic">${STICKERS[key].emoji}</span>`;
      if (state === 'got') {
        b.setAttribute('aria-label', stickerText(key));
        b.addEventListener('click', () => { picked = key; redraw(); large(stickerArt(key)); });
      } else {
        b.setAttribute('aria-label', t(state === 'waits' ? 'year_waits' : 'year_cloud'));
        b.addEventListener('click', () => { picked = key; redraw(); });
      }
      if (state !== 'cloud') putArt(b.querySelector<HTMLElement>('.ic'), stickerArt(key));
      grid.appendChild(b);
    }
  }
  box.appendChild(grid);
  const open = customsOpen(save);
  const cards = document.createElement('div');
  cards.className = 'yr-customs';
  for (const c of CUSTOMS) {
    const got = open.includes(c.id), b = document.createElement('button');
    b.className = `tile yr-custom ${got ? 'got' : 'sil'}${picked === c.id ? ' sel' : ''}${got && isNew(`custom:${c.id}`) ? ' new' : ''}`;
    b.dataset.custom = c.id; b.dataset.state = got ? 'got' : 'sil'; b.dataset.season = c.season;
    b.innerHTML = `<span class="ic">${got ? c.emoji : '❔'}</span>`;
    if (got) {
      b.setAttribute('aria-label', t(`custom_${c.id}` as Key));
      // the first tap shows the picture large and the first fact; the next taps of the same card the facts in turn
      b.addEventListener('click', () => { const again = picked === c.id; fact = again && fact === 1 ? 2 : 1; picked = c.id; redraw(); if (!again) large(customArt(c.id)); });
      putArt(b.querySelector<HTMLElement>('.ic'), customArt(c.id));
    } else b.disabled = true;
    cards.appendChild(b);
  }
  box.appendChild(cards);
  line.textContent = lineOf(save, picked);
}

/** The line under the page for what is picked: a card's text, a sticker's name, what a cell waits for; none - the title. */
function lineOf(save: Pick<Save, 'year' | 'worlds'>, pick: string | null): string {
  if (!pick) return t('year_title');
  if (CUSTOMS.some((c) => c.id === pick)) return customText(pick, fact);
  const [world, season] = pick.split(':') as [string, Season];
  const state = cellState(save, world, season);
  return state === 'got' ? stickerText(pick) : t(state === 'waits' ? 'year_waits' : 'year_cloud');
}
