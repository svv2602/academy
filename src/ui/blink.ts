/**
 * «Заплющ очі» (PLAY-52, hide-and-seek with Imbir, src/worlds/sweet/hide-play.ts): the screen dims softly a moment while
 * he goes to hide - never black, nothing to press, every tap passing through (the game goes on under it). A page
 * element, not the scene: no draw call. Called again while it dims, it starts again.
 */
import './blink.css';

/**
 * The state the walkthrough reads (?debug): whether it dims now; `hold` - the next dim stands still at its middle
 * until `releaseBlink` (the walkthrough pictures it: the dim of 1.2 s is over before a picture of a slow page is taken).
 */
export const blinkState = { on: false, hold: false };
let timer: ReturnType<typeof setTimeout> | null = null;

const end = () => {
  const el = document.getElementById('blink');
  el?.classList.remove('on', 'held');
  blinkState.on = false;
  if (timer) clearTimeout(timer);
  timer = null;
};

/** Dims the screen for `ms` (in, a while, out), softly. */
export function blink(ms: number): void {
  let el = document.getElementById('blink');
  if (!el) { el = document.createElement('div'); el.id = 'blink'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.classList.remove('on', 'held'); void el.offsetWidth;
  blinkState.on = true;
  if (timer) clearTimeout(timer);
  timer = null;
  if (blinkState.hold) { el.classList.add('held'); return; }
  el.style.animationDuration = `${ms}ms`;
  el.classList.add('on');
  timer = setTimeout(end, ms);
}

/** Lets a dim held at its middle go (`blinkState.hold`): it ends now. */
export function releaseBlink(): void {
  blinkState.hold = false;
  if (document.getElementById('blink')?.classList.contains('held')) end();
}
