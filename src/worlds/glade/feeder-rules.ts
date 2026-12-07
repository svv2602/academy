import { PLANTS, type Plant } from '../../game/build/plants';

/**
 * The feeders of the plot (the lead's plan (2), the customer's «да, так» of 2026-12-07): a feeder is filled by
 * «Насипати» at it - one crop of each plant in the store, up to FILL_MAX, taken from the store - and the guests and the
 * pets whose plant is in it come to it by themselves, now and then, and eat one each time. Kept in the place's optional
 * field `worlds.glade.feeder = { "x,z": { <plant>: n } }` (a feeder's cell); a damaged field is none. Pure: tested alone.
 */
export type Feed = Partial<Record<Plant, number>>;
/** How many crops a fill puts in at most, and a feeder holds at most of a plant. */
export const FILL_MAX = 4, HOLD_MAX = 9;

/** The feeders' contents of the place's state (only valid cells and counts kept). */
export function feedersOf(ws: Record<string, unknown>): Record<string, Feed> {
  const f = ws.feeder;
  if (!f || typeof f !== 'object' || Array.isArray(f)) return {};
  const out: Record<string, Feed> = {};
  for (const [k, v] of Object.entries(f as Record<string, unknown>)) {
    if (!/^\d+,\d+$/.test(k) || !v || typeof v !== 'object') continue;
    const feed: Feed = {};
    for (const p of PLANTS) { const n = (v as Record<string, unknown>)[p]; if (Number.isInteger(n) && (n as number) > 0) feed[p] = Math.min(HOLD_MAX, n as number); }
    if (Object.keys(feed).length) out[k] = feed;
  }
  return out;
}
/** Whether a fill would put anything in: a crop in the store and room for it. */
export const canFill = (feed: Feed, crops: Readonly<Feed>): boolean => PLANTS.some((p) => (crops[p] ?? 0) > 0 && (feed[p] ?? 0) < HOLD_MAX);
/** Fills a feeder from the store: one of each plant in it, in the order of PLANTS, FILL_MAX at most; the plants moved. */
export function fill(feed: Feed, crops: Feed): Plant[] {
  const moved: Plant[] = [];
  for (const p of PLANTS) {
    if (moved.length >= FILL_MAX) break;
    if ((crops[p] ?? 0) <= 0 || (feed[p] ?? 0) >= HOLD_MAX) continue;
    crops[p] = (crops[p] ?? 0) - 1; if (!crops[p]) delete crops[p];
    feed[p] = (feed[p] ?? 0) + 1;
    moved.push(p);
  }
  return moved;
}
/** The nearest feeder holding the plant (cells `x,z`, their places by `at`); null - none. */
export function feederFor(plant: Plant, feeders: Readonly<Record<string, Feed>>, from: { x: number; z: number }, at: (x: number, z: number) => { x: number; z: number }): string | null {
  let best: string | null = null, bd = Infinity;
  for (const [k, feed] of Object.entries(feeders)) {
    if (!(feed[plant] ?? 0)) continue;
    const [x, z] = k.split(',').map(Number), p = at(x, z), d = Math.hypot(p.x - from.x, p.z - from.z);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}
/** One crop of the plant eaten from the feeder: false - none there. */
export function eat(feeders: Record<string, Feed>, key: string, plant: Plant): boolean {
  const feed = feeders[key];
  if (!feed || !(feed[plant] ?? 0)) return false;
  feed[plant] = (feed[plant] ?? 0) - 1;
  if (!feed[plant]) delete feed[plant];
  if (!Object.keys(feed).length) delete feeders[key];
  return true;
}
