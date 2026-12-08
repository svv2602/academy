/**
 * The «juice» of the screen (the customer's «ок», 2026-12-07 23:48, after a sample of hand-drawn effects): a press of a
 * button springs it (squash and bounce) and throws a few drawn balls of yarn and sparkles out of the touch; stars won
 * flash at the star counter; the gift card opens with a pop of confetti. Our own code: the sample was looked at only for
 * the idea, none of its pictures or words are taken.
 *
 * One layer over everything: a <canvas id="fx"> straight under <body>, fixed, `pointer-events: none` (taps go through;
 * the walkthrough's layout check counts no canvas as a layer). It draws only while something flies - the frame loop
 * stops when the last piece is gone, at rest it costs nothing - and never touches three.js. With the system's «reduce
 * motion» everything is quieter: a barely seen spring, a third of the pieces, no rays.
 *
 * Under ?debug it is off (`juiceState.on`, src/game/debug.ts): the walkthrough taps hundreds of times and on the CI
 * runner the effects would stretch into seconds a tap; its own block turns it on (`__game.juice.on()`).
 */

/** The juice turned on by the walkthrough under ?debug (sessionStorage: it lasts through a reload of the page). */
export const JUICE_ON = 'amw-juice-on';

export const juiceState = {
  on: true,
  /** The pieces stand where they are (the walkthrough's picture of them; ?debug only). */
  still: false,
  /** How many of each were shown since the page loaded (for the walkthrough's block). */
  springs: 0, bursts: 0, flashes: 0, pops: 0,
  /** Pieces flying now, and whether the frame loop runs. */
  get live() { return parts.length; },
  get running() { return raf !== 0; },
};

/** At most this many pieces fly at once (the oldest go first). */
export const MAX_PARTS = 60;
/** Pieces of one press, of a flash's rays, of the gift's pop - full and with «reduce motion». */
export const BURST = [9, 3] as const, RAYS = [8, 0] as const, POP = [26, 9] as const;
/** s a piece of a press lives; a flash; the pop's confetti. */
const LIFE = { burst: 0.55, flash: 0.45, pop: 0.95 };
/** s of the clock one frame moves the pieces at most. */
export const MAX_STEP = 0.25;
/** px/s² that pull the pieces down. */
const GRAVITY = 900;
const CONFETTI = ['#ffd23f', '#ff7fbf', '#7fd8ff', '#9be37a', '#c9a0ff', '#ffa86b'];

type Part = { kind: 'yarn' | 'spark' | 'ring' | 'ray' | 'paper'; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string; spin: number; turn: number };

let parts: Part[] = [], raf = 0, last = 0, canvas: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null, installed = false;

export const reducedMotion = (): boolean => {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
const pick = <T>(pair: readonly [T, T]): T => pair[reducedMotion() ? 1 : 0];

/** The layer, made once and sized to the window (at most 2 device pixels a CSS pixel). */
function layer(): CanvasRenderingContext2D | null {
  if (!canvas || !canvas.isConnected) {
    canvas = document.createElement('canvas');
    canvas.id = 'fx';
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '1000' });
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
  }
  const k = Math.min(2, window.devicePixelRatio || 1), w = Math.round(window.innerWidth * k), h = Math.round(window.innerHeight * k);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx?.setTransform(k, 0, 0, k, 0, 0);
  return ctx;
}

function add(p: Omit<Part, 'age'>) {
  parts.push({ ...p, age: 0 });
  if (parts.length > MAX_PARTS) parts.splice(0, parts.length - MAX_PARTS);
  if (!raf && layer()) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

function draw(c: CanvasRenderingContext2D, p: Part) {
  const k = p.age / p.life, fade = 1 - k * k;
  c.globalAlpha = Math.max(0, fade);
  c.save();
  c.translate(p.x, p.y); c.rotate(p.turn);
  c.fillStyle = p.color; c.strokeStyle = p.color;
  if (p.kind === 'yarn') {
    // a ball of yarn: a round and a curl of thread over it
    c.beginPath(); c.arc(0, 0, p.size, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = Math.max(1, p.size * 0.28);
    c.beginPath(); c.arc(0, 0, p.size * 0.6, 0.3, 2.6); c.stroke();
  } else if (p.kind === 'spark') {
    // a four-pointed sparkle
    const s = p.size * (1 - k * 0.4);
    c.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.32 : s, a = (i / 8) * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
  } else if (p.kind === 'ring') {
    c.lineWidth = 4 * (1 - k) + 1;
    c.beginPath(); c.arc(0, 0, p.size * (0.4 + k * 1.2), 0, Math.PI * 2); c.stroke();
  } else if (p.kind === 'ray') {
    const a = p.size * (0.5 + k), b = p.size * (0.9 + k * 1.4);
    c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(a, 0); c.lineTo(b, 0); c.stroke();
  } else {
    c.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
  }
  c.restore();
}

function frame(now: number) {
  // the pieces live by the clock, a long frame at most MAX_STEP of it: on a slow device (the CI runner draws 1-2 frames
  // a second) they still fly out in a few frames, not in twenty (the red gate of 96d496d3, 2026-12-08)
  const dt = juiceState.still ? 0 : Math.min(MAX_STEP, (now - last) / 1000);
  last = now;
  const c = ctx;
  if (!c || !canvas) { parts = []; raf = 0; return; }
  c.clearRect(0, 0, canvas.width, canvas.height);
  parts = parts.filter((p) => (p.age += dt) < p.life);
  for (const p of parts) {
    if (p.kind !== 'ring' && p.kind !== 'ray') {
      p.vy += GRAVITY * (p.kind === 'paper' ? 0.35 : 1) * dt;
      if (p.kind === 'paper') p.vx *= 1 - 1.5 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    p.turn += p.spin * dt;
    draw(c, p);
  }
  c.globalAlpha = 1;
  if (parts.length) raf = requestAnimationFrame(frame);
  else { raf = 0; c.clearRect(0, 0, canvas.width, canvas.height); }
}

/** The colour a button's pieces take: its own fill, or the warm yellow of a star when it has none of its own. */
function colorOf(b: Element): string {
  const bg = getComputedStyle(b).backgroundColor;
  const m = /rgba?\(([^)]+)\)/.exec(bg ?? '');
  if (!m) return CONFETTI[0];
  const [r, g, bl, a = '1'] = m[1].split(',').map((s) => s.trim());
  if (Number(a) < 0.5 || (Number(r) > 235 && Number(g) > 235 && Number(bl) > 235)) return CONFETTI[0];
  return `rgb(${r}, ${g}, ${bl})`;
}

/** The spring of a pressed button: squashed, then a bounce past its size, then still (on `scale`, not `transform`). */
export function spring(b: Element): void {
  if (!juiceState.on || typeof (b as HTMLElement).animate !== 'function') return;
  const frames = reducedMotion() ? [{ scale: '1' }, { scale: '0.97' }, { scale: '1' }] : [{ scale: '1' }, { scale: '0.86' }, { scale: '1.08' }, { scale: '1' }];
  (b as HTMLElement).animate(frames, { duration: reducedMotion() ? 150 : 320, easing: 'ease-out' });
  juiceState.springs++;
}

/** A press's pieces out of (x, y): balls of yarn and sparkles, up and out. */
export function burst(x: number, y: number, color: string = CONFETTI[0]): void {
  if (!juiceState.on) return;
  const n = pick(BURST);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 220 + Math.random() * 180;
    add({ kind: i % 3 === 0 ? 'spark' : 'yarn', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: LIFE.burst, size: 3 + Math.random() * 3,
      color: i % 3 === 0 ? '#fff4b8' : color, spin: (Math.random() - 0.5) * 8, turn: Math.random() * 6 });
  }
  juiceState.bursts++;
}

/** The flash of stars won at (x, y): a ring, its rays and a few sparkles. */
export function flash(x: number, y: number): void {
  if (!juiceState.on) return;
  add({ kind: 'ring', x, y, vx: 0, vy: 0, life: LIFE.flash, size: 22, color: '#ffd23f', spin: 0, turn: 0 });
  const rays = pick(RAYS);
  for (let i = 0; i < rays; i++) add({ kind: 'ray', x, y, vx: 0, vy: 0, life: LIFE.flash, size: 16, color: '#ffe680', spin: 0, turn: (i / rays) * Math.PI * 2 });
  for (let i = 0; i < pick([4, 1] as const); i++) {
    const a = Math.random() * Math.PI * 2;
    add({ kind: 'spark', x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 - 80, life: LIFE.flash, size: 5, color: '#fff4b8', spin: 3, turn: 0 });
  }
  juiceState.flashes++;
}

/** The pop of the gift card at (x, y): confetti out of its middle. */
export function pop(x: number, y: number): void {
  if (!juiceState.on) return;
  const n = pick(POP);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6, v = 260 + Math.random() * 260;
    add({ kind: 'paper', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: LIFE.pop, size: 4 + Math.random() * 3,
      color: CONFETTI[i % CONFETTI.length], spin: (Math.random() - 0.5) * 14, turn: Math.random() * 6 });
  }
  juiceState.pops++;
}

/** The middle of an element on the screen. */
export const middleOf = (e: Element): [number, number] => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/** Listens to every press of a button in the page (once): its spring and its pieces. */
export function installJuice(): void {
  if (installed) return;
  installed = true;
  // under ?debug off from the first tap of the start screen, unless the walkthrough turned it on (src/game/debug.ts)
  try { if (new URLSearchParams(location.search).has('debug')) juiceState.on = sessionStorage.getItem(JUICE_ON) === '1'; } catch { /* ignore */ }
  document.addEventListener('pointerdown', (e) => {
    if (!juiceState.on) return;
    const b = (e.target as Element | null)?.closest?.('button');
    if (!b || (b as HTMLButtonElement).disabled) return;
    spring(b);
    burst(e.clientX, e.clientY, colorOf(b));
  }, { capture: true, passive: true });
}
