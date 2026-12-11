/**
 * The panel show of «Час» (../tasks/time.ts): a clock face with its twelve numbers and two hands, or the picture of
 * a part of the day; the answers are written - words or the time in digits. `clockFace` draws the face alone, for the
 * feeding clock of the reserve too (WORLD-33).
 */
import { time, type TimeSpec } from '../tasks/time';
import { el, options, pulseOf, wait, type PanelCtx } from './panel';
import { hintOf } from './flow';
import { t, type Key } from '../../ui/strings';
import './time.css';

const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
/** The point at `r` of the face's 100 from its centre, at the angle of `turn` (0 - twelve o'clock, 1 - a full turn). */
const at = (turn: number, r: number) => ({ x: 100 + r * Math.sin(turn * 2 * Math.PI), y: 100 - r * Math.cos(turn * 2 * Math.PI) });

export interface ClockFace {
  root: SVGSVGElement;
  /** The number `n` (1..12) of the face. */
  num: (n: number) => SVGTextElement;
  hour: SVGLineElement;
  minute: SVGLineElement;
  /** Sets the hands to `h`:`m` - the short one between the hours as a real clock has it. */
  set: (h: number, m: number) => void;
}

/** A clock face of 200 by 200 at `h`:`m` (a margin round it for the minutes of the hint): the dial, twelve numbers, the hands. */
export function clockFace(h: number, m: number): ClockFace {
  const root = svg('svg', { viewBox: '-18 -18 236 236', class: 'ck-face' }) as SVGSVGElement;
  root.appendChild(svg('circle', { cx: 100, cy: 100, r: 96, class: 'ck-dial' }));
  for (let i = 0; i < 60; i++) {
    const a = at(i / 60, 92), b = at(i / 60, i % 5 === 0 ? 82 : 87);
    root.appendChild(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: i % 5 === 0 ? 'ck-tick ck-five' : 'ck-tick' }));
  }
  const nums: SVGTextElement[] = [];
  for (let n = 1; n <= 12; n++) {
    const p = at(n / 12, 68);
    const e = svg('text', { x: p.x, y: p.y, class: 'ck-num', 'text-anchor': 'middle', 'dominant-baseline': 'central' }) as SVGTextElement;
    e.textContent = String(n);
    root.appendChild(e); nums.push(e);
  }
  const hour = svg('line', { x1: 100, y1: 100, x2: 100, y2: 52, class: 'ck-hour' }) as SVGLineElement;
  const minute = svg('line', { x1: 100, y1: 100, x2: 100, y2: 24, class: 'ck-min' }) as SVGLineElement;
  root.append(hour, minute, svg('circle', { cx: 100, cy: 100, r: 6, class: 'ck-pin' }));
  const set = (hh: number, mm: number) => {
    hour.setAttribute('transform', `rotate(${((hh % 12) + mm / 60) * 30} 100 100)`);
    minute.setAttribute('transform', `rotate(${mm * 6} 100 100)`);
  };
  set(h, m);
  return { root, num: (n) => nums[n - 1], hour, minute, set };
}

export function timeView(spec: TimeSpec, c: PanelCtx) {
  const { op, h, m, n = 0, scene = [], choices } = spec.body;
  const keyed = op === 'part' || op === 'half';
  const label = (v: string) => (keyed ? t(v as Key) : v);
  const pic = el('div', 'ck-pic');
  c.stage.appendChild(pic);
  let face: ClockFace | null = null;
  if (op === 'part') {
    const sc = el('div', 'ck-scene');
    for (const e of scene) sc.appendChild(el('span', '', e));
    pic.appendChild(sc);
  } else {
    face = clockFace(h, m);
    pic.appendChild(face.root);
  }
  const st = time.start(spec);
  const labels = choices.map(label), right = label(spec.body.answer);
  const ok = options(c, labels, (v) => time.answer(spec, st, v === right ? spec.body.answer : '') === 'right');
  c.hint = hintOf(spec.hint, pulseOf(ok), {
    // which part of the day: its picture outlined
    outline: () => { pic.classList.add('glow'); },
    // the short hand and its hour lit; of half past the hour after it too, and the long hand's 6
    hands: () => {
      if (!face) return;
      face.hour.classList.add('ck-lit');
      face.num(h).classList.add('ck-lit');
      if (op === 'half') { face.num(h % 12 + 1).classList.add('ck-lit'); face.num(6).classList.add('ck-lit2'); }
    },
    // the short hand steps on an hour at a time, each hour counted on its number
    tick: () => {
      const f = face;
      if (!f) return;
      void (async () => {
        const round = c.wrongs;
        f.set(h, 0);
        for (let i = 1; i <= n; i++) {
          await wait(750);
          if (!c.alive || c.wrongs !== round) return;
          const hh = (h + i - 1) % 12 + 1;
          f.set(hh, 0); f.num(hh).classList.add('ck-lit'); c.hooks.number(i);
        }
      })();
    },
    // the minutes by fives round the face, up to the long hand
    fives: () => {
      const f = face;
      if (!f) return;
      void (async () => {
        const round = c.wrongs;
        pic.querySelectorAll('.ck-five-n').forEach((e) => e.remove());
        for (let k = 1; k <= m / 5; k++) {
          if (!c.alive || c.wrongs !== round) return;
          const p = at(k / 12, 104);
          const e = svg('text', { x: p.x, y: p.y, class: 'ck-five-n', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
          e.textContent = String(k * 5);
          f.root.appendChild(e); c.hooks.number(k * 5);
          await wait(500);
        }
      })();
    },
  });
}
