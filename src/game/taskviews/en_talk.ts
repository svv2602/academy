/**
 * The panel show of "answer the guest" (../tasks/en_talk.ts, Season 2, step 3): what the question is about (a picture,
 * as many of it as asked about; nothing for a greeting), a button 🔊 that asks the question again, and the answers -
 * each a card with its picture and its English words, and beside it a button 🔊 that has the book's voice read it (the
 * customer's 5б of 2026-12-02). Hearing an answer chooses nothing; a tap on the card is the choice. The right one: the
 * book reads it once more.
 * The hint: rung 1 - the question again, nothing shown; rung 2 - what it is about outlined (a greeting has nothing to
 * outline: the question is written in the language of the game), a yes / no answer gets 👍 / 👎, a number its dots;
 * rung 3 - the right answer pulses.
 */
import { en_talk, type EnTalkSpec, type TalkAnswer } from '../tasks/en_talk';
import { enVoice } from '../../s2/types';
import { EN } from '../../s2/strings-en';
import { lang } from '../../ui/strings';
import { el, pulseOf, tap, type PanelCtx } from './panel';
import { SHAKE_BACK_MS, hintOf } from './flow';
import { picture } from './en_tap';
import './en_talk.css';

/**
 * The picture of each answer: an emoji, a spot of a colour, or none - a yes / no or a number has no picture of its own
 * (they get 👍 / 👎 and dots on rung 2 of the hint).
 */
export const ANSWER_PIC: Readonly<Record<string, string | { colour: string } | null>> = {
  wb_w_hello: '🙋', wb_p_goodbye: '👋', ans_good_night: '🌙', ans_cake: '🍰', ans_welcome: '🤗', ans_fine: '😊',
  ans_fish: '🐟', ans_star: '⭐', ans_please: '😋',
  wb_p_yellow: { colour: '#ffd23f' }, wb_p_blue: { colour: '#3f8cff' }, wb_p_pink: { colour: '#ff8fc8' }, ans_blue: { colour: '#3f8cff' },
  ans_yes_is: null, ans_no_isnt: null, ans_yes_can: null, ans_no_cant: null, ans_yes_do: null, ans_yes_am: null,
  wb_w_two: null, wb_w_three: null, wb_w_five: null, ans_five: null,
};

/** An answer's card: its picture and its English words. */
function card(a: TalkAnswer): HTMLElement {
  const b = el('button', 'it talk-card');
  b.dataset.clip = a.clip;
  const pic = ANSWER_PIC[a.clip];
  if (typeof pic === 'string') b.appendChild(el('span', 'talk-pic', pic));
  else if (pic) { const s = el('span', 'talk-pic talk-colour'); s.style.background = pic.colour; b.appendChild(s); }
  const words = el('span', 'talk-words', EN.get(a.clip)?.text ?? '');
  words.lang = 'en';
  b.appendChild(words);
  return b;
}

export function enTalkView(spec: EnTalkSpec, c: PanelCtx) {
  const st = en_talk.start(spec), b = spec.body;
  const say = () => { void enVoice().say(spec.screen.en); };
  const again = el('button', 'en-again', '🔊');
  again.setAttribute('aria-label', 'again');
  tap(again, say);
  const top = el('div', 'talk-top');
  top.appendChild(again);
  let about: HTMLElement | null = null;
  if (b.about) {
    about = el('span', 'talk-about');
    for (let k = 0; k < (b.about.n ?? 1); k++) about.appendChild(picture(b.about.word, 'span'));
    top.appendChild(about);
  }
  c.stage.appendChild(top);
  const row = el('div', 'talk-row');
  const list = b.options.map((a, i) => {
    const one = el('div', 'talk-ans');
    const choice = card(a);
    tap(choice, () => {
      // a wrong answer shakes and comes back (two answers on levels 1-3: rung 3 needs a third mistake)
      if (en_talk.answer(spec, st, i) !== 'right') { choice.classList.add('no'); c.wrong(choice); setTimeout(() => choice.classList.remove('no'), SHAKE_BACK_MS); return; }
      if (!c.alive) return;
      choice.classList.add('yes');
      void enVoice().say(a.clip);
      c.right();
    });
    const hear = el('button', 'talk-hear', '🔊');
    hear.setAttribute('aria-label', 'hear');
    tap(hear, () => { void enVoice().say(a.clip); });
    one.append(choice, hear);
    row.appendChild(one);
    return choice;
  });
  c.stage.appendChild(row);
  const right = list[b.answer];
  c.cheat = () => right.dispatchEvent(new PointerEvent('pointerdown'));
  c.hint = hintOf(spec.hint, pulseOf(right), {
    replay: say,
    markAbout: () => {
      if (c.stage.querySelector('.talk-mark')) return;
      if (about) about.classList.add('outline');
      else {
        const q = el('span', 'talk-q talk-mark', EN.get(spec.screen.en[0])?.[lang] ?? '');
        top.appendChild(q);
      }
      b.options.forEach((a, i) => {
        const m = a.means, to = list[i];
        if (m === 'yes' || m === 'no') to.prepend(el('span', 'talk-pic talk-mark', m === 'yes' ? '👍' : '👎'));
        else if (m && typeof m === 'object') to.prepend(el('span', 'talk-dots talk-mark', '●'.repeat(m.n)));
      });
      if (about) about.classList.add('talk-mark');
    },
  });
}
