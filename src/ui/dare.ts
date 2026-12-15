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

/**
 * «А ще одну?» with the way on: after two games in a row with one resident «Далі» stands first - it closes the card and
 * the sparkles show the next friend - and «Так!» second. Resolves 'yes', 'no' or 'next'. The walkthrough's levers
 * (`moreAuto`) answer as for the plain card: its blocks never stand at «Далі».
 */
export async function askMore(emoji: string): Promise<'yes' | 'no' | 'next'> {
  if (moreAuto.once !== null || moreAuto.always !== null) return (await askOneMore(emoji)) ? 'yes' : 'no';
  const r = await ask(emoji, 'more', true);
  return r === 'next' ? 'next' : r ? 'yes' : 'no';
}

function ask(emoji: string, kind: 'harder' | 'more', next?: false): Promise<boolean>;
function ask(emoji: string, kind: 'harder' | 'more', next: true): Promise<boolean | 'next'>;
function ask(emoji: string, kind: 'harder' | 'more', next = false): Promise<boolean | 'next'> {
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
    if (next) {
      const b = make('button', 'big tr-play');
      b.id = 'more_next'; b.innerHTML = `<span class="ic">➡️</span> ${t('ok')}`;
      b.addEventListener('click', () => { place.className = 'hidden'; place.innerHTML = ''; dareState.open = false; dareState.ask = null; done('next'); });
      row.appendChild(b);
    }
    for (const [id, icon, key, yes] of [[ids[0], kind === 'harder' ? '💪' : '🎲', 'dare_yes', true], [ids[1], '🌙', 'dare_no', false]] as const) {
      const b = make('button', yes ? 'big tr-play' : 'big tr-bye');
      b.id = id; b.innerHTML = `<span class="ic">${icon}</span> ${t(key)}`;
      b.addEventListener('click', () => { place.className = 'hidden'; place.innerHTML = ''; dareState.open = false; dareState.ask = null; done(yes); });
      row.appendChild(b);
    }
  });
}
