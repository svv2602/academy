/**
 * The panel show of a row of numbers (LEARN-33): the numbers in a row with a "?" where one is asked for, and four
 * numbers to choose from; a row with a wrong number is touched itself - every number of it is a button.
 * Rung 2 of the hint (`lh2_seq`): the step between every two neighbours comes up one by one, said by the cat; in a row
 * that is two rows through one, the two rows are underlined apart and each number shows its step from the number two
 * before it. Nothing pulses: that is rung 3. Drawn by `logic.css`.
 */
import { el, options, pulseOf, tap, wait, type PanelCtx } from '../game/taskviews/panel';
import { seq, type SeqSpec } from './seq';
import { BEAT_MS, shownHint, stillOn } from './show';

const signed = (d: number) => (d > 0 ? `+${d}` : `−${-d}`);

export function seqShow(spec: SeqSpec, c: PanelCtx) {
  const { form, row, at, answer, rule } = spec.body, err = form === 'err';
  c.stage.classList.add('lg-seq');
  // the row as it is right, to show its steps: the asked place holds its answer (a wrong number keeps its place)
  const whole = form === 'next' ? [...(row as number[]), answer] : (row as (number | null)[]).map((v) => v ?? answer);
  const tiles = whole.map((v, i) => {
    const asked = !err && i === at;
    const t = el(err ? 'button' : 'span', `lg-n${asked ? ' q' : ''}`, asked ? '?' : String(err ? row[i] : v));
    t.dataset.i = String(i);
    c.stage.appendChild(t);
    return t;
  });
  let ok: HTMLElement;
  if (err) {
    ok = tiles[at];
    tiles.forEach((t, i) => tap(t, () => {
      if (!c.alive) return;
      if (seq.answer(spec, null, i) !== 'right') { t.classList.add('no'); setTimeout(() => t.classList.remove('no'), 400); c.wrong(); return; }
      // the right number takes the place of the wrong one
      t.textContent = String(answer); t.classList.add('yes'); c.right();
    }));
    c.cheat = () => ok.dispatchEvent(new PointerEvent('pointerdown'));
  } else {
    ok = options(c, spec.body.options, (v) => seq.answer(spec, null, v) === 'right', { at: () => tiles[at], row: () => tiles });
  }
  /** The steps of the row, one by one: what the row shows itself - a wrong number shows its wrong steps. */
  const arcs = async () => {
    const on = stillOn(c), shown = err ? (row as number[]) : whole, back = rule === 'two' ? 2 : 1;
    c.stage.querySelectorAll('.arc').forEach((x) => x.remove());
    if (rule === 'two') { c.stage.classList.add('units'); tiles.forEach((t, i) => { t.dataset.u = String(i % 2); }); }
    for (let i = back; i < shown.length && on(); i++) {
      const d = shown[i] - shown[i - back], a = el('i', 'arc', signed(d));
      tiles[i].appendChild(a);
      c.hooks.number(Math.abs(d));
      await wait(BEAT_MS);
    }
  };
  c.hint = shownHint(spec.hint, pulseOf(ok), { arcs: () => { void arcs(); } });
}
