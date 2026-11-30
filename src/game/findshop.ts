/**
 * The shop's finds (PLAY-40, the customer's word of 2026-11-30: «лавка продає знахідки»): stars pile up while finds run
 * short, so the cat's shop sells, on a tab of its own («Знахідки»), one of any kind of a set she has found at least once
 * in the book (`ws.found` of any world: never a piece of the picture, the star dust or a fruit of the garden - they
 * have their own ways), FIND_PRICE stars each, FIND_DAY_MAX a day in all. A find bought goes to the stash (./stash.ts),
 * never into the book. What was bought today, and whether the cat told of the tab, is the save's `findBuy` (an optional field, no new version, mended where read).
 */
import type { Save } from '../core/save';
import { isSet, type CollectKind, type CollectKinds } from './collections';
import { STASH_MAX, addToStash, inStash } from './stash';

/** Stars for one find (taken by `buyFind` alone, as src/game/no-penalties.test.ts checks). */
export const FIND_PRICE = 3;
/** The most finds bought a day, all kinds together. */
export const FIND_DAY_MAX = 5;

/** The worlds as the registry knows them (src/worlds/index.ts WORLDS): their ids and their finds' kinds. */
export type FindWorlds = readonly { readonly id: string; readonly collect?: CollectKinds }[];

/** The kinds the shop sells her: of a set, at least one of it found in the book; in the order of the worlds and their finds. */
export function findsForSale(s: Pick<Save, 'worlds'>, worlds: FindWorlds): CollectKind[] {
  const out: CollectKind[] = [];
  for (const w of worlds) {
    const found = s.worlds[w.id]?.found, items = w.collect?.items ?? [];
    if (!Array.isArray(found)) continue;
    for (const n of found) {
      const kind = Number.isInteger(n) ? items[n]?.kind : undefined;
      if (kind && isSet(kind) && !out.includes(kind)) out.push(kind);
    }
  }
  return out;
}

/** How many finds she bought on `day` (another day or a broken field - none). */
export function boughtToday(s: Pick<Save, 'findBuy'>, day: string): number {
  const b = s.findBuy;
  return b && b.day === day && Number.isInteger(b.n) && b.n > 0 ? Math.min(b.n, FIND_DAY_MAX) : 0;
}

/** How many more she may buy on `day`. */
export const leftToday = (s: Pick<Save, 'findBuy'>, day: string): number => FIND_DAY_MAX - boughtToday(s, day);

/** Why one of `kind` cannot be bought now: 'day' - the day's limit, 'full' - the stash is full of it, 'stars' - too few; null - it can. */
export function cannotBuyFind(s: Pick<Save, 'stars' | 'findBuy' | 'stash'>, kind: CollectKind, day: string): 'day' | 'full' | 'stars' | null {
  if (leftToday(s, day) <= 0) return 'day';
  if (inStash(s, kind) >= STASH_MAX) return 'full';
  if (s.stars < FIND_PRICE) return 'stars';
  return null;
}

/**
 * Buys one of `kind` on `day`: the stars go, the find comes into the stash, the day's count goes up. False (and nothing
 * changed) when it is not for sale to her or cannot be bought now.
 */
export function buyFind(s: Save, worlds: FindWorlds, kind: CollectKind, day: string): boolean {
  if (!findsForSale(s, worlds).includes(kind) || cannotBuyFind(s, kind, day) !== null) return false;
  s.stars -= FIND_PRICE;
  addToStash(s, kind);
  s.findBuy = { day, n: boughtToday(s, day) + 1, ...(findsSaid(s, day) ? { said: true as const } : {}) };
  return true;
}

/** Whether the cat told of the tab of the finds on `day` (once a day, PLAY-40). */
export const findsSaid = (s: Pick<Save, 'findBuy'>, day: string): boolean => s.findBuy?.day === day && s.findBuy.said === true;

/** The cat told of it on `day`: kept with the day's count. */
export function markFindsSaid(s: Pick<Save, 'findBuy'>, day: string): void {
  s.findBuy = { day, n: boughtToday(s, day), said: true };
}
