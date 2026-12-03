/**
 * «Заплющ очі» (PLAY-52, hide-and-seek with Imbir, src/worlds/sweet/hide.ts): the screen dims softly a moment while he
 * goes to hide - never black, nothing to press, every tap passing through (the game goes on under it). A page element,
 * not the scene: no draw call. Called again while it dims, it starts again.
 */
import './blink.css';

/** The state the walkthrough reads (?debug): whether it dims now. */
export const blinkState = { on: false };
let timer: ReturnType<typeof setTimeout> | null = null;

/** Dims the screen for `ms` (in, a while, out), softly. */
export function blink(ms: number): void {
  let el = document.getElementById('blink');
  if (!el) { el = document.createElement('div'); el.id = 'blink'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.classList.remove('on'); void el.offsetWidth;
  el.style.animationDuration = `${ms}ms`;
  el.classList.add('on');
  blinkState.on = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { el!.classList.remove('on'); blinkState.on = false; timer = null; }, ms);
}
