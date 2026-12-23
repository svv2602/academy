/**
 * The cat's meeting on a new day (PLAY-21, R37, R40, R44; the rule of the gift is src/game/session.ts `dailyGift`).
 *
 * "Play" or "Continue" of a game played before (src/game/start.ts, `enterWorld`): on the first launch on a new date of
 * the device's clock the cat says hello - one of five, never the one it said at the last meeting - and gives one star of
 * the day (one of the two lines of the gift, the star through the game's own `addStars`, a caption "+1 ⭐" over the
 * counter). Short (about five seconds, R40): where the child stopped is not told here. On the same day it is the old
 * welcome back - but not indoors at her home (`WorldDef.indoors`), where her family speaks before him
 * (`WorldDef.greeted`). Days skipped give one star, not more; nothing is ever taken (R51).
 *
 * "Where we stopped" (R40): a tap on the cat with no line in the bubble (src/game/player.ts) says one of five lines by
 * the state of the world played - read through `g` at the tap, never kept. With a line in the bubble the tap repeats
 * it, as it always did (VOICE-08).
 *
 * `giftState.held`: the walkthrough's own lever (window.__game.gift, ?debug only, src/game/debug.ts): while it is pulled
 * no gift is given and the meeting is the same-day welcome - the saves of its pieces do not depend on the real date
 * (R61). The game never pulls it.
 * `giftState.at`: the walkthrough's moment of the gift (window.__game.gift.pin): while set, the gift reads its day from
 * it, not from the clock - a block that meets the cat a new day and then the same day is one day even when it runs
 * through midnight (the CI run of 2026-11-23 went over 00:00 UTC between the two: "the same day changed the date of
 * the gift"). Null in the game.
 */
import { speaking } from '../core/audio';
import type { Game } from '../game/context';
import { dailyGift } from '../game/session';
import { dayKey } from '../game/playtime';
import { waitingKey, waitingState } from '../game/waiting';
import type { WorldState } from '../core/save';
import { pictureNow } from './explore-word';
import { archStateOf } from '../game/arch';
import { pickOther } from './session';
import { t, type SpokenKey } from './strings';
import { el } from './ui';

/** The cat's hellos of a new day: it picks one, never the one of the last meeting (e4-texts.md §3). */
export const HELLOS = ['hello_1', 'hello_2', 'hello_3', 'hello_4', 'hello_5'] as const satisfies readonly SpokenKey[];
/** The lines of the star of the day. */
export const GIFTS = ['gift_star_1', 'gift_star_2'] as const satisfies readonly SpokenKey[];
/** "Where we stopped", by the state of the world (e4-texts.md §3). */
export type LeftKey = 'left_new_world' | 'left_mid_chain' | 'left_between' | 'left_before_final' | 'left_after_artifact';
/** How long a line of the meeting stays in the bubble, ms (each one waits for its voice anyway). */
const HOLD_MS = 4000;
/** How long "where we stopped" stays in the bubble, ms: long enough to read, and for a second tap to repeat it. */
const LEFT_HOLD_MS = 8000;
/** How long the caption of the gift stays, ms. */
const CAPTION_MS = 4000;
/** The hello said last, on this device (a hello of yesterday is not said again today). */
const LAST_KEY = 'amw-hello';

/** The walkthrough's lever and its moment of the gift (see the head of the file); false and null in the game. */
export const giftState: { held: boolean; at: number | null } = { held: false, at: null };

/** What the line "where we stopped" reads of the world played: its characters (their chains) and its progress. */
export interface LeftWorld { characters?: readonly { id: string; steps: readonly unknown[] }[] }

/**
 * The line "where we stopped" for the state of a world: the artifact restored; else every part with her; else a chain
 * begun and not finished; else a chain finished (and none begun); else nothing begun yet.
 */
export function leftKey(world: LeftWorld, ws: Pick<WorldState, 'quests' | 'final'>): LeftKey {
  if (ws.final) return 'left_after_artifact';
  const chars = world.characters ?? [];
  const steps = chars.map((c) => [ws.quests[c.id] ?? 0, c.steps.length] as const);
  const done = steps.filter(([n, len]) => n >= len).length;
  if (chars.length && done === chars.length) return 'left_before_final';
  if (steps.some(([n, len]) => n > 0 && n < len)) return 'left_mid_chain';
  if (done > 0) return 'left_between';
  return 'left_new_world';
}

const lastHello = (): SpokenKey | null => {
  try { const v = localStorage.getItem(LAST_KEY); return (HELLOS as readonly string[]).includes(v ?? '') ? v as SpokenKey : null; } catch { return null; }
};
const rememberHello = (k: SpokenKey) => { try { localStorage.setItem(LAST_KEY, k); } catch { /* ignore */ } };

/** The caption of the gift (not spoken). */
const giftCaption = (): string => t('gift_caption');

/** Where the caption stands with no bubble on screen, and how far under the bubble it stands with one. */
export const CAPTION_TOP = 'calc(env(safe-area-inset-top,0px) + 64px)', CAPTION_GAP = 10;

/**
 * The caption stands under the cat's bubble, wherever that ends: its place is read from the bubble as the page laid it
 * out, again whenever the bubble's words or size change. It stood 64 px from the top - a number that fitted a bubble of
 * one line on a wide screen - and lay over the second line of the cat's words on a phone held upright, and in the
 * runner's font held sideways too (2026-12-02). With no bubble: where it always stood.
 */
function placeCaption(node: HTMLElement) {
  const b = el.bubble, up = !b.classList.contains('hidden') && b.offsetHeight > 0;
  // the layout box, not the drawn one: the bubble pops in by a scale, and its drawn bottom is higher for a moment
  node.style.top = up ? `${b.offsetTop + b.offsetHeight + CAPTION_GAP}px` : CAPTION_TOP;
}

/** The caption "+1 ⭐" under the cat's words for a moment; made on first use. */
function showCaption() {
  let node = document.getElementById('giftCaption');
  if (!node) {
    node = document.createElement('div');
    node.id = 'giftCaption';
    node.style.cssText = `position:fixed;left:50%;top:${CAPTION_TOP};transform:translateX(-50%);`
      + 'z-index:30;padding:8px 16px;border-radius:999px;background:rgba(255,255,255,.92);color:#5a3a7a;'
      + 'font:700 20px/1.2 var(--font);box-shadow:0 4px 14px rgba(0,0,0,.18);pointer-events:none;white-space:nowrap';
    document.body.appendChild(node);
  }
  node.textContent = giftCaption();
  node.classList.remove('hidden');
  const shown = node, since = Date.now();
  // it follows the bubble while it is shown: the line of the gift takes the place of the hello, one line or two
  const follow = () => placeCaption(shown);
  follow();
  const words = new MutationObserver(follow);
  words.observe(el.bubble, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true });
  const size = typeof ResizeObserver === 'function' ? new ResizeObserver(follow) : null;
  size?.observe(el.bubble);
  addEventListener('resize', follow);
  // hidden once the line of the gift is over, and not before CAPTION_MS
  return () => {
    setTimeout(() => {
      shown.classList.add('hidden');
      words.disconnect(); size?.disconnect(); removeEventListener('resize', follow);
    }, Math.max(0, CAPTION_MS - (Date.now() - since)));
  };
}

/** What the meeting needs of the game. */
type Host = Pick<Game, 'save' | 'speech' | 'addStars' | 'above' | 'cat' | 'persist' | 'world' | 'hero'>;

/** The line of what waits for her today (src/game/waiting.ts), null - none or held by the walkthrough. */
const waitingNow = (g: Host, now: number, newDay: boolean) => (waitingState.held ? null : waitingKey(g.save, dayKey(new Date(now)), g.world.id, newDay));

/**
 * The meeting after "Play" / "Continue" of a game played before: hello and the star of the day on the first launch on a
 * new date, else the old welcome back. Settles when the cat has said its lines.
 */
export async function meet(g: Host, now = Date.now()): Promise<void> {
  const at = g.hero.root.position, home = !!g.world.indoors?.(at.x, at.z);
  // at home her family speaks first, the cat after them (the customer 2026-12-14: «Сначала родители»); waited for
  // before the gift is taken, so that a page closed meanwhile keeps the star for the next launch
  if (home) await g.world.greeted?.();
  const gift = giftState.held ? 0 : dailyGift(g.save, giftState.at ?? now);
  if (!gift) {
    // later the same day: what waits for her takes the place of the welcome back (src/game/waiting.ts)
    const wait = waitingNow(g, giftState.at ?? now, false);
    if (wait) { await g.speech.line(wait, 'hint', HOLD_MS); return; }
    // at home her family meets her: no «welcome back» of the cat there (the customer 2026-12-14: «Убрать дома»)
    if (!home) await g.speech.line('welcome_back', 'hint', 5000);
    return;
  }
  g.persist();   // the date of the gift is stored at once: a reload in the middle of the meeting gives no second star
  const hello = pickOther(HELLOS, lastHello());
  rememberHello(hello);
  await g.speech.line(hello, 'hint', HOLD_MS);
  g.addStars(1, g.above(g.cat.root.position, 0.8));   // the one star of the day (dailyGift gave 1)
  const hide = showCaption();
  await g.speech.line(pickOther(GIFTS, null), 'hint', HOLD_MS);
  hide();
  // one line of what waits for her today, the most interesting (src/game/waiting.ts)
  const wait = waitingNow(g, giftState.at ?? now, true);
  if (wait) await g.speech.line(wait, 'hint', HOLD_MS);
}

/**
 * The very first launch (the opening scene, no meeting): the day is marked as given, with no star - else a second launch
 * the same day would bring a hello and a star as on a new day.
 */
export function firstDay(g: Pick<Game, 'save' | 'persist'>, now = Date.now()): void {
  if (giftState.held) return;
  if (dailyGift(g.save, giftState.at ?? now)) g.persist();
}

/** A tap on the cat (src/game/player.ts): the line of the bubble once more; with the bubble empty - where we stopped. */
export function catTap(g: Pick<Game, 'speech' | 'world' | 'worldId' | 'ws' | 'save'>): void {
  if (!el.bubble.classList.contains('hidden')) { g.speech.repeat(); return; }
  if (speaking()) return;   // as a repeat: a line that sounds is not cut off
  // after the final, a picture left undone: its word again (src/game/explore-lead.ts); set, and the arch it woke not seen
  // yet - the word of the arch, where the sparkles lead (the world's own word of the Tree goes before it)
  const woken = archStateOf(g.save, g.worldId) === 'woke' ? 'explore_woke' as const : null;
  void g.speech.line(pictureNow.key ?? g.world.left?.(g.ws, g.save, 'tap') ?? woken ?? leftKey(g.world, g.ws), 'hint', LEFT_HOLD_MS);
}
