/**
 * The drawing of the fairies (PLAY-50; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»):
 * a child's picture of a tree with a forked trunk and two mushrooms on one side of it, at its roots. It is found in a
 * crack of the rocks of the glade behind the waterfall and goes into the book: there it opens on a tap of its tile on
 * the page of what changed (src/game/changes.ts), so that she can look at it on her way, not remember it from the glade.
 * The glade shows the same canvas on its plaque. No words on it: a picture to read by its signs.
 */
import { coverBubble } from './bubble-cover';
import './drawing-view.css';

/** The size of the drawing, px: 4 by 3. */
export const DRAWING_W = 512, DRAWING_H = 384;

/** Paints the drawing on `x`, `w` by `h`: paper, the forked tree, its two crowns, two mushrooms at its roots on the left. */
export function paintDrawing(x: CanvasRenderingContext2D, w = DRAWING_W, h = DRAWING_H): void {
  const u = w / 512, v = h / 384;
  x.save();
  x.scale(u, v);
  // paper, warm, a little darker at its edges
  const paper = x.createRadialGradient(256, 192, 60, 256, 192, 330);
  paper.addColorStop(0, '#fff8e4'); paper.addColorStop(1, '#f1ddb0');
  x.fillStyle = paper; x.fillRect(0, 0, 512, 384);
  x.lineCap = 'round'; x.lineJoin = 'round';
  // the ground: a green line of crayon with tufts
  x.strokeStyle = '#5aa845'; x.lineWidth = 9;
  x.beginPath(); x.moveTo(30, 318); x.bezierCurveTo(150, 306, 330, 328, 482, 312); x.stroke();
  x.lineWidth = 5;
  for (const t of [70, 120, 380, 440]) { x.beginPath(); x.moveTo(t, 316); x.lineTo(t - 6, 298); x.moveTo(t, 316); x.lineTo(t + 6, 300); x.stroke(); }
  // the trunk: one at the foot, two from a fork half way up - the first sign
  x.strokeStyle = '#7a4a26'; x.fillStyle = '#9a6234'; x.lineWidth = 6;
  x.beginPath();
  x.moveTo(268, 318); x.lineTo(306, 318);                       // the foot
  x.lineTo(300, 226);                                           // the right side up to the fork
  x.lineTo(352, 132); x.lineTo(332, 122); x.lineTo(290, 202);   // the right trunk
  x.lineTo(282, 200);
  x.lineTo(232, 118); x.lineTo(212, 128); x.lineTo(272, 226);   // the left trunk
  x.closePath(); x.fill(); x.stroke();
  // the two crowns, one on each trunk, pink as the blossom of the valley's twisted trees
  const crown = (cx: number, cy: number, r: number) => {
    x.fillStyle = '#ffa6d4'; x.strokeStyle = '#d9629f'; x.lineWidth = 6;
    x.beginPath();
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2, rr = r * (i % 2 ? 0.86 : 1); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8); }
    x.closePath(); x.fill(); x.stroke();
  };
  crown(212, 104, 70); crown(356, 112, 64);
  // two mushrooms at the roots, both on the left - the second sign
  const mushroom = (mx: number, s: number) => {
    x.fillStyle = '#fff3dc'; x.strokeStyle = '#8b6b4a'; x.lineWidth = 4;
    x.beginPath(); x.rect(mx - 7 * s, 318 - 30 * s, 14 * s, 30 * s); x.fill(); x.stroke();
    x.fillStyle = '#e8473c'; x.strokeStyle = '#9e2a22';
    x.beginPath(); x.ellipse(mx, 318 - 30 * s, 26 * s, 20 * s, 0, Math.PI, 0); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-10, -10], [6, -14], [12, -4]]) { x.beginPath(); x.arc(mx + dx * s, 318 - 30 * s + dy * s, 3.5 * s, 0, Math.PI * 2); x.fill(); }
  };
  mushroom(196, 1.15); mushroom(240, 0.9);
  // a small sun in the corner, as children draw it
  x.fillStyle = '#ffd34d'; x.strokeStyle = '#f0a91c'; x.lineWidth = 4;
  x.beginPath(); x.arc(450, 60, 26, 0, Math.PI * 2); x.fill(); x.stroke();
  x.restore();
}

/** A new canvas with the drawing. */
export function drawingCanvas(w = DRAWING_W, h = DRAWING_H): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (x) paintDrawing(x, w, h);
  return c;
}

/** What the walkthrough reads (?debug): whether the drawing (or a picture of the book) is shown, how many times one was
 * opened, and what is shown: 'drawing', or the name of the book's picture. */
export const drawingView = { open: false, opened: 0, what: null as string | null };

/**
 * Shows `content` large over everything (the book too); a tap anywhere closes it, then `closed`. Only a tap begun on it:
 * the drawing in the world opens on the game's frame after the lifting of a finger, and the click of that same tap comes
 * after it - on a slow phone a frame later, onto the drawing just shown, which closed it at once (the gate of c0c27e30,
 * CI 47268263001: opened once, the cat's word said, shown no more). A click with no press on the drawing since it was
 * shown is that tap's, not one on it. `aspect` - width by height of the frame; `extra` - buttons on the frame (their
 * taps are theirs: they do not close it).
 */
function showLarge(content: HTMLElement, what: string, aspect: number, closed: () => void, extra: readonly HTMLElement[] = []): HTMLElement {
  let root = document.getElementById('drawingView');
  if (!root) { root = document.createElement('div'); root.id = 'drawingView'; document.body.appendChild(root); }
  root.className = '';
  root.innerHTML = '';
  const frame = document.createElement('div');
  frame.className = 'dv-frame';
  frame.style.setProperty('--ar', String(aspect));
  frame.appendChild(content);
  for (const b of extra) { b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('click', (e) => e.stopPropagation()); frame.appendChild(b); }
  root.appendChild(frame);
  drawingView.open = true; drawingView.opened++; drawingView.what = what;
  coverBubble('drawing', true);
  const off = new AbortController();
  let pressed = false;
  root.addEventListener('pointerdown', () => { pressed = true; }, { signal: off.signal });
  root.addEventListener('click', () => {
    if (!pressed) return;
    off.abort();
    root!.className = 'hidden'; root!.innerHTML = '';
    drawingView.open = false; drawingView.what = null;
    coverBubble('drawing', false);
    closed();
  }, { signal: off.signal });
  return frame;
}

/** The drawing of the fairies large. */
export function showDrawing(closed: () => void = () => {}): void {
  const c = drawingCanvas();
  c.className = 'dv-paper';
  showLarge(c, 'drawing', DRAWING_W / DRAWING_H, closed);
}

/** Width by height of a picture: told by its copy (./book-art.ts), else its own, else square. */
const aspectOf = (img: HTMLImageElement): number =>
  Number(img.dataset.ar) || (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);

/**
 * A picture of the book large (./book-art.ts): its own aspect, in the same frame as the drawing. `extra` - the buttons
 * on the frame (the postcards' ← →).
 */
export function showArt(img: HTMLImageElement, name: string, closed: () => void = () => {}, extra: readonly HTMLElement[] = []): void {
  img.classList.add('dv-paper');
  showLarge(img, name, aspectOf(img), closed, extra).classList.add('dv-art');
}

/** The picture shown now is replaced by another (the postcards leafed through), the frame and its buttons kept. */
export function swapArt(img: HTMLImageElement, name: string): void {
  const frame = document.querySelector('#drawingView .dv-frame') as HTMLElement | null;
  const old = frame?.querySelector('.dv-paper');
  if (!frame || !old) return;
  img.classList.add('dv-paper');
  frame.style.setProperty('--ar', String(aspectOf(img)));
  old.replaceWith(img);
  drawingView.what = name;
}
