/**
 * The wonder of the Sky Islands (PLAY-62, the deferred episodes Д8; the customer's word of 2026-12-04 «Всё сразу»): once
 * Veterok's chain is done, on the west edge of the pier's island a little cloud hangs over the rim. As she comes to the
 * edge, it thins in a couple of seconds of game time and shows a ledge below the rim with a flag on it; when she has
 * gone off, it thickens again. While the ledge is open, the action button by the edge says «👉 Покажи Ветерку»: Veterok
 * turns to the flag, says where the wind blows from, and a sail spreads on his airship, turned to it. The world keeps it
 * (the mark `ledge`): on later visits the sail stands spread, the flag is there when the cloud thins.
 *
 * Here the places and the course of the wonder, pure: a test reads them in Node. The world draws them (./ledge-play.ts).
 */
import { ISLANDS, RAIL, type Place } from './layout';

const P = ISLANDS.pier;
/** rad: the way out of the pier's middle to the ledge - west (-x). */
export const LEDGE_FACE = -Math.PI / 2;
const out = (d: number): Place => ({ x: P.x + Math.sin(LEDGE_FACE) * d, z: P.z + Math.cos(LEDGE_FACE) * d });
/** Where the ledge sticks out of the island's side, under its rim; m below the island's top. */
export const LEDGE = { ...out(P.r + 0.7), down: 1.1 };
/** Where she stands to see it: inside the rail, at the edge over it - the action button's middle. */
export const VIEW = out(P.r - RAIL - 0.8);
/** m: nearer VIEW than this, the cloud thins; farther than AWAY, it thickens again; the action button's reach. */
export const OPEN_R = 4, AWAY = 12, BUTTON_R = 2.2;
/** s of game time: the cloud thins in THIN_S, thickens back in THICK_S. */
export const THIN_S = 2, THICK_S = 1.5;
/** How thin the cloud must be for the ledge to count as open (its opacity left, 1 - k). */
export const OPEN_K = 0.8;
/** m from the pier's middle: nearer, the ledge, its cloud and the sail are drawn (the budget of the sky's draw calls). */
export const SHOW_R = 25;

/** The cloud over the ledge: `k` 0 - thick, 1 - thinned; `phase` the way it goes. */
export type CloudPhase = 'thick' | 'thinning' | 'open' | 'thickening';

/**
 * One step of the cloud in game time: it thins while she is near VIEW (and the wonder may come), thickens once she is
 * AWAY from it. Pure: the world and the test drive it.
 */
export function cloudStep(c: { k: number; phase: CloudPhase }, dt: number, hero: Place, may: boolean): { k: number; phase: CloudPhase } {
  const d = Math.hypot(hero.x - VIEW.x, hero.z - VIEW.z);
  let { k, phase } = c;
  if ((phase === 'thick' || phase === 'thickening') && may && d < OPEN_R) phase = 'thinning';
  if ((phase === 'open' || phase === 'thinning') && (d > AWAY || !may)) phase = 'thickening';
  if (phase === 'thinning') { k = Math.min(1, k + dt / THIN_S); if (k >= 1) phase = 'open'; }
  if (phase === 'thickening') { k = Math.max(0, k - dt / THICK_S); if (k <= 0) phase = 'thick'; }
  return { k, phase };
}
/** The ledge is open: the cloud is thin enough to see the flag. */
export const isOpen = (k: number) => k >= OPEN_K;
