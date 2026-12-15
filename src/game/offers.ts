/**
 * The one place that decides whether the game may offer something by itself (the customer's word of 2026-12-15: «первые
 * минуты ведут ребёнка к одному делу, и ничто не перебивает сюжет»). What the child presses herself is never limited:
 * the guard sees only what the game starts on its own - a card, a calling word of the cat or a resident.
 *
 * Kinds:
 * - `card` and `word`: an offer or a calling word. At most one per OFFER_WINDOW_S of game time (not paused, not in a
 *   menu), none while a scene, a talk or a task is on (`busy`), none before the first world's finale: until then only
 *   the story speaks. A kind that is refused is not queued and not lost: whatever marks it as told is set only when it
 *   really starts, so its caller asks again at the next calm moment, never in a pile.
 * - `world`: a word of the world (the season, the hello of a place): not an offer, it takes no window, but is silent
 *   before the finale too.
 * - `gift`: a gift she has earned: waits for the end of the story and the scene as every card does (the caller's calm
 *   screen), ignores the window and the finale rule; showing it takes the window.
 *
 * Under ?debug the guard is off (`offers.on = false`, src/game/debug.ts) like the cards the walkthrough holds; the lever
 * `__game.offers.on()` turns it on for the pass that watches it. Not saved: the time of the window is the visit's.
 */
import { OFFER_WINDOW_S } from '../core/tuning';
import type { Save } from '../core/save';

export type OfferKind = 'card' | 'word' | 'world' | 'gift';

export interface OfferState {
  /** Game seconds since the last offer that took the window. */
  since: number;
  /** The first world's finale is behind her. */
  finale: boolean;
  /** A scene, a talk or a task is on. */
  busy: boolean;
}

/** The rule alone (tested apart from the game). */
export function mayOffer(kind: OfferKind, s: OfferState): boolean {
  if (kind === 'gift') return true;
  if (!s.finale) return false;
  if (kind === 'world') return true;
  return !s.busy && s.since >= OFFER_WINDOW_S;
}

/** Whether the kind takes the window once it is shown or said. */
export const takesWindow = (kind: OfferKind): boolean => kind !== 'world';

const state = { since: OFFER_WINDOW_S, on: true, taken: [] as OfferKind[] };
let reading: { save: () => Pick<Save, 'worlds'> | null; busy: () => boolean } | null = null;

export const offers = {
  /** The game's reading of itself, set once by the loop (src/game/loop.ts). */
  read(r: NonNullable<typeof reading>) { reading = r; },
  /** A frame of the game: `playing` - the page is hers (not paused, not hidden, not a menu). */
  tick(dt: number, playing: boolean) { if (playing) state.since = Math.min(OFFER_WINDOW_S, state.since + dt); },
  /** May an offer of this kind begin now? A question only: nothing is taken. */
  may(kind: OfferKind): boolean {
    if (!state.on || !reading) return true;   // no game to ask: nothing to guard (the units of the cards)
    const save = reading.save();
    return mayOffer(kind, { since: state.since, finale: save?.worlds?.fairy?.final === true, busy: reading.busy() });
  },
  /** The offer really began (the card is shown, the word starts): it takes the window. */
  took(kind: OfferKind) { state.taken.push(kind); if (takesWindow(kind)) state.since = 0; },
  /** The walkthrough's reading and levers (?debug). */
  get on() { return state.on; },
  set on(v: boolean) { state.on = v; },
  reset() { state.since = OFFER_WINDOW_S; state.taken = []; },
  state: () => ({ on: state.on, since: Math.round(state.since * 10) / 10, taken: [...state.taken] }),
};
