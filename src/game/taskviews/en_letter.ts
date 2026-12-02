/**
 * The panel show of "the first letter" (../tasks/en_letter.ts, Season 2, step 3): the picture, a button 🔊 that says
 * "What letter?" and the word again, and the letters to choose from, each a capital and a small one ("Oo"). The right one
 * found, the book's voice says "O — owl!" (it goes on over the world once the panel has ended, as every English line).
 * The hint: rung 1 - the question and the word again, nothing shown; rung 2 - the word written under the picture, its
 * first letter outlined; rung 3 - the right letter pulses.
 */
import { en_letter, letterClip, type EnLetterSpec } from '../tasks/en_letter';
import { enVoice } from '../../s2/types';
import { el, pulseOf, tap, type PanelCtx } from './panel';
import { SHAKE_BACK_MS, hintOf } from './flow';
import { picture } from './en_tap';
import './en_letter.css';

export function enLetterView(spec: EnLetterSpec, c: PanelCtx) {
  const st = en_letter.start(spec), b = spec.body;
  const say = () => { void enVoice().say(spec.screen.en); };
  const again = el('button', 'en-again', '🔊');
  again.setAttribute('aria-label', 'again');
  tap(again, say);
  const pic = picture(b.word, 'span');
  pic.classList.add('letter-pic');
  const top = el('div', 'letter-top');
  top.append(again, pic);
  c.stage.appendChild(top);
  const row = el('div', 'letter-row');
  const list = b.letters.map((l, i) => {
    const btn = el('button', 'it big letter-it', `${l}${l.toLowerCase()}`);
    btn.lang = 'en';
    btn.dataset.letter = l;
    tap(btn, () => {
      // a wrong letter shakes and comes back (two or three letters: rung 3 needs a third mistake)
      if (en_letter.answer(spec, st, i) !== 'right') { btn.classList.add('no'); c.wrong(btn); setTimeout(() => btn.classList.remove('no'), SHAKE_BACK_MS); return; }
      if (!c.alive) return;
      btn.classList.add('yes');
      void enVoice().say(letterClip(b.word));
      c.right();
    });
    row.appendChild(btn);
    return btn;
  });
  c.stage.appendChild(row);
  const right = list[b.answer];
  c.cheat = () => right.dispatchEvent(new PointerEvent('pointerdown'));
  c.hint = hintOf(spec.hint, pulseOf(right), {
    replay: say,
    showWord: () => {
      if (pic.querySelector('.letter-word')) return;
      const w = el('span', 'letter-word');
      w.lang = 'en';
      w.append(el('b', 'letter-first', b.word[0]), document.createTextNode(b.word.slice(1)));
      pic.appendChild(w);
    },
  });
}
