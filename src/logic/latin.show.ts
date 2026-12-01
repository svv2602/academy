/**
 * The panel show of the square of pictures (LEARN-33): the square - a given cell shows its picture, an empty one is a
 * button - and the palette of its pictures. A touch of an empty cell chooses it, a touch of a picture puts it there;
 * the other way round works too: a picture first, then the cell. A picture that does not belong there goes back - a
 * mistake, as a wrong answer of any task.
 * Rung 2 of the hint (`lh2_latin`): the cell that can be told now is framed with its row and its column, and the
 * pictures of the palette that are there already dim one by one - the one left is not lit. Rung 3 lights it.
 */
import { el, tap, wait, type PanelCtx } from '../game/taskviews/panel';
import { latin, type LatinSpec } from './latin';
import { BEAT_MS, shownHint, stillOn } from './show';

export function latinShow(spec: LatinSpec, c: PanelCtx) {
  const { n, pics } = spec.body, st = latin.start(spec);
  c.stage.classList.add('lg-side');
  const grid = el('div', 'lg-sq');
  grid.style.setProperty('--n', String(n));
  /** The cell and the picture chosen, waiting for the other half of the touch. */
  let cellAt: number | null = null, picAt: number | null = null;
  const cells = st.cells.map((v, i) => {
    const x = el(v === null ? 'button' : 'span', `lg-lc${v === null ? ' empty' : ''}`, v === null ? '' : pics[v]);
    x.dataset.i = String(i);
    grid.appendChild(x);
    return x;
  });
  c.stage.appendChild(grid);
  const picks = pics.map((p, k) => { const b = el('button', 'opt lg-pic-b', p); b.dataset.p = String(k); c.opts.appendChild(b); return b; });
  const clearHint = () => {
    for (const x of [...cells, ...picks]) x.classList.remove('aim', 'line', 'used', 'pulse');
  };
  const mark = () => {
    cells.forEach((x, i) => x.classList.toggle('sel', i === cellAt));
    picks.forEach((b, k) => b.classList.toggle('sel', k === picAt));
  };
  function put(cell: number, pic: number) {
    const out = latin.answer(spec, st, { cell, pic });
    cellAt = picAt = null; mark();
    if (out === 'ignored') return;
    if (out === 'wrong') {
      for (const x of [cells[cell], picks[pic]]) { x.classList.add('no'); setTimeout(() => x.classList.remove('no'), 400); }
      c.wrong();
      return;
    }
    clearHint();
    cells[cell].textContent = pics[pic]; cells[cell].classList.remove('empty'); cells[cell].classList.add('yes');
    if (out === 'right') c.right(); else c.hooks.good();
  }
  cells.forEach((x, i) => tap(x, () => {
    if (!c.alive || st.cells[i] !== null) return;
    if (picAt !== null) { put(i, picAt); return; }
    cellAt = cellAt === i ? null : i; mark();
  }));
  picks.forEach((b, k) => tap(b, () => {
    if (!c.alive) return;
    if (cellAt !== null) { put(cellAt, k); return; }
    picAt = picAt === k ? null : k; mark();
  }));
  c.cheat = () => {
    cellAt = picAt = null;
    for (const { cell, pic } of latin.solution(spec, st)) { cells[cell].dispatchEvent(new PointerEvent('pointerdown')); picks[pic].dispatchEvent(new PointerEvent('pointerdown')); }
  };
  /** The cell that can be told now, with its row and its column. */
  const aim = () => {
    const [next] = latin.solution(spec, st);
    if (!next) return null;
    clearHint();
    const r = Math.floor(next.cell / n), col = next.cell % n;
    cells.forEach((x, i) => { x.classList.toggle('line', i !== next.cell && (Math.floor(i / n) === r || i % n === col)); });
    cells[next.cell].classList.add('aim');
    return { ...next, there: cells.flatMap((_, i) => (i !== next.cell && (Math.floor(i / n) === r || i % n === col) && st.cells[i] !== null ? [st.cells[i]!] : [])) };
  };
  const dim = async () => {
    const on = stillOn(c), a = aim();
    if (!a) return;
    for (const p of [...new Set(a.there)]) {
      if (!on()) return;
      picks[p].classList.add('used');
      await wait(BEAT_MS);
    }
  };
  c.hint = shownHint(spec.hint, null, {
    dimUsed: () => { void dim(); },
    pulseNext: () => { const a = aim(); if (a) picks[a.pic].classList.add('pulse'); },
  });
}
