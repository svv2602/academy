/**
 * A card of a choice the game offers by itself, outside a conversation (
 * Imbir's sign, PLAY-46 - src/worlds/sweet/sign.ts): who asks, a button for each choice - its sign
 * and its words - and ✕. Drawn as the dare's card (./dare.ts, ./trade.css: the same place on the screen, the bottom);
 * each button is 48 px high, ✕ a round 44 px one at its right edge.
 *
 * Such a card comes only on a calm screen (src/game/say-later.ts calmScreen) with the place of the cards free and no
 * action button shown, and it is taken away with nothing picked (`withdrawCard`, not a decline) once that is no longer so:
 * it covers the bottom of the screen, where the action button and the row of potions are (the red gates of 2026-12-02).
 * One card at a time: whoever opens one first holds the place, the other waits (`cardsBusy`).
 */
import { middleOf, pop } from './juice';
import { t } from './strings';
import { icon } from './icons';
import './trade.css';

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** One choice of a card: its button's id, a sign and words; `on` - the one chosen before (marked). */
export interface Choice { readonly id: string; readonly icon: string; readonly text: string; readonly on?: boolean; readonly data?: Record<string, string> }
/** A card: the id of its box, who asks (an emoji), a class of its own, the id of its ✕; `what` - what is asked for, beside who (markup of the game's own). */
export interface Card { readonly id: string; readonly who: string; readonly cls: string; readonly closeId: string; readonly what?: string }

/** The card up now (its box's id), null - none. */
export const cardState: { open: string | null } = { open: null };

/** Whether a card holds the place of the cards (a trade, the dare, another choice): a new card does not cover it. */
export function cardsBusy(): boolean {
  const r = document.getElementById('trade');
  return !!r && !r.classList.contains('hidden') && r.childElementCount > 0;
}

/**
 * The buttons she may want to press now, as one text: the action button when shown (talk, take...) and the row of the
 * potions (each one's kind, count and state - not the time left of one drunk). A card does not come while the action
 * button is shown, and goes once this changes.
 */
export function actionsNow(): string {
  const act = document.getElementById('btnAct');
  const shown = !!act && !act.classList.contains('hidden');
  const sups = [...document.querySelectorAll<HTMLElement>('#supplies:not(.hidden) .sup')].map((b) => `${b.dataset.id}:${b.className}:${b.textContent}`);
  return `${shown ? `act:${act!.textContent}` : ''}|${sups.join(' ')}`;
}
/** Whether the action button is on the screen. */
export const actionShown = (): boolean => actionsNow().startsWith('act:');

const holds = new Set<string>();
/**
 * The card `id` is due here and now (a world's question, PLAY-46): the other cards wait while it holds (`cardsHeld`) -
 * one card at a time, the one held first. `on` false lets go.
 */
export function holdCards(id: string, on: boolean): void { if (on) holds.add(id); else holds.delete(id); }
/** Whether a card other than `id` holds the place now. */
export const cardsHeld = (id = ''): boolean => [...holds].some((h) => h !== id);

const withdraws = new Map<string, () => void>();
/** Takes the card `id` away with nothing picked (the screen is no longer the heroine's): its promise resolves -2. */
export function withdrawCard(id: string): void { withdraws.get(id)?.(); }

/**
 * Whoever opens the shared card place (#trade: a choice of a talk, a trade card, «А ще одну?», a card of the game's own) while a card
 * of this file stands in it takes that card away first: its promise resolves -2 (taken away, it comes again at the next calm moment),
 * not lost with its buttons wiped from under it. The walkthrough's #talk_bye was gone from a slow page this way.
 */
export function withdrawStanding(): void { for (const w of [...withdraws.values()]) w(); }

/** Shows the card with its choices; resolves the index of the one picked, -1 on ✕, -2 if withdrawn. */
export function chooseOne(card: Card, choices: readonly Choice[]): Promise<number> {
  let root = document.getElementById('trade');
  if (!root) { root = make('div'); root.id = 'trade'; document.body.appendChild(root); }
  const place = root;
  withdrawStanding();
  place.className = ''; place.innerHTML = '';
  const box = make('div', `tr-card tr-choice tr-has-x ${card.cls}`), row = make('div', 'tr-row');
  box.id = card.id;
  box.appendChild(make('div', 'tr-who', card.who));
  if (card.what) { const w = make('div', 'tr-what-asked'); w.innerHTML = card.what; box.appendChild(w); }
  box.appendChild(row);
  place.appendChild(box);
  cardState.open = card.id;
  // the gift card opens with a pop (src/ui/juice.ts)
  if (card.cls.split(' ').includes('gift-card')) pop(...middleOf(box));
  return new Promise((done) => {
    const end = (i: number) => {
      withdraws.delete(card.id);
      if (cardState.open === card.id) cardState.open = null;
      // the place is cleared only while this card is still in it: another card that took it keeps its own buttons
      if (box.parentElement === place) { place.className = 'hidden'; place.innerHTML = ''; }
      done(i);
    };
    withdraws.set(card.id, () => end(-2));
    choices.forEach((c, i) => {
      const b = make('button', `big tr-play${c.on ? ' on' : ''}`);
      b.id = c.id;
      for (const [k, v] of Object.entries(c.data ?? {})) b.dataset[k] = v;
      b.innerHTML = `<span class="ic">${c.icon}</span> ${c.text}`;
      b.addEventListener('click', () => end(i));
      row.appendChild(b);
    });
    // ✕: a small round button at the card's right edge (./trade.css .tr-x), not a choice as big as the others
    const x = make('button', 'big tr-bye tr-x');
    x.appendChild(icon('close'));
    x.id = card.closeId; x.setAttribute('aria-label', t('close'));
    x.addEventListener('click', () => end(-1));
    row.appendChild(x);
  });
}
