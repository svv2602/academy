/**
 * The panel show of "read it to the guest" (../tasks/tell.ts, Season 2, step 3): Pip's sign on a little board - in
 * Ukrainian whatever the language of the game (В5), with the Russian one its translation a small caption under it - and
 * the pictures. The right one shown, Pip says its word in English and thanks her (his clips: Isabella's until Zephyr
 * records them, R32); the panel ends as every one does (WON_MAX_MS), his words go on over the world.
 * The hint is the note's: rung 1 lights the words one by one, rung 2 the key words after the cat's "read it again,
 * slowly", rung 3 pulses the right picture after "look at what glows".
 */
import { tell, type TellSpec } from '../tasks/tell';
import { enVoice } from '../../s2/types';
import { lang } from '../../ui/strings';
import { el, pulseOf, tap, wait, type PanelCtx } from './panel';
import { SHAKE_BACK_MS, hintOf } from './flow';
import { WORD_MS } from './note';
import './tell.css';

const bare = (w: string) => w.replace(/^[^\p{L}ʼ']+|[^\p{L}ʼ']+$/gu, '');

export function tellView(spec: TellSpec, c: PanelCtx) {
  const st = tell.start(spec), b = spec.body;
  const sign = el('div', b.look === 'scroll' ? 'tell-sign tell-scroll' : 'tell-sign');
  sign.dataset.tell = b.id;
  const text = el('p', 'tell-read');
  text.lang = 'uk';
  const words = b.uk.split(' ').map((w, i) => {
    if (i) text.appendChild(document.createTextNode(' '));
    const s = el('span', 'tell-w', w);
    text.appendChild(s);
    return s;
  });
  sign.appendChild(text);
  if (lang === 'ru') sign.appendChild(el('small', 'tell-ru', b.ru));
  c.stage.appendChild(sign);
  const row = el('div', 'tell-row');
  const list = b.options.map((o, i) => {
    const p = el('button', 'it big tell-pic', o);
    tap(p, () => {
      // a wrong picture shakes and comes back (three pictures on level 1: rung 3 needs a third mistake)
      if (tell.answer(spec, st, i) !== 'right') { p.classList.add('no'); c.wrong(p); setTimeout(() => p.classList.remove('no'), SHAKE_BACK_MS); return; }
      if (!c.alive) return;
      p.classList.add('yes');
      if (b.pip) void enVoice().say(b.pip.after);
      c.right();
    });
    row.appendChild(p);
    return p;
  });
  c.stage.appendChild(row);
  const right = list[b.answer];
  c.cheat = () => right.dispatchEvent(new PointerEvent('pointerdown'));
  c.hint = hintOf(spec.hint, pulseOf(right), {
    readAlong: () => {
      const round = c.wrongs;
      void (async () => {
        for (const w of words) {
          if (!c.alive || c.wrongs !== round) break;
          w.classList.add('lit');
          await wait(WORD_MS);
          w.classList.remove('lit');
        }
      })();
    },
    slowly: () => { for (const w of words) if (b.key.includes(bare(w.textContent ?? ''))) w.classList.add('key'); },
  });
}
