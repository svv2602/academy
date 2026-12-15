import './ghost-hand.css';

/**
 * The hand that shows how to walk (the lead of the first minutes, 2026-12-15): on a touch screen, at the first entry into the
 * first world, a pale hand draws the stick's path on the left of the screen when five seconds pass with no touch, twice,
 * and goes at any touch - for good: it is not shown again (Save.tipHand). No words, nothing to read.
 */
export const HAND = { waitS: 5, repeats: 2, shownS: 2.4, gapS: 1.6 } as const;

export interface HandState { idle: number; shown: number; phase: 'wait' | 'show' | 'gap' | 'done'; t: number }
export const freshHand = (): HandState => ({ idle: 0, shown: 0, phase: 'wait', t: 0 });

/**
 * One frame: `calm` - the screen is hers, `touched` - a finger went down this frame. Returns whether the hand is drawn now.
 * A touch ends it for good (`done`); the screen not being hers pauses the count.
 */
export function handStep(s: HandState, dt: number, calm: boolean, touched: boolean): boolean {
  if (s.phase === 'done') return false;
  if (touched) { s.phase = 'done'; return false; }
  if (!calm) { if (s.phase === 'show') { s.phase = 'wait'; s.idle = 0; } return false; }
  if (s.phase === 'wait') { s.idle += dt; if (s.idle >= HAND.waitS) { s.phase = 'show'; s.t = 0; } return s.phase === 'show'; }
  s.t += dt;
  if (s.phase === 'show') {
    if (s.t < HAND.shownS) return true;
    s.shown++; s.t = 0; s.phase = s.shown >= HAND.repeats ? 'done' : 'gap';
    return false;
  }
  if (s.t >= HAND.gapS) { s.t = 0; s.phase = 'show'; return true; }
  return false;
}

let el: HTMLElement | null = null;
/** Draws or hides the hand (a pale 👆 that moves up and to the side, ghost-hand.css). */
export function drawHand(on: boolean): void {
  if (!on && !el) return;
  if (!el) { el = document.createElement('div'); el.id = 'ghostHand'; el.textContent = '👆'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.classList.toggle('on', on);
}
