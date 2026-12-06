/**
 * The answer typed in digits (LEARN-29; the customer's «годится» of 2026-11-27, Q20: a choice of three may be guessed):
 * from level 6 on - the numbers to 100 (LEARN-44) - a numerical answer is typed on a panel of digits, not picked out of a
 * few. The panel: a window of the number typed, the digits 0-9, ⌫ to take the last one back and ✓ to give the answer;
 * every key 44 x 44 at least, and the panel fits the phone held sideways (832 x 384) with the example over it: one row
 * there, two on a phone held upright. ✓ with the window empty does nothing; a wrong number is a mistake as a wrong choice
 * is - the window shakes and empties, the hint goes on by its rungs. Rung 3 lights the answer in the window of the panel,
 * in the place of "?" (`.np-ans`: what `pulseOf` of the show lights) - the child still types it herself; once she types,
 * her digits stand there. Not a line over the panel: it would lie over the picture of a count, which is a button.
 * The right number flies into the example's "?" as a choice does (./fly.ts). Drawn by `numpad.css`.
 */
import { el, tap, type PanelCtx } from './panel';
import { flyRight, flyWrong, type Slot } from './fly';
import './numpad.css';

/** The most digits a number of the ladder has (100). */
export const MAX_DIGITS = 3;
/** The keys of the panel, in their order: 1-9, 0, then erase and done. */
export const KEYS: readonly string[] = [...'1234567890', '⌫', '✓'];

/**
 * The panel of digits in the place of the answer buttons, for a task whose answer is `answer`; `right` judges a number.
 * Returns the element that lights the answer (rung 3 of the hint pulses it in the window); it gets a `pointerdown` when
 * the right number is given, as an answer button does - the shows open their pictures by that.
 */
export function numpad(c: PanelCtx, answer: number, right: (v: number) => boolean, slot?: Slot): HTMLElement {
  const pad = el('div', 'np'), win = el('div', 'np-win'), ans = el('span', 'np-ans', String(answer)), keys = el('div', 'np-keys');
  const typed = el('span', 'np-typed');
  // the window: what she typed; empty - "?", or the answer lit by rung 3 in its place (numpad.css)
  win.append(typed, ans, el('span', 'np-q', '?'));
  pad.append(win, keys);
  let text = '';
  const show = () => { typed.textContent = text; win.classList.toggle('empty', text === ''); };
  show();
  const press = (k: string) => {
    if (!c.alive) return;
    if (k === '⌫') { text = text.slice(0, -1); show(); return; }
    if (k === '✓') {
      if (!text) return;
      const v = Number(text), fly = slot && c.alive;
      if (right(v)) {
        win.classList.add('yes');
        ans.dispatchEvent(new PointerEvent('pointerdown'));
        c.right(fly ? flyRight(win, slot) : 0);
        return;
      }
      if (fly) flyWrong(win, slot);
      c.wrong(win);
      // the window shakes, then empties for the next try (the shake of .no is 0.35 s)
      setTimeout(() => { win.classList.remove('no'); if (c.alive) { text = ''; show(); } }, 400);
      return;
    }
    // a digit: a leading 0 gives its place to the next digit; no more than MAX_DIGITS
    if (text === '0') text = '';
    if (text.length < MAX_DIGITS) text += k;
    show();
  };
  for (const k of KEYS) {
    const b = el('button', k === '✓' ? 'np-key np-ok' : k === '⌫' ? 'np-key np-back' : 'np-key', k);
    b.dataset.key = k;
    tap(b, () => press(k));
    keys.appendChild(b);
  }
  c.opts.appendChild(pad);
  c.opts.classList.add('typed');
  c.cheat = () => { text = ''; for (const d of String(answer)) press(d); press('✓'); };
  return ans;
}
