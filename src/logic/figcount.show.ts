/**
 * The panel show of "how many figures" (LEARN-33): the picture drawn from its lines, and four numbers to choose from.
 * Rung 2 of the hint (the recorded "let's count together"): every figure is filled in turn, the ones of one piece
 * first, and the count so far stands at the corner of the picture and is said - up to the answer. One figure is filled
 * at a time: the ones made of several pieces lie over the small ones. Nothing pulses: that is rung 3.
 */
import { el, options, pulseOf, wait, type PanelCtx } from '../game/taskviews/panel';
import { figcount, type FigcountSpec } from './figcount';
import { BEAT_MS, shownHint, stillOn } from './show';

const NS = 'http://www.w3.org/2000/svg';
/** The room round the picture inside its box, for the thick lines. */
const PAD = 6;
const svgEl = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

export function figcountShow(spec: FigcountSpec, c: PanelCtx) {
  const { box: [w, h], lines, figures, family, ask } = spec.body;
  c.stage.classList.add('lg-fig');
  const wrap = el('div', 'lg-pic');
  const svg = svgEl('svg', { viewBox: `${-PAD} ${-PAD} ${w + 2 * PAD} ${h + 2 * PAD}`, role: 'img' }) as SVGSVGElement;
  svg.style.aspectRatio = `${w + 2 * PAD} / ${h + 2 * PAD}`;
  // what the walkthrough reads the picture by: its family, what is asked, its lines
  svg.dataset.family = family; svg.dataset.ask = ask; svg.dataset.lines = JSON.stringify(lines);
  // the figures under the lines: each is filled only while the hint counts it
  const fills = figures.map((f) => svg.appendChild(svgEl('polygon', { class: 'lg-area', points: f.map((p) => p.join(',')).join(' ') })));
  for (const [x1, y1, x2, y2] of lines) svg.appendChild(svgEl('line', { class: 'lg-line', x1, y1, x2, y2 }));
  wrap.appendChild(svg);
  c.stage.appendChild(wrap);
  const ok = options(c, spec.body.options, (v) => figcount.answer(spec, null, v) === 'right');
  const count = async () => {
    const on = stillOn(c);
    wrap.querySelector('em')?.remove();
    fills.forEach((f) => f.classList.remove('on'));
    const em = wrap.appendChild(el('em'));
    for (let i = 0; i < fills.length && on(); i++) {
      fills.forEach((f, k) => f.classList.toggle('on', k === i));
      em.textContent = String(i + 1); c.hooks.number(i + 1);
      await wait(BEAT_MS);
    }
  };
  c.hint = shownHint(spec.hint, pulseOf(ok), { countFigures: () => { void count(); } });
}
