/**
 * The card of «А складніше зможеш?» (LEARN-28, src/game/dare.ts), over the conversation: the character who asks and
 * two buttons, «Так!» and «Іншим разом». Nothing is lost by either: the second only puts the harder example off.
 * Drawn as the choice card of a trade (./trade.css, the same place on the screen); each button is 52 px high.
 */
import { withdrawStanding } from './choice-card';
import { t } from './strings';
import './trade.css';

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** Whether the card is up, and which: what the walkthrough reads (?debug). */
export const dareState: { open: boolean; ask: 'harder' | 'more' | null } = { open: false, ask: null };

/** Shows the card of the character `emoji`; resolves true on «Так!», false on «Іншим разом». */
export function askHarder(emoji: string): Promise<boolean> { return ask(emoji, 'harder'); }

/**
 * «А ще одну?» (the customer's plan of 2026-12-11, item 1): a resident met after its chain asks before a game again
 * (its words of a meeting again are the question); the same card, «Так!» with a die. «Іншим разом» - nothing is lost.
 */
export function askOneMore(emoji: string): Promise<boolean> {
  if (moreAuto.once !== null) { const yes = moreAuto.once; moreAuto.once = null; return Promise.resolve(yes); }
  if (moreAuto.always !== null) return Promise.resolve(moreAuto.always);
  return ask(emoji, 'more');
}

/**
 * The walkthrough's lever of «А ще одну?» (?debug only, src/game/debug.ts `__game.more`): `always` - the answer given
 * without the card (held: «Іншим разом»), `once` - the answer of the next card alone (a block that plays a game again).
 * Both null in the game: the card is always shown.
 */
export const moreAuto: { always: boolean | null; once: boolean | null } = { always: null, once: null };

function ask(emoji: string, kind: 'harder' | 'more'): Promise<boolean> {
  let root = document.getElementById('trade');
  if (!root) { root = make('div'); root.id = 'trade'; document.body.appendChild(root); }
  const place = root;
  withdrawStanding();
  place.className = ''; place.innerHTML = '';
  const box = make('div', `tr-card tr-choice ${kind === 'harder' ? 'dare-card' : 'more-card'}`), row = make('div', 'tr-row');
  box.appendChild(make('div', 'tr-who', emoji));
  box.appendChild(row);
  place.appendChild(box);
  dareState.open = true; dareState.ask = kind;
  const ids = kind === 'harder' ? ['dare_yes', 'dare_no'] : ['more_yes', 'more_no'];
  return new Promise((done) => {
    for (const [id, icon, key, yes] of [[ids[0], kind === 'harder' ? '💪' : '🎲', 'dare_yes', true], [ids[1], '🌙', 'dare_no', false]] as const) {
      const b = make('button', yes ? 'big tr-play' : 'big tr-bye');
      b.id = id; b.innerHTML = `<span class="ic">${icon}</span> ${t(key)}`;
      b.addEventListener('click', () => { place.className = 'hidden'; place.innerHTML = ''; dareState.open = false; dareState.ask = null; done(yes); });
      row.appendChild(b);
    }
  });
}
