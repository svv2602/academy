/**
 * The answer of addition and of take away on the panel, and «Перевір мене!» (src/game/cat-check.ts): the same example
 * worked out by the cat. His number stands in the place of the answer on a card with his paw, under it «✓ Правильно» and
 * «Виправити». His number wrong and she mends it - it is crossed out, and the answers to choose (or the digits to type)
 * take the place of the two buttons; the answer goes into the card. Either button pressed amiss is a mistake as a wrong
 * answer is: the cat says «Порахуймо разом ще раз.», and the task's own hint, always true, goes on by its rungs - the
 * third lights the right button, then the right answer. Drawn by `check.css`.
 */
import { t } from '../../ui/strings';
import { icon } from '../../ui/icons';
import type { CatCheck } from '../tasks/types';
import { el, options, pulseOf, tap, type PanelCtx } from './panel';
import { FLY_MS, type Slot } from './fly';
import './check.css';

/**
 * What the show gives of its answer: the numbers to choose from, what judges one, and what opens as the right one is given;
 * `after` - of a show with no "?" (the basket of a take away): the last of its row, the cat's number stands by it.
 */
export interface Answering { values: readonly number[]; right: (v: number) => boolean; open: () => void; slot?: Slot; after?: HTMLElement; check?: CatCheck }

/** The answers of the show (`options`), or the cat's answer to check; returns what lights the right one (rung 3). */
export function answering(c: PanelCtx, o: Answering): (() => void) | null {
  if (o.check) return checking(c, o, o.check);
  const ok = options(c, o.values, o.right, o.slot);
  ok.addEventListener('pointerdown', o.open);
  return pulseOf(ok);
}

function checking(c: PanelCtx, o: Answering, check: CatCheck): () => void {
  // the cat's number: in the place of "?" of the show, or - a take away has none - after its basket. Its "=" in one piece
  // with it, never parted by a line: an emoji of Android is a quarter wider than a Mac's, and "5 + 5 =" had its 9 below
  c.stage.classList.add('checked');
  const q = o.slot?.at() ?? null, at = q ?? el('span'), row = el('span', 'claim-row');
  const before = q ? q.previousElementSibling : null, line = q ? (before ? [before] : []) : [...(o.after ? [o.after] : []), el('span', 'sign', '=')];
  const place = q ?? o.after;
  if (place) place.replaceWith(row); else c.stage.append(row);
  row.append(...line, at);
  at.className = 'claim'; at.textContent = String(check.claim);
  const slot: Slot = { at: () => at, row: o.slot?.row ?? (() => [at]) };
  const isRight = check.right;
  let lit: HTMLElement;

  /** The buttons go once the task is done: the cat's thanks are heard over the example alone. */
  const clear = (ms: number) => { setTimeout(() => { if (at.isConnected) c.opts.replaceChildren(); }, ms); };
  const mend = () => {
    c.mending = true;
    at.classList.add('off');
    c.opts.replaceChildren();
    lit = options(c, check.options, o.right, slot);
    lit.addEventListener('pointerdown', () => { o.open(); clear(FLY_MS); });
  };
  // the abacus has the task drawn again while she is mending: she goes on from there
  if (c.mending) { mend(); return () => pulseOf(lit)?.(); }

  const yes = el('button', 'opt ck ck-yes'), fix = el('button', 'opt ck ck-fix');
  yes.append(icon('check'), el('span', '', t('check_yes')));
  fix.append(el('span', '', t('check_fix')));
  lit = isRight ? yes : fix;
  tap(yes, () => {
    if (!c.alive) return;
    if (!isRight) { c.wrong(yes); return; }
    at.classList.add('got'); o.open(); c.right(); clear(FLY_MS);
  });
  tap(fix, () => {
    if (!c.alive) return;
    if (isRight) { c.wrong(fix); return; }
    c.own = c.wrongs;   // she goes on by herself: what a hint said before has still to show does not come over it
    mend();
    void c.hooks.cat?.('check_found');
  });
  c.opts.append(yes, fix);
  const solve = () => { lit.dispatchEvent(new PointerEvent('pointerdown')); if (!isRight && c.cheat !== solve) c.cheat(); };
  c.cheat = solve;
  return () => pulseOf(lit)?.();
}
