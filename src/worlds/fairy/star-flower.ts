import type { Save, WorldState } from '../../core/save';
import * as flight from '../../game/star-flight';
import { height } from './terrain';

/**
 * The star flower of the Fairy Kingdom (the plan «dynamic and playable» of 2026-12-15, task D1): a big flower by the
 * spawn meadow; its button lifts her into a short flight along a fixed arc over the meadow, and she steers across the
 * arc (± STEER m) to catch the rings of stars; a ring is one star, a missed ring is nothing - no sound, no word. At the
 * end she lands softly where she took off. The first flight of a day is free, the next ones cost PRICE stars.
 * The rules and the flight are shared (src/game/star-flight.ts); here the flower's place, arc, rings and mark.
 * Pure: the drawing is ./star-flower-play.ts.
 */

export { FLIGHT_S, FOLLOW, LAND_S, LIFT_S, PRICE, RING_R, STEER, caught, follow, type ArcPoint, type Mood } from '../../game/star-flight';

/** Where the flower stands (its stem; the head is HEAD_H over it) and the radius of its stem (she is held off it). */
export const FLOWER = { x: 7.8, z: 1.2, stem: 0.55 } as const;
export const HEAD_H = 3.3;
/** m: how near the flower the button shows. */
export const BUTTON_R = 3.4;

/**
 * The arc: x, z and the clearance over the ground (m) of its points. From the flower's head out over the meadow and the
 * pond's side, round, and back to the flower; the ground is the terrain's (`height`), the clearance is kept over it.
 */
export const ARC: readonly (readonly [number, number, number])[] = [
  [FLOWER.x, FLOWER.z, HEAD_H], [7.8, -4.5, 5.5], [7, -10.5, 7], [13, -7, 7.5], [24, -8.5, 7.5], [32, -2, 7], [31, 8, 6.5], [24, 16, 5], [14, 15, 4.2], [6, 13.5, 4], [0.5, 9, 3.5], [1.2, 4, 1.8], [FLOWER.x - 1.9, FLOWER.z - 1.3, 0.4],
];
/** The cross offsets of the rings (m, right of the heading positive), at the shares of the arc in RING_AT. */
export const RING_OFF: readonly number[] = [0, -2, 2, 0.2, -2, 0, 2, -0.1, -2];
export const RING_AT: readonly number[] = RING_OFF.map((_, i) => 0.12 + i * 0.095);

/** The flower's arc over the meadow. */
export const path = flight.makeArc(ARC, height);
/** The centre line at the share `u` (0..1) of the flight, and where she is with the cross offset `o` (m). */
export const arcAt = path.arcAt, placeOf = path.placeOf;
/** The rings as they hang: where each is. */
export const rings = (): flight.Ring[] => path.rings(RING_AT, RING_OFF);

// ---- the day ----

/** The mark of the flower in the world's marks. */
export const MARK = 'flower';

/** What the next take-off costs: free (the first of the day, or one that was cut), prepaid (a paid one that was cut), paid. */
export const moodOf = (ws: Partial<WorldState>, today: string): flight.Mood => flight.moodOf(ws, today, MARK);

/** Her stars allow it: the flight is free or prepaid, or she has PRICE of them. */
export const canFly = (s: Pick<Save, 'stars'>, ws: Partial<WorldState>, today: string): boolean => moodOf(ws, today) !== 'paid' || s.stars >= flight.PRICE;

/** Takes the flight's price and writes that she is in the air (src/game/star-flight.ts). */
export const payFlight = (s: Save, ws: WorldState, today: string): boolean => flight.payFlight(s, ws, today, MARK);

/** She has landed: the day's free flight is used. */
export const landed = (ws: WorldState, today: string): void => flight.landed(ws, today, MARK);
