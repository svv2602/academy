import './pet-home.css';
import { t } from './strings';

/**
 * «Додому» over the pet that walks after her (the customer's question of 2026-12-23: how to send it home, without the
 * book): a tap on the pet shows the button over its head for a few seconds; pressed, the pet runs off to the glade
 * (src/game/pets.ts sendHome). It is no card: she walks on, a touch anywhere else takes the button away.
 */

/** How long it stands, s of game time: on a slow device by the clock it was gone after a few frames, before a finger got to it. */
export const PET_HOME_S = 5;
/** px kept clear: the column of the jump on the right (./CLAUDE.md «Кнопки справа»), the top row, the bottom; upright - all of the buttons below. */
const CLEAR = { side: 12, right: 130, top: 70, bottom: 120, tallBottom: 340 } as const;

/**
 * The button's left top corner for a point of the window, kept off the other buttons (pure). `act` - the left edge of the
 * action button while it stands, null - none: only then is its place kept, else the button would go off the pet, over the
 * heroine. One that comes later meets no «Додому»: she walks by a touch, and a touch takes it away.
 */
export function petHomeAt(x: number, y: number, w: number, h: number, view: { w: number; h: number }, act: number | null = null): { left: number; top: number } {
  const tall = view.h > view.w;
  const right = tall ? CLEAR.side : act === null ? CLEAR.right : view.w - act + CLEAR.side, bottom = tall ? CLEAR.tallBottom : CLEAR.bottom;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
  return { left: clamp(x - w / 2, CLEAR.side, view.w - right - w), top: clamp(y - h - 10, CLEAR.top, view.h - bottom - h) };
}

let button: HTMLButtonElement | null = null, left = 0, press: () => void = () => {};

/** Takes the button away (a scene, a card, a touch elsewhere, its time over). */
export function hidePetHome(): void {
  left = 0;
  button?.classList.add('hidden');
}

/** A frame: `canMove` - she is free to walk (a scene, a task or a menu takes the button away), `dt` - s of game time. */
export function tickPetHome(canMove: boolean, dt: number): void {
  if (left > 0 && (!canMove || (left -= dt) <= 0)) hidePetHome();
}

/** Shows it over the point `at` (of the camera's picture: -1..1 both ways); `go` - pressed. */
export function showPetHome(at: { x: number; y: number }, go: () => void): void {
  if (!button) {
    const b = button = document.createElement('button');
    b.id = 'petHome';
    b.addEventListener('click', () => { hidePetHome(); press(); });
    document.addEventListener('pointerdown', (e) => { if (e.target !== b) hidePetHome(); }, true);
    document.body.appendChild(b);
  }
  press = go;
  button.textContent = `🏡 ${t('pet_home')}`;
  button.classList.remove('hidden');
  const a = document.getElementById('btnAct'), act = a && !a.classList.contains('hidden') ? a.getBoundingClientRect().left : null;
  const r = button.getBoundingClientRect(), p = petHomeAt((at.x * 0.5 + 0.5) * innerWidth, (-at.y * 0.5 + 0.5) * innerHeight, r.width, r.height, { w: innerWidth, h: innerHeight }, act);
  button.style.left = `${Math.round(p.left)}px`; button.style.top = `${Math.round(p.top)}px`;
  left = PET_HOME_S;
}
