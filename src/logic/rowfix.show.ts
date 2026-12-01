/**
 * The panel show of a row of figures with a hole or a mistake (LEARN-33): the figures in a row; a hole is a "?" with
 * three figures to choose from, a row with a wrong figure is touched itself - every figure of it is a button.
 * Rung 2 of the hint (the lines of "pattern"): the links of the row are underlined - of the colour; in a row of two
 * features of the colour first, then of the shape. Nothing pulses: that is rung 3.
 */
import { el, options, pulseOf, tap, wait, type PanelCtx } from '../game/taskviews/panel';
import { shapeEl } from '../game/taskviews/shapes';
import { rowfix, type RowfixSpec } from './rowfix';
import { shownHint, stillOn } from './show';

/** ms the links of the colour stay before the links of the shape take their place (a row of two features). */
export const SECOND_MS = 2200;

export function rowfixShow(spec: RowfixSpec, c: PanelCtx) {
  const { form, row, at, answer, unit } = spec.body, err = form === 'err', [cu, su] = unit.split('/');
  c.stage.classList.add('lg-row');
  const cells = row.map((key, i) => {
    const hole = !err && i === at;
    const x = el(err ? 'button' : 'span', `it still ${hole ? 'q' : 'fig'}`, hole ? '?' : '');
    if (!hole) x.appendChild(shapeEl(key));
    x.dataset.i = String(i);
    c.stage.appendChild(x);
    return x;
  });
  let ok: HTMLElement;
  if (err) {
    ok = cells[at];
    cells.forEach((x, i) => tap(x, () => {
      if (!c.alive) return;
      if (rowfix.answer(spec, null, i) !== 'right') { x.classList.add('no'); setTimeout(() => x.classList.remove('no'), 400); c.wrong(); return; }
      // the right figure takes the place of the wrong one
      x.replaceChildren(shapeEl(answer)); x.classList.add('yes'); c.right();
    }));
    c.cheat = () => ok.dispatchEvent(new PointerEvent('pointerdown'));
  } else {
    ok = options(c, spec.body.options, (v) => rowfix.answer(spec, null, v) === 'right', { at: () => cells[at], row: () => cells });
    [...c.opts.children].forEach((b, i) => { b.textContent = ''; b.appendChild(shapeEl(spec.body.options[i], '1.3em')); });
  }
  const links = async () => {
    const on = stillOn(c);
    cells.forEach((x, i) => { x.dataset.u = String(i % cu.length); });
    c.stage.classList.add('units');
    if (su.length < 2) return;
    await wait(SECOND_MS);
    if (on()) cells.forEach((x, i) => { x.dataset.u = String(i % su.length); });
  };
  c.hint = shownHint(spec.hint, pulseOf(ok), { markUnits: () => { void links(); } });
}
