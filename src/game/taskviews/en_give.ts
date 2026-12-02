/**
 * The panel show of "give me what I ask" (../tasks/en_give.ts, Season 2, step 3): Pip's basket, a button 🔊 that says his
 * ask again, and the things in a row. A thing he asked for flies into the basket and stays there; another shakes and
 * stays where it is. A thing of a colour is a shape of its own filled with it (an emoji cannot be coloured); a thing
 * asked with no colour is drawn as itself.
 * The hint: rung 1 - he says it again; rung 2 - over the basket, the card of the ask, part by part: a dot for each thing,
 * a spot of its colour, the thing in that colour; rung 3 - the next thing to give pulses.
 */
import { en_give, type EnGiveSpec, type GiveColour, type GiveItem } from '../tasks/en_give';
import { enVoice } from '../../s2/types';
import { PICTURE, type Picture } from '../../s2/pictures';
import { el, tap, type PanelCtx } from './panel';
import { SHAKE_BACK_MS, hintOf } from './flow';
import './en_give.css';

/** The colours of the things, as the book's spots of them (src/s2/pictures.ts). */
const COLOUR: Readonly<Record<GiveColour, string>> = { red: '#e8413c', yellow: '#ffd23f', pink: '#ff8fc8', green: '#4cba5a', blue: '#3f8cff' };
/** The shapes of the things that come in a colour: one path each, in a 24 x 24 box. */
const SHAPE: Readonly<Record<string, string>> = {
  star: 'M12 2l2.9 6.2 6.8.8-5 4.6 1.4 6.7L12 16.9 5.9 20.3l1.4-6.7-5-4.6 6.8-.8z',
  balloon: 'M12 2c4.1 0 7 3.2 7 7.2 0 4.3-3.4 8-7 8.8-3.6-.8-7-4.5-7-8.8C5 5.2 7.9 2 12 2zm-1 16h2l1 2h-4z',
  sweet: 'M8 8.5a4.5 4.5 0 1 1 8 0 4.5 4.5 0 1 1-8 0zM8.3 10.8 3 7.5v9zM15.7 10.8 21 7.5v9z',
  flower: 'M12 9a3 3 0 1 1 0 .01M12 2a3 3 0 0 1 0 6 3 3 0 0 1 0-6zm0 14a3 3 0 0 1 0 6 3 3 0 0 1 0-6zM5 9a3 3 0 0 1 6 0 3 3 0 0 1-6 0zm8 0a3 3 0 0 1 6 0 3 3 0 0 1-6 0z',
  apple: 'M12 7c-2-1.5-7-1.5-7 4.5 0 5 3.5 9.5 7 8.5 3.5 1 7-3.5 7-8.5 0-6-5-6-7-4.5zM12 7c0-2 1-3.5 3-4',
};

/** A thing: its shape in its colour, or itself - a button on the panel, a picture in the basket and on the card. */
export function thing(it: GiveItem, tag: 'button' | 'span' = 'button'): HTMLElement {
  const b = el(tag, tag === 'button' ? 'it big give-it' : 'give-pic');
  b.dataset.word = it.word;
  if (it.colour) {
    b.dataset.colour = it.colour;
    b.innerHTML = `<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="${SHAPE[it.word]}" fill="${COLOUR[it.colour]}" stroke="rgba(0,0,0,.25)" stroke-width=".8"/></svg>`;
  } else b.textContent = ((PICTURE as Readonly<Record<string, Picture>>)[it.word] as { emoji: string }).emoji;
  return b;
}

export function enGiveView(spec: EnGiveSpec, c: PanelCtx) {
  const st = en_give.start(spec), b = spec.body;
  const say = () => { void enVoice().say(spec.screen.en); };
  const again = el('button', 'en-again', '🔊');
  again.setAttribute('aria-label', 'again');
  tap(again, say);
  const basket = el('div', 'give-basket');
  basket.appendChild(el('span', 'give-bowl', '🧺'));
  const top = el('div', 'give-top');
  top.append(again, basket);
  c.stage.appendChild(top);
  const row = el('div', 'give-row');
  const list = b.items.map((it, i) => {
    const e = thing(it);
    tap(e, () => {
      if (!c.alive) return;
      const out = en_give.answer(spec, st, i);
      if (out === 'ignored') return;
      // a thing not asked shakes and stays, and may be tapped again (two of another thing: rung 3 needs a third mistake)
      if (out === 'wrong') { c.wrong(e); setTimeout(() => e.classList.remove('no'), SHAKE_BACK_MS); return; }
      // into the basket as a picture: the button leaves the row
      e.remove();
      basket.appendChild(thing(it, 'span'));
      if (out === 'right') c.right();
    });
    row.appendChild(e);
    return e;
  });
  c.stage.appendChild(row);
  c.cheat = () => { for (const i of en_give.solution(spec, st)) list[i].dispatchEvent(new PointerEvent('pointerdown')); };
  c.hint = hintOf(spec.hint, null, {
    replay: say,
    askCard: () => {
      if (basket.querySelector('.give-card')) return;
      const card = el('div', 'give-card');
      b.parts.forEach((p) => {
        const part = el('span', 'give-part');
        const dots = el('span', 'give-dots', '●'.repeat(p.n));
        part.appendChild(dots);
        if (p.colour) { const spot = el('span', 'give-spot'); spot.style.background = COLOUR[p.colour]; part.appendChild(spot); }
        // the thing in the colour of its part: an apple drawn as itself is red, and she was asked for yellow ones
        part.appendChild(thing({ word: b.word, colour: p.colour }, 'span'));
        card.appendChild(part);
      });
      basket.prepend(card);
    },
    pulseNext: () => { const next = en_give.solution(spec, st)[0]; if (next !== undefined) list[next].classList.add('pulse'); },
  });
}
