/**
 * The panel show of «Міри» (../tasks/measure.ts, the school of the sea): the measure drawn so that it can be counted -
 * a piece of seaweed along a rope of one-metre cells; a barrel of one-litre cells and the jugs poured into it; a balance
 * with the thing on one pan and its weights on the other. A cell, a jug or a one-kilogram weight is a button the child
 * may count by tapping, as the things of «count». Under the picture the question with its unit («? м»), the answers -
 * four numbers.
 *
 * The reserve's modes: `cm` - a ruler of centimetre marks (of decimetres on the fifth level) with the thing's strip
 * along it from its zero, two strips of a difference one under the other; `weigh` - the balance with its weights, kg or
 * grams, or two things labelled with their kilograms on a tilted beam. Which of two (`cmp`): the strips or the tilted
 * balance, the answers the two things. The marks of a ruler are no buttons (twenty of a finger's 44 px do not fit a phone):
 * the hint counts them.
 */
import { measure, RULER, weightsFor, type MeasureSpec } from '../tasks/measure';
import { badge, countAloud, el, options, pulseOf, tap, wait, type PanelCtx } from './panel';
import { hintOf } from './flow';
import { t, type Key } from '../../ui/strings';
import './measure.css';

/** A cell, a jug or a weight to count: a button, counted by a tap. */
const unit = (cls: string, text = '') => el('button', `ms-u ${cls}`, text);

/** A ruler of `n` marks (cm, or dm): each a span numbered at its end; the strips of the things lie above it. */
function ruler(n: number, label: string) {
  const r = el('div', 'ms-ruler');
  r.style.setProperty('--n', String(n));
  const marks: HTMLElement[] = [];
  for (let i = 1; i <= n; i++) { const m = el('span', 'ms-u ms-mark'); m.appendChild(el('b', '', String(i))); r.appendChild(m); marks.push(m); }
  r.appendChild(el('span', 'ms-unit', label));
  return { r, marks };
}
/** A strip of `len` marks of a ruler of `n`, the thing at its end. */
function strip(len: number, n: number, thing: string, cls = '') {
  const row = el('div', `ms-strip ${cls}`);
  row.style.setProperty('--n', String(n));
  const bar = el('span', 'ms-bar');
  bar.style.setProperty('--len', String(len));
  bar.appendChild(el('span', 'ms-tip', thing));
  row.appendChild(bar);
  return row;
}

export function measureView(spec: MeasureSpec, c: PanelCtx) {
  if (spec.body.mode === 'cm' || spec.body.mode === 'weigh') { reserveView(spec, c); return; }
  const { mode, op, parts, thing, choices } = spec.body;
  c.stage.classList.add(`ms-${mode}`);
  const pic = el('div', 'ms-pic');
  c.stage.appendChild(pic);
  /** Every unit to count, in order; `left` - those of the answer of a difference (what is left over). */
  const all: HTMLElement[] = [], left: HTMLElement[] = [], poured: HTMLElement[] = [];
  const cross = () => poured.forEach((u) => u.classList.add('ms-out'));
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
      // the litres poured out are crossed only after the answer or by the hint that counts what is left: crossed cells before
      // it were the answer, the cells not crossed (the customer's word of 2026-12-15); the pour is told in a number by the barrel
      if (op === 'sub' && i >= before - parts[1]) poured.push(u); else if (op === 'sub') left.push(u);
      barrel.appendChild(u); all.push(u);
    }
    // (one measure alone is the jugs: an empty barrel beside them was a box with nothing to count)
    if (before > 0) pic.appendChild(barrel);
    if (op === 'sub') pic.appendChild(el('div', 'ms-pour', `− ${parts[1]} ${t('u_l')}`));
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
  const ok = options(c, choices as number[], (v) => measure.answer(spec, st, v) === 'right');
  ok.addEventListener('pointerdown', cross);
  c.hint = hintOf(spec.hint, pulseOf(ok), {
    countAloud: (step) => { if (step.do === 'countAloud') { cross(); void countAloud(c, step.which === 'left' ? left : all.filter((u) => !u.classList.contains('ms-out'))); } },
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

/** The reserve's `cm` and `weigh` (../tasks/measure.ts): a ruler and strips, or the balance. */
function reserveView(spec: MeasureSpec, c: PanelCtx) {
  const { mode, op, parts, thing, other = '', unit, choices } = spec.body;
  c.stage.classList.add(`ms-${mode}`, `ms-${op}`);
  const pic = el('div', 'ms-pic');
  c.stage.appendChild(pic);
  /** What the hint lights: the marks to count (`all`, `left`), the one outlined (`outline`). */
  let all: HTMLElement[] = [], left: HTMLElement[] = [];
  const shown = new Map<string, HTMLElement>();
  /** The pan the levelling weights go on, the kilograms already there (weigh `sub`). */
  let lighter: HTMLElement | null = null;
  if (mode === 'cm') {
    if (op === 'cmp') {
      // two strips from one line, no ruler: the longer is seen
      const n = Math.max(...parts);
      for (const x of choices as string[]) { const row = strip(x === thing ? parts[0] : parts[1], n, x); pic.appendChild(row); shown.set(x, row); }
    } else {
      const n = RULER(spec.level);
      pic.appendChild(strip(parts[0], n, thing));
      if (op === 'sub') pic.appendChild(strip(parts[1], n, other, 'ms-b'));
      const r = ruler(n, t(op === 'dm' ? 'u_dm' : 'u_cm'));
      pic.appendChild(r.r);
      all = r.marks.slice(0, parts[0]);
      if (op === 'sub') left = r.marks.slice(parts[1], parts[0]);
    }
  } else {
    // the balance: a thing on the left pan, its weights (or the second thing) on the right; tilted to the heavier
    const beam = el('div', 'ms-beam'), pans = el('div', 'ms-pans');
    const a = el('div', 'ms-pan'), b = el('div', 'ms-pan ms-weights');
    if (op === 'cmp' || op === 'sub') {
      const [x, y] = op === 'cmp' ? (choices as string[]) : [thing, other];
      const kgOf = (z: string) => (z === thing ? parts[0] : parts[1]);
      const put = (pan: HTMLElement, z: string) => {
        const e = el('span', 'ms-thing', z);
        pan.appendChild(e); shown.set(z, pan);
        if (op === 'sub') pan.appendChild(el('span', 'ms-label', `${kgOf(z)} ${t('u_kg')}`));
      };
      put(a, x); put(b, y);
      const tilt = kgOf(x) > kgOf(y) ? 'ms-tilt-l' : 'ms-tilt-r';
      c.stage.classList.add(tilt);
      lighter = kgOf(x) > kgOf(y) ? b : a;
    } else {
      a.appendChild(el('span', 'ms-thing', thing));
      for (const w of parts) { const u = el('span', `ms-u ms-w ms-w${weightClass(w)}`, `${w} ${t(unit === 'g' ? 'u_g' : 'u_kg')}`); u.dataset.kg = String(w); b.appendChild(u); all.push(u); }
    }
    pans.append(a, b);
    pic.append(beam, pans);
  }
  if (unit !== 'none') c.stage.appendChild(el('div', 'ms-ask', `? ${t(`u_${unit}` as Key)}`));
  const st = measure.start(spec);
  const ok = options(c, choices, (v) => measure.answer(spec, st, v) === 'right');
  const round = () => c.wrongs;
  c.hint = hintOf(spec.hint, pulseOf(ok), {
    countAloud: (step) => { if (step.do === 'countAloud') void countAloud(c, step.which === 'left' ? left : all); },
    // decimetres counted by tens: 10, 20, 30 on the marks of the strip
    countTens: () => {
      void (async () => {
        const r = round();
        for (const m of all) m.querySelector('i')?.remove();
        for (let i = 0; i < all.length; i++) { if (!c.alive || c.wrongs !== r) return; badge(all[i], (i + 1) * 10); all[i].classList.add('hit'); c.hooks.number((i + 1) * 10); await wait(750); }
      })();
    },
    // the weights counted on by their kilograms (grams); of a difference, the weights that level the beam laid on the
    // lighter pan one by one, counted on from its kilograms up to the heavier one's
    countOn: (step) => {
      void (async () => {
        const r = round();
        if (step.do === 'countOn' && step.which === 'left' && lighter) {
          if (lighter.querySelector('.ms-w')) return;
          let sum = parts[1];
          for (const w of weightsFor(parts[0] - parts[1], 5)) {
            if (!c.alive || c.wrongs !== r) return;
            const u = el('span', `ms-u ms-w ms-w${w} hit`, `${w} ${t('u_kg')}`);
            lighter.appendChild(u); sum += w; badge(u, sum); c.hooks.number(sum); await wait(750);
          }
          c.stage.classList.remove('ms-tilt-l', 'ms-tilt-r');
          return;
        }
        let sum = 0;
        for (const u of all) u.querySelector('i')?.remove();
        for (const u of all) { if (!c.alive || c.wrongs !== r) return; sum += Number(u.dataset.kg); badge(u, sum); u.classList.add('hit'); c.hooks.number(sum); await wait(750); }
      })();
    },
    // which of two: the right one outlined
    outline: () => { shown.get(String(spec.body.answer))?.classList.add('glow'); },
  });
}

/** The size class of a weight: kilograms as they are, grams as 1, 2 and 5 of their hundreds. */
const weightClass = (w: number) => (w >= 100 ? w / 100 : w);
