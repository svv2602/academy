import { BRIDGES, BRIDGE_W, GANGWAY, ISLANDS, ISLET_GANGWAY, type Place, type ZoneId } from './layout';
import { islandAt, lineDist } from './terrain';

/**
 * The way from one island to another for the cat's sparkles (BuiltWorld.way): a straight line between two islands goes
 * off into the air. Every cloud bridge starts at the castle's island: from another island - to the mouth of its bridge,
 * over it, then to the mouth of the bridge wanted and over that. The far islet has no bridge: once the airship flies
 * (`ship`), the way there and back is by its gangways - on the pier and on the islet, the ship on the side she is on.
 */

/** m: how near the mouth of a bridge the sparkles turn to its other end; how far inside the island's edge a mouth lies. */
export const AT_MOUTH = 3;
const IN = 2;
const HUB: ZoneId = 'castle';

/** Where the bridge between the islands `on` and `to` leaves `on`. */
export function mouth(on: ZoneId, to: ZoneId): Place {
  const a = ISLANDS[on], b = ISLANDS[to], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, r = a.r - IN;
  return { x: a.x + ((b.x - a.x) / d) * r, z: a.z + ((b.z - a.z) / d) * r };
}

/** The island a bridge she is on leads to from the castle's; null - on no bridge. */
function bridgeTo(x: number, z: number): ZoneId | null {
  for (const [a, b] of BRIDGES) if (lineDist([ISLANDS[a], ISLANDS[b]], x, z) <= BRIDGE_W) return a === HUB ? b : a;
  return null;
}

/** The point to walk to next from `from` toward `to`; null - straight on. */
export function skyWay(from: Place, to: Place, ship = false): Place | null {
  const there = islandAt(to.x, to.z), here = islandAt(from.x, from.z);
  // off the islet to anything elsewhere (the ledge and a bridge too), and onto it: to the gangway of her side first
  if (ship && here === 'far' && there !== 'far') return ISLET_GANGWAY;
  if (ship && there === 'far' && here !== 'far') return skyWay(from, GANGWAY) ?? GANGWAY;
  if (!there || here === there) return null;
  const far = (p: Place) => Math.hypot(p.x - from.x, p.z - from.z) > AT_MOUTH;
  if (!here) {
    const out = bridgeTo(from.x, from.z);
    if (!out) return null;
    const end = out === there ? mouth(there, HUB) : mouth(HUB, out);
    return far(end) ? end : null;
  }
  // the ledge and the islet (before the airship flies) have no bridge: straight on from there
  const linked = (i: ZoneId) => i === HUB || BRIDGES.some(([a, b]) => a === i || b === i);
  if (!linked(here) || !linked(there)) return null;
  const next = here === HUB ? there : HUB, gate = mouth(here, next);
  return far(gate) ? gate : mouth(next, here);
}
