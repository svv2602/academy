/**
 * The panel show of «Міри» (../tasks/measure.ts, the school of the sea): the measure drawn so that it can be counted -
 * a piece of seaweed along a rope of one-metre cells; a barrel of one-litre cells and the jugs poured into it; a balance
 * with the thing on one pan and its weights on the other. A cell, a jug or a one-kilogram weight is a button the child
 * may count by tapping, as the things of «count». Under the picture the question with its unit («? м»), the answers -
 * four numbers.
 */
import { measure, type MeasureSpec } from '../tasks/measure';
import { badge, countAloud, el, options, pulseOf, tap, wait, type PanelCtx } from './panel';
import { hintOf } from './flow';
import { t } from '../../ui/strings';
import './measure.css';

/** A cell, a jug or a weight to count: a button, counted by a tap. */
const unit = (cls: string, text = '') => el('button', `ms-u ${cls}`, text);

export function measureView(spec: MeasureSpec, c: PanelCtx) {
  const { mode, op, parts, thing, choices } = spec.body;
  c.stage.classList.add(`ms-${mode}`);
  const pic = el('div', 'ms-pic');
  c.stage.appendChild(pic);
  /** Every unit to count, in order; `left` - those of the answer of a difference (what is left over). */
  const all: HTMLElement[] = [], left: HTMLElement[] = [];
  if (mode === 'len') {
    // a row per piece; laid end to end (together) the second piece goes on in the first one's row, in its own colour
    const row = () => { const r = el('div', 'ms-rope'); r.appendChild(el('span', 'ms-end', thing)); pic.appendChild(r); return r; };
    const first = row();
    for (let i = 0; i < parts[0]; i++) { const u = unit('ms-m'); first.appendChild(u); all.push(u); if (op === 'sub' && i >= parts[1]) left.push(u); }
    if (op === 'add') for (let i = 0; i < parts[1]; i++) { const u = unit('ms-m ms-b'); first.appendChild(u); all.push(u); }
    if (op === 'sub') { const second = row(); for (let i = 0; i < parts[1]; i++) { const u = unit('ms-m ms-b'); second.appendChild(u); all.push(u); } }
  } else if (mode === 'vol') {
    // the barrel: its litres before as filled cells from the bottom (poured out ones crossed); the jugs beside it
    const barrel = el('div', 'ms-barrel');
    const before = op === 'one' ? 0 : parts[0];
    for (let i = 0; i < before; i++) {
      const u = unit('ms-l');
      if (op === 'sub' && i >= before - parts[1]) u.classList.add('ms-out'); else if (op === 'sub') left.push(u);
      barrel.appendChild(u); all.push(u);
    }
    // (one measure alone is the jugs: an empty barrel beside them was a box with nothing to count)
    if (before > 0) pic.appendChild(barrel);
    if (op !== 'sub') {
      const jugs = el('div', 'ms-jugs');
      for (let i = 0; i < parts[op === 'one' ? 0 : 1]; i++) { const u = unit('ms-jug', thing); jugs.appendChild(u); all.push(u); }
      pic.appendChild(jugs);
    }
  } else {
    // the balance, level: the thing on the left pan, the weights on the right one, each with its kilograms
    const beam = el('div', 'ms-beam'), pans = el('div', 'ms-pans');
    const a = el('div', 'ms-pan'), b = el('div', 'ms-pan ms-weights');
    a.appendChild(el('span', 'ms-thing', thing));
    for (const w of parts) { const u = unit(`ms-w ms-w${w}`, `${w} ${t('u_kg')}`); u.dataset.kg = String(w); b.appendChild(u); all.push(u); }
    pans.append(a, b);
    pic.append(beam, pans);
  }
  const unitKey = mode === 'len' ? 'u_m' : mode === 'vol' ? 'u_l' : 'u_kg';
  c.stage.appendChild(el('div', 'ms-ask', `? ${t(unitKey)}`));
  // counted by taps, as the things of «count»: the number said, the badge on it
  let counted = 0;
  const kg = (e: HTMLElement) => Number(e.dataset.kg ?? 1);
  all.forEach((u) => tap(u, () => {
    if (u.classList.contains('hit') || u.classList.contains('ms-out')) return;
    u.classList.add('hit'); counted += kg(u); badge(u, counted); c.own = c.wrongs; c.hooks.number(counted);
  }));
  const st = measure.start(spec);
  const ok = options(c, choices, (v) => measure.answer(spec, st, v) === 'right');
  c.hint = hintOf(spec.hint, pulseOf(ok), {
    countAloud: (step) => { if (step.do === 'countAloud') void countAloud(c, step.which === 'left' ? left : all.filter((u) => !u.classList.contains('ms-out'))); },
    // the weights counted on by their kilograms: 5, 7, 8 - the running sum on each
    countOn: () => {
      void (async () => {
        const round = c.wrongs;
        let sum = 0;
        for (const u of all) u.querySelector('i')?.remove();
        for (const u of all) { if (!c.alive || c.wrongs !== round) return; sum += kg(u); badge(u, sum); u.classList.add('hit'); c.hooks.number(sum); await wait(750); }
      })();
    },
  });
}
