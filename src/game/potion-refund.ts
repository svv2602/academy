/**
 * The potions of the old shop that the game no longer has (the customer 2026-12-15, «слишком много функционала»): speed, jump,
 * funny, glow, compass. Bought for stars, and nothing in the new game drinks, brews or gives them - so what stood in her stock
 * is paid back in stars, once, as they were priced (src/game/shop.ts SUPPLIES of 17a82d8e). What she earned does not vanish.
 *
 * Her stock itself is left as it is (the fields of a save are never wiped; an older game reading it back finds them). The mark
 * `GONE_MARK` of the first world says it was done: a second load adds nothing. A potion of the four the worlds brew is never
 * paid back: it is drunk, as ever. The source of a potion is not told apart (bought, brewed, given): better a star too many.
 */
import type { Save } from '../core/save';
import { worldState } from '../core/save';
import { dayKey } from './playtime';
import { markOf, setMark } from './marks';

/** The prices of the potions that went out, in stars each (the shop of 2026-11-19). */
export const GONE_PRICE: Readonly<Record<string, number>> = { speed: 25, jump: 25, funny: 20, glow: 30, compass: 30 };
/** The mark that the stars were paid back (in `marks` of the first world; the book's page of changes does not read it). */
export const GONE_MARK = 'refund-gone-potions';

/** The stars the stock of the gone potions is worth now (a damaged or missing count is none). */
export function goneWorth(s: Pick<Save, 'supplies'>): number {
  let sum = 0;
  for (const [id, price] of Object.entries(GONE_PRICE)) {
    const n = (s.supplies as Record<string, unknown> | undefined)?.[id];
    if (typeof n === 'number' && Number.isInteger(n) && n > 0) sum += n * price;
  }
  return sum;
}

/** Pays the stock of the gone potions back, once: the stars paid, 0 when there is nothing or it was done. Silent: no card, no line. */
export function refundGonePotions(s: Save, now: Date = new Date()): number {
  // nothing of them in the stock: nothing is touched (a new game gets no world entry from this, and no potion can come any more)
  const stars = goneWorth(s);
  if (stars === 0) return 0;
  const ws = worldState(s, 'fairy');
  if (markOf(ws, GONE_MARK)) return 0;
  setMark(ws, GONE_MARK, String(stars), dayKey(now));
  s.stars += stars;
  return stars;
}
