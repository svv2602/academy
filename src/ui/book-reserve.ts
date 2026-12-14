/**
 * «Звірі заповідника» - the sixth page of the book's shelf (the customer's «Карточки книги заповедника» and «Фотоловушка
 * по дням» of 2026-12-14, through the lead): the cards of nature the trail camera of «Заповідник» gave
 * (src/game/reserve-cards.ts). Five buttons of the lands, and the six cards of the land chosen - given ones in colour,
 * the others as silhouettes; a tap on a card shows its picture large and says its name and fact in the line under the
 * page (the report card's way, ./book-school.ts). One land at a time: five rows of six are taller than the page on a
 * phone on its side. Nothing here gives a star or records a task.
 */
import type { Save } from '../core/save';
import { CARD_LANDS, LAND_BADGE, RESERVE_CARDS, reserveCardsOf, type CardLand } from '../game/reserve-cards';
import { putArt } from './book-art';
import { cardText } from './book-school';
import { t } from './strings';
import './book-reserve.css';

/** What is picked on the page (the walkthrough reads it, ?debug) and the land shown. */
let picked: string | null = null, shown: CardLand | null = null;
export const reservePage = { picked: () => picked, land: () => shown };
export const forgetReservePick = (): void => { picked = null; };

/** The land of a card. */
const landOf = (id: string): CardLand | undefined => CARD_LANDS.find((l) => RESERVE_CARDS[l].some((c) => c.id === id));

/**
 * Draws the page into `box` (emptied first) and its line into `line`. `isNew` lights a card not shown before
 * (./book-new.ts keys `rcard:<id>`), `large` a picture shown large over the book.
 */
export function renderReserve(box: HTMLElement, line: HTMLElement, save: Pick<Save, 'worlds'>, isNew: (key: string) => boolean, large: (name: string) => void): void {
  box.innerHTML = '';
  const had = reserveCardsOf(save), redraw = () => renderReserve(box, line, save, isNew, large);
  // the land shown: the one chosen, else the land of the card given last, else the first
  const land = shown ?? landOf(had[had.length - 1] ?? '') ?? CARD_LANDS[0];
  box.dataset.land = land;
  const lands = document.createElement('div');
  lands.className = 'rc-lands';
  for (const l of CARD_LANDS) {
    const n = RESERVE_CARDS[l].filter((c) => had.includes(c.id)).length, b = document.createElement('button');
    b.className = `tile rc-land${l === land ? ' sel' : ''}${RESERVE_CARDS[l].some((c) => had.includes(c.id) && isNew(`rcard:${c.id}`)) ? ' new' : ''}`;
    b.dataset.land = l;
    b.innerHTML = `<span class="ic">${LAND_BADGE[l]}</span><b class="rc-n">${n}</b>`;
    b.addEventListener('click', () => { shown = l; picked = null; redraw(); });
    lands.appendChild(b);
  }
  box.appendChild(lands);
  const cards = document.createElement('div');
  cards.className = 'rc-cards'; cards.dataset.land = land;
  for (const c of RESERVE_CARDS[land]) {
    const got = had.includes(c.id), b = document.createElement('button');
    b.className = `tile rc-card ${got ? 'got' : 'sil'}${picked === c.id ? ' sel' : ''}${got && isNew(`rcard:${c.id}`) ? ' new' : ''}`;
    b.innerHTML = `<span class="ic">${c.emoji}</span>`;
    b.dataset.card = c.id; b.dataset.state = got ? 'got' : 'sil';
    if (got) {
      b.setAttribute('aria-label', cardText(c.id));
      b.addEventListener('click', () => { picked = c.id; shown = land; redraw(); large(c.picture); });
    } else b.disabled = true;
    // a picture for a card got only: on its white ground a picture darkened is a grey square, not a silhouette - the one
    // not got stays its emoji in the dark (and no picture is fetched before she has it)
    if (got) putArt(b.querySelector<HTMLElement>('.ic'), c.picture);
    cards.appendChild(b);
  }
  box.appendChild(cards);
  line.textContent = picked ? cardText(picked) : t('reserve_cards_title');
}
