import { BRIDGE, PATHS, RIVER, ZONES, type Place } from './layout';

/**
 * The way past the chocolate river for the cat's sparkles (BuiltWorld.way): a straight line across it ends at its bank.
 * The shorter of the two ways on foot - over the shape bridge (it stands once its chain is done, which is before anything
 * leads over it) or round the river's end, by the way from the square to the mill.
 */

/** m: how near a point of the way the sparkles turn to the next one. */
export const AT_END = 2.5;

const side = (a: Place, b: Place, p: Place) => Math.sign((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x));
const crosses = (a: Place, b: Place, p: Place, q: Place) => side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
/** Whether the straight line from `p` to `q` goes through the river. */
export const acrossRiver = (p: Place, q: Place): boolean => RIVER.slice(1).some((b, i) => crosses(RIVER[i], b, p, q));

// the two ends of the deck, east and west of its middle, and the bend of the way square - mill round the river's end
const HALF_DECK = BRIDGE.len / 2 + 1;
export const WEST: Place = { x: BRIDGE.x - HALF_DECK, z: BRIDGE.z }, EAST: Place = { x: BRIDGE.x + HALF_DECK, z: BRIDGE.z };
export const ROUND: Place = PATHS.find((p) => p[0] === ZONES.square && p[p.length - 1] === ZONES.mill)![1];

const len = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether she can go straight from `a` to `b`: the deck of the bridge, or no river between them. */
export const straight = (a: Place, b: Place) => (a === WEST && b === EAST) || (a === EAST && b === WEST) || !acrossRiver(a, b);

/** The point to walk to next from `from` toward `to`; null - straight on. */
export function sweetWay(from: Place, to: Place): Place | null {
  if (!acrossRiver(from, to)) return null;
  // on the deck: its end on the side of the goal
  if (Math.abs(from.z - BRIDGE.z) <= BRIDGE.w && Math.abs(from.x - BRIDGE.x) < HALF_DECK) return to.x < BRIDGE.x ? WEST : EAST;
  // the shortest way through the three points, and its first one she is not at yet
  const marks = [WEST, EAST, ROUND];
  let best: Place[] | null = null, short = Infinity;
  const walk = (at: Place, way: Place[], sum: number) => {
    if (sum >= short) return;
    if (straight(at, to) && sum + len(at, to) < short) { short = sum + len(at, to); best = way; }
    for (const m of marks) if (!way.includes(m) && straight(at, m)) walk(m, [...way, m], sum + len(at, m));
  };
  walk(from, [], 0);
  const way = best as Place[] | null;
  if (!way?.length) return null;
  return way.find((p, i) => len(from, p) > AT_END || i === way.length - 1) ?? null;
}
