/**
 * «Табель» - the fourth page of the book's shelf (the customer's «Страница полки в книге» of 2026-12-11): a row a world
 * with a school (src/game/school.ts) - its badge, the seals of the last SEALS_SHOWN days with a lesson, the lessons
 * counted - and under it the cards of the world's nature, given ones in colour and the others as silhouettes; a tap on
 * a card shows its picture large and says its name and fact in the line under the page. The worlds of the shelf with
 * no school yet stand at the end as grey badges. Nothing here gives a star or records a task.
 */
import type { Save } from '../core/save';
import { SCHOOL_CARDS, SCHOOL_WORLDS, SEALS_SHOWN, schoolOf } from '../game/school';
import { putArt } from './book-art';
import { t, tf, type Key } from './strings';
import './book-school.css';

/** Whether the page is there: a lesson of any school played to its end. */
export const schoolShown = (save: Pick<Save, 'school'>): boolean => SCHOOL_WORLDS.some((w) => schoolOf(save, w).lessons > 0);

/** The name and the fact of a card, for the line under the page and a tile's label. */
export const cardText = (id: string): string => `${t(`card_${id}` as Key)}. ${t(`card_${id}_fact` as Key)}`;

/** The card picked on the page (the walkthrough reads it, ?debug). */
let picked: string | null = null;
export const schoolPage = { picked: () => picked };
export const forgetSchoolPick = (): void => { picked = null; };

/**
 * Draws the page into `box` (emptied first) and its line into `line`. `icon` the badge of a world (the shelf's),
 * `others` the worlds of the shelf in its order, `large` a picture shown large over the book.
 */
export function renderSchool(box: HTMLElement, line: HTMLElement, save: Pick<Save, 'school'>, icon: (world: string) => string, others: readonly string[], large: (name: string) => void): void {
  box.innerHTML = '';
  for (const world of SCHOOL_WORLDS) {
    const m = schoolOf(save, world), row = document.createElement('div');
    row.className = 'sc-row'; row.dataset.world = world;
    const seals = m.days.slice(-SEALS_SHOWN);
    row.innerHTML = `<span class="sc-badge">${icon(world)}</span><span class="sc-seals">${
      Array.from({ length: SEALS_SHOWN }, (_, i) => {
        const d = seals[i];
        return d ? `<i class="sc-seal" data-day="${d}">${Number(d.slice(8))}</i>` : '<i class="sc-seal sc-empty"></i>';
      }).join('')}</span><b class="sc-n">${tf('school_lessons', { n: m.lessons })}</b>`;
    box.appendChild(row);
    const cards = document.createElement('div');
    cards.className = 'sc-cards'; cards.dataset.world = world;
    for (const c of SCHOOL_CARDS[world]) {
      const got = m.cards.includes(c.id), b = document.createElement('button');
      b.className = `tile sc-card ${got ? 'got' : 'sil'}${picked === c.id ? ' sel' : ''}`;
      b.innerHTML = `<span class="ic">${c.emoji}</span>`;
      b.dataset.card = c.id; b.dataset.state = got ? 'got' : 'sil';
      if (got) {
        b.setAttribute('aria-label', cardText(c.id));
        b.addEventListener('click', () => { picked = c.id; renderSchool(box, line, save, icon, others, large); large(c.picture); });
      } else b.disabled = true;
      // a picture for a card got only: on its white ground a picture darkened is a grey square, not a silhouette - the one
      // not got stays its emoji in the dark (and no picture is fetched before she has it); ./book-reserve.ts does the same
      if (got) putArt(b.querySelector<HTMLElement>('.ic'), c.picture);
      cards.appendChild(b);
    }
    box.appendChild(cards);
  }
  const rest = others.filter((w) => !SCHOOL_WORLDS.includes(w));
  if (rest.length) {
    const row = document.createElement('div');
    row.className = 'sc-later';
    row.innerHTML = rest.map((w) => `<span class="sc-badge" data-world="${w}">${icon(w)}</span>`).join('');
    box.appendChild(row);
  }
  line.textContent = picked ? cardText(picked) : t('school_title');
}
