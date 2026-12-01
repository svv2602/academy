/**
 * The panel show of a table of two rules (LEARN-33): the cells of the table, each with its figures, a "?" in the empty
 * one, and four pictures to choose from. Rung 2 of the hint (`lh2_matrix`): the row of the empty cell is framed, then
 * its column takes the frame - what the row has in common, then what the column has. Nothing pulses: that is rung 3.
 */
import { el, options, pulseOf, wait, type PanelCtx } from '../game/taskviews/panel';
import { shapeEl } from '../game/taskviews/shapes';
import { figure } from '../game/tasks/odd';
import { cellOf, matrix, type MatrixSpec } from './matrix';
import { shownHint, stillOn } from './show';

/** ms the frame of the row stays before the column takes it. */
export const SECOND_MS = 2200;

/** The figures of a cell: `n` alike, drawn smaller the more there are. */
function draw(into: HTMLElement, key: string) {
  const cell = cellOf(key), fig = figure(cell.color, cell.shape, cell.small);
  into.dataset.cell = key;
  for (let i = 0; i < cell.n; i++) into.appendChild(shapeEl(fig, cell.n === 1 ? '74%' : '44%'));
}

export function matrixShow(spec: MatrixSpec, c: PanelCtx) {
  const { size, cells, at } = spec.body;
  c.stage.classList.add('lg-side');
  const table = el('div', 'lg-mx');
  table.style.setProperty('--n', String(size));
  const shown = cells.map((key, i) => {
    const x = el('span', `lg-cell${i === at ? ' q' : ''}`, i === at ? '?' : '');
    if (i !== at) draw(x, key);
    table.appendChild(x);
    return x;
  });
  c.stage.appendChild(table);
  const ok = options(c, spec.body.options, (v) => matrix.answer(spec, null, v) === 'right', { at: () => shown[at], row: () => shown });
  [...c.opts.children].forEach((b, i) => { b.textContent = ''; b.classList.add('lg-pick'); draw(b as HTMLElement, spec.body.options[i]); });
  const frames = async () => {
    const on = stillOn(c), r = Math.floor(at / size), col = at % size;
    shown.forEach((x, i) => { x.classList.toggle('line', Math.floor(i / size) === r); });
    table.dataset.line = 'row';
    await wait(SECOND_MS);
    if (!on()) return;
    shown.forEach((x, i) => { x.classList.toggle('line', i % size === col); });
    table.dataset.line = 'col';
  };
  c.hint = shownHint(spec.hint, pulseOf(ok), { frameLines: () => { void frames(); } });
}
