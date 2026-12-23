/**
 * The buttons of the potions (decision of 2026-11-19, the four of the worlds since 2026-12-15): one flask while she can walk, with
 * how many potions she has in all (the customer 2026-12-23: the row lay over the boost and over «Продовжити», a finger
 * aiming at them drank a potion). A tap on the flask opens the kinds, one button per kind she has or whose effect acts;
 * a tap on a kind drinks one and closes them, a touch anywhere else closes them too. Around a button whose effect acts a
 * ring shows the time left - round the flask, of the one that acts longest. In a task, on a card, on the start screen
 * and in a scene the flask is hidden.
 */
import type { SupplyId } from '../game/shop';
import { EFFECT_MAX, type EffectId } from '../game/supplies';
import type { Supplies } from '../game/supplyfx';
import { t, type Key, type SpokenKey } from './strings';

/** The picture of each kind on its button and its tile in the shop, and the colour of its bottle. */
export const SUPPLY_LOOK: Record<SupplyId, { icon: string; color: string }> = {
  // the potions of the worlds (part C2 of the cauldron): brewed only, each opens a place of its world
  bubbles: { icon: '🫧', color: '#9fe8ff' },
  firefly: { icon: '🏮', color: '#ffd166' },
  light: { icon: '🪶', color: '#ffc8f0' },
  cloud: { icon: '☁️', color: '#dfe9ff' },
  owl: { icon: '🦉', color: '#d9b98c' },
  abacus: { icon: '🧮', color: '#b8e0ff' },
};

/** The cat's line when an effect starts. */
const SAID: Partial<Record<EffectId, SpokenKey>> = {
  bubbles: 'sup_bubbles', firefly: 'sup_firefly', light: 'sup_light', cloud: 'sup_cloud',
};

/** What the row needs of the game. */
export interface SupplyRowHooks {
  /** The cat says a line (g.speech.line, as a hint). */
  say(key: SpokenKey): void;
}

/** The share of the ring round a button for the seconds left: a minute fills it. */
const ring = (left: number) => String(Math.min(1, left / EFFECT_MAX * 3));

/** Makes the flask and its kinds (once) and returns what draws them: called every frame with whether she can walk now. */
export function initSupplyRow(supplies: Supplies, hooks: SupplyRowHooks): (canMove: boolean) => void {
  const row = document.createElement('div');
  row.id = 'supplies';
  row.className = 'hidden';
  document.body.appendChild(row);
  supplies.onDrink((e) => { const k = SAID[e]; if (k) hooks.say(k); });
  let drawn = '', open = false;
  const setOpen = (on: boolean) => {
    open = on;
    // the button down stands where the kinds open: it is away meanwhile (src/style.css)
    document.body.classList.toggle('potions-open', on);
    row.querySelector('.flask')?.classList.toggle('open', on);
    row.querySelector('.kinds')?.classList.toggle('hidden', !on);
  };
  // a touch anywhere else - a step, a jump, a thing of the world - closes them
  document.addEventListener('pointerdown', (e) => { if (open && !row.contains(e.target as Node)) setOpen(false); }, true);

  return (canMove) => {
    const buttons = canMove ? supplies.buttons() : [];
    // The buttons are made anew only when a kind, a count or a state changed; the time left turns the rings of those that
    // stand: made anew every second, a button was gone from under the finger and its tap was lost.
    const key = buttons.map((b) => `${b.id}:${b.count}:${b.left > 0}:${b.refusal ?? ''}`).join(' ');
    if (key === drawn) {
      for (const b of buttons) if (b.left > 0) row.querySelector<HTMLElement>(`[data-id="${b.id}"]`)?.style.setProperty('--left', ring(b.left));
      if (buttons.length) row.querySelector<HTMLElement>('.flask')?.style.setProperty('--left', ring(Math.max(...buttons.map((b) => b.left))));
      return;
    }
    drawn = key;
    row.classList.toggle('hidden', buttons.length === 0);
    row.innerHTML = '';
    if (!buttons.length) { setOpen(false); return; }
    const all = buttons.reduce((n, b) => n + b.count, 0), longest = Math.max(...buttons.map((b) => b.left));
    const flask = document.createElement('button');
    flask.className = 'sup flask' + (longest > 0 ? ' on' : '');
    flask.dataset.id = 'flask';
    flask.style.setProperty('--c', '#e3c8ff');
    flask.style.setProperty('--left', ring(longest));
    flask.setAttribute('aria-label', t('supn_flask')); flask.title = t('supn_flask');
    flask.innerHTML = `<span class="ic">🧪</span>${all > 0 ? `<b>${all}</b>` : ''}`;
    flask.addEventListener('click', () => setOpen(!open));
    const kinds = document.createElement('div');
    kinds.className = 'kinds';
    row.append(flask, kinds);
    for (const b of buttons) {
      const look = SUPPLY_LOOK[b.id];
      const el = document.createElement('button');
      el.className = 'sup' + (b.left > 0 ? ' on' : '');
      el.dataset.id = b.id;
      el.style.setProperty('--c', look.color);
      el.style.setProperty('--left', ring(b.left));
      el.setAttribute('aria-label', t(`supn_${b.id}` as Key)); el.title = t(`supn_${b.id}` as Key);
      el.innerHTML = `<span class="ic">${look.icon}</span>${b.count > 0 ? `<b>${b.count}</b>` : ''}`;
      el.addEventListener('click', () => {
        supplies.drink(b.id);
        drawn = '';
        setOpen(false);
      });
      kinds.appendChild(el);
    }
    setOpen(open);
  };
}
