// Two checks of the layout that measure text as it is drawn, not the boxes of elements: a label that does not fit its
// button, and a line of text that lies over a button it does not belong to. Text is measured by its glyphs (Range
// rects of each line, not the line box), so a font that draws wider than the one a screen was made with is caught
// where it matters. `textOverButtons` runs in the page: it is passed to page.evaluate as it is, without anything from
// around it (tools/shot.mjs calls it at every picture; a block can call it on a part of the screen, with its own words).
// Returns the problems as lines, without the "layout: <size> <screen>: " the caller puts in front:
//   #pCodeUp: its label "Перенести гру" does not fit: the text 86.1x16 at 118.8,712.5 in 79.2x44 at 112.8,706.6
//   the text "2026-12-02" of #pBuilt lies over #pReset: 64x11 at 291.1,739 and 79x44 at 283.3,706.6
// Rules (the same words in every block that measures text):
// - a text node counts when it has a letter or a digit, its element is shown and reachable (no full-window layer of the
//   page lies above it), and only its part inside every box that clips it (overflow other than visible);
// - a label is inside its button when every line of it is within the button's drawn box, 1 px either way - across by
//   the line's rect, up and down by the glyphs of that line from its baseline (canvas measureText with the element's
//   font; not the line box, which a font with tall ascent and descent draws well above and below its letters); an
//   element placed absolutely inside a button (a badge on its corner) is not its label;
// - text lies over a button when they cross by more than 2 px each way (glyphs of a cell that only touch a button next
//   to them do not); the bubble's text is left to the bubble's own rule, and the number of a group of a task's items
//   (".group > em", style.css) sits on the group's corner on purpose;
// - one line per button and picture for each check.
export function textOverButtons({ root = null } = {}) {
  const scope = root ? document.querySelector(root) : document.body;
  if (!scope) return [];
  const vw = innerWidth, vh = innerHeight, out = [];
  const px = (n) => Math.round(n * 10) / 10;
  const label = (e) => {
    if (e.id) return '#' + e.id;
    let s = e.localName + [...e.classList].map((c) => '.' + c).join('');
    const same = e.parentElement ? [...e.parentElement.children].filter((x) => x.localName === e.localName) : [];
    if (same.length > 1) s += `:nth-of-type(${same.indexOf(e) + 1})`;
    const a = e.parentElement?.closest('[id]');
    return (a ? `#${a.id} ` : '') + s;
  };
  const shown = (e) => {
    if (!(e.offsetWidth > 0 && e.offsetHeight > 0) || getComputedStyle(e).visibility !== 'visible') return false;
    for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || Number(cs.opacity) === 0) return false; }
    return true;
  };
  // the same "box" and "reachable" as the shared measure of tools/shot.mjs: placed where drawn, with the layout size;
  // what a full-window layer above it hides does not count
  const box = (e) => {
    const r = e.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return { l: cx - w / 2, t: cy - h / 2, r: cx + w / 2, b: cy + h / 2, w, h };
  };
  const win = { l: 0, t: 0, r: vw, b: vh };
  const outside = (b, c) => b.l < c.l - 1 || b.t < c.t - 1 || b.r > c.r + 1 || b.b > c.b + 1;
  const at = (b) => `${px(b.w)}x${px(b.h)} at ${px(b.l)},${px(b.t)}`;
  const top = (e) => { while (e.parentElement && e.parentElement !== document.body) e = e.parentElement; return e; };
  const order = (e) => [Number(getComputedStyle(e).zIndex) || 0, [...document.body.children].indexOf(e)];
  const above = (a, b) => { const [za, ia] = order(a), [zb, ib] = order(b); return za > zb || (za === zb && ia > ib); };
  const layers = [...document.body.children].filter((e) => e.localName !== 'canvas' && shown(e) && getComputedStyle(e).position === 'fixed' && !outside(win, box(e)));
  const reachable = (e) => !layers.some((l) => !l.contains(e) && above(l, top(e)));
  const isButton = (e) => e.matches('button, [role=button], input[type=button], input[type=submit], input[type=reset], input[type=checkbox], input[type=radio]');
  const rectOf = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
  // buttons as the shared measure sees them: a button in a scroll area counts by its part inside the area
  const buttons = [], boxes = new Map();
  for (const e of scope.querySelectorAll('button, [role=button], input')) {
    if (!isButton(e) || !shown(e) || !reachable(e)) continue;
    let b = box(e);
    const area = e.parentElement?.closest('.scroll-area');
    if (area) {
      const r = area.getBoundingClientRect(), t = Math.max(b.t, r.top), bt = Math.min(b.b, r.bottom);
      if (bt - t <= 1) continue;
      b = { ...b, t, b: bt };
    }
    buttons.push(e); boxes.set(e, b);
  }
  const clipOf = (el) => {
    let c = { ...win };
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const r = p.getBoundingClientRect();
      c = { l: Math.max(c.l, r.left), t: Math.max(c.t, r.top), r: Math.min(c.r, r.right), b: Math.min(c.b, r.bottom) };
    }
    return c;
  };
  const texts = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || !/[\p{L}\p{N}]/u.test(n.data) || el.closest('script, style, #fps, #tune') || !shown(el) || !reachable(el)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const c = clipOf(el);
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const v = { l: Math.max(r.left, c.l), t: Math.max(r.top, c.t), r: Math.min(r.right, c.r), b: Math.min(r.bottom, c.b) };
      if (v.r - v.l <= 1 || v.b - v.t <= 1) continue;   // clipped away: not on the screen
      texts.push({ n, el, whole: rectOf(r), seen: { ...v, w: v.r - v.l, h: v.b - v.t } });
    }
  }
  // The glyphs of one line of a text node (t: a rect of texts): its characters whose rects lie on that line, measured
  // with the element's font on a canvas - from the baseline (the line's top + the font's ascent) up and down by the
  // glyphs' own extent. Across: the line's rect, as drawn.
  const pen = document.createElement('canvas').getContext('2d');
  const inkOf = (t) => {
    const cs = getComputedStyle(t.el), one = document.createRange();
    let line = '';
    for (let i = 0; i < t.n.data.length;) {
      const ch = String.fromCodePoint(t.n.data.codePointAt(i)), end = i + ch.length;
      one.setStart(t.n, i); one.setEnd(t.n, end); i = end;
      const q = one.getClientRects()[0];
      if (q && (q.top + q.bottom) / 2 > t.whole.t && (q.top + q.bottom) / 2 < t.whole.b) line += ch;
    }
    pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = pen.measureText(line.trim() || t.n.data.trim()), base = t.whole.t + m.fontBoundingBoxAscent;
    const top = base - m.actualBoundingBoxAscent, bottom = base + m.actualBoundingBoxDescent;
    return { l: t.whole.l, r: t.whole.r, t: top, b: bottom, w: t.whole.w, h: bottom - top };
  };
  const said = (n) => { const s = n.data.trim().replace(/\s+/g, ' '); return s.length > 24 ? s.slice(0, 22) + '…' : s; };
  const ownButton = (t) => buttons.find((e) => e.contains(t.n));
  // the label is inside its button
  const labelled = new Set();
  for (const t of texts) {
    const b = ownButton(t);
    if (!b || labelled.has(b)) continue;
    let x = t.el; while (x && x !== b && getComputedStyle(x).position !== 'absolute') x = x.parentElement;
    if (x !== b) continue;   // a badge placed on the button, not its label
    // across by the line's rect, up and down by the glyphs of that line: a font with tall ascent and descent (Nunito:
    // 1.36 of its size) has a line box well above and below its letters - a big digit in a low button fits, though its
    // box does not; a breve of Й or the tail of у out of the button is still out
    const r = rectOf(b.getBoundingClientRect()), drawn = inkOf(t);
    if (outside(drawn, r)) { labelled.add(b); out.push(`${label(b)}: its label "${said(t.n)}" does not fit: the text ${at(drawn)} in ${at(r)}`); }
  }
  // text does not lie over a button it does not belong to
  const bubble = document.getElementById('bubble');
  const over = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  const covered = new Set();
  for (const t of texts) {
    if (ownButton(t) || bubble?.contains(t.n) || t.el.closest('.group > em')) continue;
    for (const e of buttons) {
      if (e.contains(t.el) || t.el.contains(e) || covered.has(e) || !over(t.seen, boxes.get(e))) continue;
      covered.add(e);
      out.push(`the text "${said(t.n)}" of ${label(t.el)} lies over ${label(e)}: ${at(t.seen)} and ${at(boxes.get(e))}`);
    }
  }
  return out;
}
