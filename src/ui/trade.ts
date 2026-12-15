/**
 * The cards of a trade (PLAY-28, src/game/trade.ts), over the conversation:
 * - the choice of a character whose chain is finished and who asks for something today: «Грати», «Обмін», «Бувай»;
 * - the trade itself in pictures: what it takes (each kind with its number and dots, "у тебе 5 → залишиться 2", or
 *   "ще 1" when short - no red, no error sound), what it gives (the thing, the stars, or one rare find - PLAY-41),
 *   «Обміняти» and «Не зараз». «Обміняти» is off while the finds are short, or the stash has no room for the find it
 *   gives: nothing can be lost by a tap.
 */
import type { Save } from '../core/save';
import { canSpend, type Need } from '../game/stash';
import { giftItem, TRADE_STARS, tradeSums, type Offer } from '../game/trade';
import { findIcon } from './finds';
import { SUPPLY_LOOK } from './supplies';
import { stock, type WorldPotionId } from '../game/shop';
import { POTION_ASK_STARS } from '../game/potion-ask';
import type { WingsOffer } from '../game/world-wings';
import { withdrawStanding } from './choice-card';
import { ICON } from './shop';
import { t, tf, type Key } from './strings';
import './trade.css';

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** The name under a picture of a card: a find's with its number when more than one is meant (`find_<kind>`: "one|many"). */
export const findName = (kind: string, n = 1) => { const [one, many = one] = t(`find_${kind}` as Key).split('|'); return n > 1 ? `${many} ×${n}` : one; };
const giftName = (id: string) => t(`gift_${id}` as Key);
const name = (text: string) => make('span', 'tr-name', text);
/** Puts the gift's picture over its name (and its tag): one column beside the arrow. */
const named = (gift: HTMLElement, text: string, ...more: HTMLElement[]) => {
  const what = make('div', 'tr-what');
  what.append(gift.querySelector('.tr-gives')!, name(text), ...more);
  gift.appendChild(what);
};

/** What the walkthrough reads of an open card (?debug): 'choice' or 'trade', and the ask shown. */
export const tradeState: { open: 'choice' | 'trade' | 'potion' | 'wings' | null; offer: Offer | null } = { open: null, offer: null };

function card(): HTMLElement {
  let root = document.getElementById('trade');
  if (!root) { root = make('div'); root.id = 'trade'; document.body.appendChild(root); }
  withdrawStanding();
  root.className = ''; root.innerHTML = '';
  return root;
}
function shut(root: HTMLElement) { root.className = 'hidden'; root.innerHTML = ''; tradeState.open = null; tradeState.offer = null; }

export type TalkChoice = 'play' | 'trade' | 'bye' | 'next';

/** The choice of a character with an ask today; resolves with the button tapped. */
export function chooseTalk(emoji: string, next = false): Promise<TalkChoice> {
  const root = card(), box = make('div', 'tr-card tr-choice');
  box.appendChild(make('div', 'tr-who', emoji));
  const row = make('div', 'tr-row');
  box.appendChild(row);
  root.appendChild(box);
  tradeState.open = 'choice';
  return new Promise((done) => {
    // «Далі» first after two games in a row with one resident (src/game/next-lead.ts): it ends the talk, the sparkles show the way
    const buttons = [['play', '🎲', 'talk_play'], ['trade', '🔄', 'talk_trade'], ['bye', '👋', 'talk_bye']] as const;
    for (const [id, icon, key] of next ? [['next', '➡️', 'ok'] as const, ...buttons] : buttons) {
      const b = make('button', `big tr-${id}`);
      b.id = `talk_${id}`; b.innerHTML = `<span class="ic">${icon}</span> ${t(key)}`;
      b.addEventListener('click', () => { shut(root); done(id); });
      row.appendChild(b);
    }
  });
}

/** The gift of an ask, in a picture: the thing's or the stars (5 own, 15 far). */
const giftIcon = (o: Offer) => (o.gives === 'stars' ? `+${o.far ? TRADE_STARS.far : TRADE_STARS.own} ⭐`
  : ICON[giftItem(o)!] ?? '🎁');

/** The trade card; resolves true on «Обміняти» (the caller makes the trade), false on «Не зараз». */
export function openTrade(save: Save, emoji: string, o: Offer): Promise<boolean> {
  const root = card(), box = make('div', 'tr-card');
  const deal = make('div', 'tr-deal'), take = make('div', 'tr-take'), gift = make('div', 'tr-gift');
  gift.innerHTML = `<span class="tr-arrow">→</span><span class="tr-gives">${giftIcon(o)}</span>`;
  const thing = giftItem(o);
  if (thing !== undefined) named(gift, giftName(thing), make('span', 'tr-from', t('shop_trade')));
  for (const s of tradeSums(save, o)) {
    const k = make('div', 'tr-kind');
    k.dataset.kind = s.kind;
    k.innerHTML = `<span class="tr-need">${findIcon(s.kind)}</span>`;
    k.appendChild(name(findName(s.kind, s.need)));
    const dots = make('span', 'dots');
    for (let i = 0; i < s.need; i++) dots.appendChild(make('i', i < s.have ? 'have' : ''));
    k.appendChild(dots);
    k.appendChild(make('span', 'tr-sum', s.left === null ? tf('trade_short', { n: s.need - s.have }) : `${tf('trade_have', { n: s.have })} → ${tf('trade_left', { n: s.left })}`));
    take.appendChild(k);
  }
  deal.append(make('div', 'tr-who', emoji), take, gift);
  const row = make('div', 'tr-row');
  box.append(deal, row);
  root.appendChild(box);
  tradeState.open = 'trade'; tradeState.offer = o;
  return new Promise((done) => {
    const go = make('button', 'big tr-go', t('trade_go')), later = make('button', 'big tr-later', t('trade_later'));
    go.id = 'tradeGo'; later.id = 'tradeLater';
    go.toggleAttribute('disabled', !canSpend(save, o.need as Need));
    go.addEventListener('click', () => { shut(root); done(true); });
    later.addEventListener('click', () => { shut(root); done(false); });
    row.append(go, later);
  });
}

/**
 * A resident's ask of a potion (src/game/potion-ask.ts): the potion of her stock that goes (how many she has, or "ще 1"
 * - brewed in the cauldron), the stars that come; «Віддати» off while she has none. Resolves true on «Віддати».
 */
export function openPotionAsk(save: Save, emoji: string, potion: WorldPotionId): Promise<boolean> {
  const root = card(), box = make('div', 'tr-card');
  const deal = make('div', 'tr-deal'), take = make('div', 'tr-take'), gift = make('div', 'tr-gift');
  gift.innerHTML = `<span class="tr-arrow">→</span><span class="tr-gives">+${POTION_ASK_STARS} ⭐</span>`;
  const have = stock(save, potion), k = make('div', 'tr-kind');
  k.dataset.potion = potion;
  k.innerHTML = `<span class="tr-need">${SUPPLY_LOOK[potion].icon}</span>`;
  k.appendChild(name(t(`brew_${potion}` as Key)));
  const dots = make('span', 'dots');
  dots.appendChild(make('i', have > 0 ? 'have' : ''));
  k.appendChild(dots);
  k.appendChild(make('span', 'tr-sum', have > 0 ? `${tf('trade_have', { n: have })} → ${tf('trade_left', { n: have - 1 })}` : tf('trade_short', { n: 1 })));
  take.appendChild(k);
  deal.append(make('div', 'tr-who', emoji), take, gift);
  const row = make('div', 'tr-row');
  box.append(deal, row);
  root.appendChild(box);
  tradeState.open = 'potion'; tradeState.offer = null;
  return new Promise((done) => {
    const go = make('button', 'big tr-go', t('potion_give')), later = make('button', 'big tr-later', t('trade_later'));
    go.id = 'tradeGo'; later.id = 'tradeLater';
    go.toggleAttribute('disabled', have === 0);
    go.addEventListener('click', () => { shut(root); done(true); });
    later.addEventListener('click', () => { shut(root); done(false); });
    row.append(go, later);
  });
}

/**
 * A resident's wings of its world (src/game/world-wings.ts): what goes - one potion of its world from her stock and the
 * stars it asks (each with how many she has, or "ще N" when short: no red, no error sound) - and the wings that come;
 * «Обміняти» off while anything is short: nothing can be lost by a tap. Resolves true on «Обміняти».
 */
export function openWingsAsk(save: Save, emoji: string, o: WingsOffer): Promise<boolean> {
  const root = card(), box = make('div', 'tr-card');
  const deal = make('div', 'tr-deal'), take = make('div', 'tr-take'), gift = make('div', 'tr-gift');
  gift.innerHTML = `<span class="tr-arrow">→</span><span class="tr-gives">${ICON[o.wings] ?? '🪽'}</span>`;
  named(gift, giftName(o.wings), make('span', 'tr-from', t('shop_trade')));
  const have = stock(save, o.potion), p = make('div', 'tr-kind');
  p.dataset.potion = o.potion;
  p.innerHTML = `<span class="tr-need">${SUPPLY_LOOK[o.potion].icon}</span>`;
  p.appendChild(name(t(`brew_${o.potion}` as Key)));
  const dots = make('span', 'dots');
  dots.appendChild(make('i', have > 0 ? 'have' : ''));
  p.appendChild(dots);
  p.appendChild(make('span', 'tr-sum', have > 0 ? `${tf('trade_have', { n: have })} → ${tf('trade_left', { n: have - 1 })}` : tf('trade_short', { n: 1 })));
  const st = make('div', 'tr-kind');
  st.dataset.price = String(o.price);
  st.innerHTML = `<span class="tr-need">⭐${o.price}</span>`;
  st.appendChild(name(t('find_stars')));
  st.appendChild(make('span', 'tr-sum', save.stars >= o.price ? `${tf('trade_have', { n: save.stars })} → ${tf('trade_left', { n: save.stars - o.price })}` : tf('trade_short', { n: o.price - save.stars })));
  take.append(p, st);
  deal.append(make('div', 'tr-who', emoji), take, gift);
  const row = make('div', 'tr-row');
  box.append(deal, row);
  root.appendChild(box);
  tradeState.open = 'wings'; tradeState.offer = null;
  return new Promise((done) => {
    const go = make('button', 'big tr-go', t('trade_go')), later = make('button', 'big tr-later', t('trade_later'));
    go.id = 'tradeGo'; later.id = 'tradeLater';
    go.toggleAttribute('disabled', have === 0 || save.stars < o.price);
    go.addEventListener('click', () => { shut(root); done(true); });
    later.addEventListener('click', () => { shut(root); done(false); });
    row.append(go, later);
  });
}
