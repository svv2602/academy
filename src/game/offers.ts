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
 * - `path`: the word of the way on - the picture that wakes the next arch, the arch it woke (./explore-lead.ts; the
 *   customer's word of 2026-12-16: the picture is a must, the rest is hers to wish): it waits for no window, only for the
 *   finale and for no scene; while one is due (`offers.path`), no `card` and no `word` goes before it; it takes the window.
 * - `gift`: a gift she has earned: waits for the end of the story and the scene as every card does (the caller's calm
 *   screen), ignores the window and the finale rule; showing it takes the window.
 * - `ask`: a request of a resident she talks to (its season's, its potion's hint, the errand of the day): no offer of the
 *   game's own, only the road holds it.
 *
 * `road` (./arch.ts `roadOn`, the audit of 2026-12-23): something has just opened - an arch, the feast at the Tree - and she
 * is on her way to it. Until she is there everything but the world's own words and the word of the way waits: the card of
 * a problem came ten seconds after the portal woke, and one resident asked three things in half a minute.
 *
 * Under ?debug the guard is off (`offers.on = false`, src/game/debug.ts) like the cards the walkthrough holds; the lever
 * `__game.offers.on()` turns it on for the pass that watches it. Not saved: the time of the window is the visit's.
 */
import { OFFER_WINDOW_S } from '../core/tuning';
import type { Save } from '../core/save';

export type OfferKind = 'card' | 'word' | 'world' | 'path' | 'gift' | 'ask';

export interface OfferState {
  /** Game seconds since the last offer that took the window. */
  since: number;
  /** The first world's finale is behind her. */
  finale: boolean;
  /** A scene, a talk or a task is on. */
  busy: boolean;
  /** A word of the way on is due and not said yet. */
  path?: boolean;
  /** She is on the road to what has just opened. */
  road?: boolean;
}

/** The rule alone (tested apart from the game). */
export function mayOffer(kind: OfferKind, s: OfferState): boolean {
  if (s.road && kind !== 'world' && kind !== 'path') return false;
  if (kind === 'gift' || kind === 'ask') return true;
  if (!s.finale) return false;
  if (kind === 'world') return true;
  if (kind === 'path') return !s.busy;
  return !s.busy && !s.path && s.since >= OFFER_WINDOW_S;
}

/** Whether the kind takes the window once it is shown or said. */
export const takesWindow = (kind: OfferKind): boolean => kind !== 'world' && kind !== 'ask';

const state = { since: OFFER_WINDOW_S, on: true, path: false, taken: [] as OfferKind[] };
let reading: { save: () => Pick<Save, 'worlds'> | null; busy: () => boolean; road?: () => boolean } | null = null;

export const offers = {
  /** The game's reading of itself, set once by the loop (src/game/loop.ts). */
  read(r: NonNullable<typeof reading>) { reading = r; },
  /** A frame of the game: `playing` - the page is hers (not paused, not hidden, not a menu). */
  tick(dt: number, playing: boolean) { if (playing) state.since = Math.min(OFFER_WINDOW_S, state.since + dt); },
  /** May an offer of this kind begin now? A question only: nothing is taken. */
  may(kind: OfferKind): boolean {
    if (!state.on || !reading) return true;   // no game to ask: nothing to guard (the units of the cards)
    const save = reading.save();
    return mayOffer(kind, { since: state.since, finale: save?.worlds?.fairy?.final === true, busy: reading.busy(), path: state.path, road: reading.road?.() === true });
  },
  /** The offer really began (the card is shown, the word starts): it takes the window. */
  took(kind: OfferKind) { state.taken.push(kind); if (takesWindow(kind)) state.since = 0; },
  /** Whether a word of the way on is due now (./explore-lead.ts tells it as it counts): the other offers wait after it. */
  path(due: boolean) { state.path = due; },
  /** The walkthrough's reading and levers (?debug). */
  get on() { return state.on; },
  set on(v: boolean) { state.on = v; },
  reset() { state.since = OFFER_WINDOW_S; state.path = false; state.taken = []; },
  state: () => ({ on: state.on, since: Math.round(state.since * 10) / 10, taken: [...state.taken] }),
};
