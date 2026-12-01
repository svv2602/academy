/**
 * The finds grown again (PLAY-40, the customer's word of 2026-11-30: «предмети відростають», and «більше предметів у світах»: 5-6, not
 * 3-4): the finds of a world's collections lie once (PLAY-25), so each new day a world with places of the find of the day
 * (PLAY-26) lays out 5 or 6 more of its kinds there, one of them rare and the rest common (PLAY-41; as many as it has places free: the sky's 5) - at the places other than today's find of the day, which are checked off the path and the
 * other finds by the world's own test. Taken, one goes to the stash alone (./stash.ts): no star, not into `ws.found`,
 * not into the book. The search stays a game; nothing piles up - a day not played lays out nothing more the next.
 *
 * What was taken today is the world's `ws.regrow` (an optional field, no new version, mended where read): the day,
 * the numbers of the finds of that day taken, and whether the cat told of them (`told`, once a day a world).
 */
import type { WorldState } from '../core/save';
import { setKindsOf, tierOf, type CollectDef, type CollectKind } from './collections';
import { dailyPlace, dayNumber, seedOf, type DailyDef } from './daily-find';

/** The most finds a world grows again on a day: each kind's mesh keeps this many more places for them (./collect-items.ts). */
export const REGROW_MAX = 6;
/** And the fewest. */
export const REGROW_MIN = 5;

/** A find grown again today: its number in the day's list, its kind and place (the map's metres). */
export interface Regrown { readonly n: number; readonly kind: CollectKind; readonly x: number; readonly z: number }


/**
 * What a world grows again on `day`: 5 or 6 finds (fewer where fewer places are free) of its kinds of sets (never a piece of the picture) at as many of its
 * places of the find of the day, never at today's find of the day's place. None for a world without such places or sets.
 * The same world and day give the same list; asking changes nothing.
 */
export function regrowOf(world: { id: string; daily?: DailyDef; collect?: CollectDef }, day: string): Regrown[] {
  const places = world.daily?.places ?? [], kinds = world.collect ? setKindsOf(world.collect) : [];
  if (places.length < 2 || !kinds.length) return [];
  const d = ((dayNumber(day) % 1e6) + 1e6) % 1e6, seed = seedOf(world.id), skip = dailyPlace(places.length, day);
  const free = places.map((_, i) => i).filter((i) => i !== skip);
  const count = Math.min(free.length, REGROW_MIN + ((d + seed) % (REGROW_MAX - REGROW_MIN + 1)));
  // the free places in an order of the day: a step coprime to their number walks them all
  let step = 1 + ((d * 7 + seed) % Math.max(1, free.length - 1));
  while (gcd(step, free.length) !== 1) step++;
  const start = (d * 3 + seed) % free.length;
  // exactly one rare kind a day (PLAY-41: the common ones grow much, the rare little), the rest common; a world with
  // kinds of one tier only grows them all in turn
  const common = kinds.filter((k) => tierOf(k) === 'common'), rare = kinds.filter((k) => tierOf(k) === 'rare');
  const rareAt = common.length && rare.length ? (d + seed) % count : -1;
  const kindOf = (n: number): CollectKind => {
    if (rareAt < 0) return kinds[(d + seed + n) % kinds.length];
    if (n === rareAt) return rare[(d + seed) % rare.length];
    return common[(d + seed + n - (n > rareAt ? 1 : 0)) % common.length];
  };
  return Array.from({ length: count }, (_, n) => {
    const at = places[free[(start + n * step) % free.length]];
    return { n, kind: kindOf(n), x: at.x, z: at.z };
  });
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** The numbers of the finds of `day` taken (mended where read: another day or a broken field - none). */
export function regrownTaken(ws: Pick<WorldState, 'regrow'>, day: string): readonly number[] {
  const r = ws.regrow;
  if (!r || r.day !== day || !Array.isArray(r.taken) || r.taken.some((n) => !Number.isInteger(n))) return [];
  return r.taken;
}

/** Marks the find `n` of `day` taken (the day's record starts anew on another day). */
export function takeRegrown(ws: Pick<WorldState, 'regrow'>, day: string, n: number): void {
  const taken = regrownTaken(ws, day);
  if (taken.includes(n)) return;
  ws.regrow = { day, taken: [...taken, n], ...(ws.regrow?.day === day && ws.regrow.told ? { told: true as const } : {}) };
}

/** Whether the cat told of today's finds grown again in this world. */
export const regrowTold = (ws: Pick<WorldState, 'regrow'>, day: string): boolean => ws.regrow?.day === day && ws.regrow.told === true;

/** The cat told of them today. */
export function markRegrowTold(ws: Pick<WorldState, 'regrow'>, day: string): void {
  ws.regrow = { day, taken: [...regrownTaken(ws, day)], told: true };
}
