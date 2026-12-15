import * as THREE from 'three';
import type { Save, WorldState } from '../../core/save';
import { markOf } from '../../game/marks';
import { height } from './terrain';

/**
 * The star flower of the Fairy Kingdom (the plan «dynamic and playable» of 2026-12-15, task D1): a big flower by the
 * spawn meadow; its button lifts her into a short flight along a fixed arc over the meadow, and she steers across the
 * arc (± STEER m) to catch the rings of stars; a ring is one star, a missed ring is nothing - no sound, no word. At the
 * end she lands softly where she took off. The first flight of a day is free, the next ones cost PRICE stars.
 * Pure: the drawing and the flight are ./star-flower-play.ts.
 */

/** Where the flower stands (its stem; the head is HEAD_H over it) and the radius of its stem (she is held off it). */
export const FLOWER = { x: 7.8, z: 1.2, stem: 0.55 } as const;
export const HEAD_H = 3.3;
/** m: how near the flower the button shows. */
export const BUTTON_R = 3.4;

/** s: the lift from where she stands to the start of the arc, the flight itself, and the landing from its end. */
export const LIFT_S = 1.2, FLIGHT_S = 14, LAND_S = 1.2;
/** m: how far across the arc she may go to each side; how fast the cross offset follows the stick (1/s). */
export const STEER = 2.5, FOLLOW = 14;
/** The radius of a ring (m): it is caught when the cross offset is this near its own; its look is the same size. */
export const RING_R = 1.15;
/** The price of a flight after the free one of the day, in stars. */
export const PRICE = 5;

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

const curve = new THREE.CatmullRomCurve3(ARC.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const smooth = (u: number) => u * u * (3 - 2 * u);

/** A point of the arc: where (x, y, z), which way it heads (rad, as her heading) and its right-hand side as a unit vector. */
export interface ArcPoint { x: number; y: number; z: number; heading: number; rx: number; rz: number }
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

/** The centre line at the share `u` (0..1) of the flight: eased at both ends, slowest where she takes off and lands. */
export function arcAt(u: number): ArcPoint {
  const s = smooth(Math.min(1, Math.max(0, u)));
  curve.getPointAt(s, a);
  curve.getPointAt(Math.min(1, s + 0.004), b); curve.getPointAt(Math.max(0, s - 0.004), c);
  const dx = b.x - c.x, dz = b.z - c.z, l = Math.hypot(dx, dz) || 1;
  const k = s * (ARC.length - 1);   // the clearance is by the index of the point, not by the length: close enough, it is a height
  const lo = Math.min(ARC.length - 2, Math.floor(k)), t = k - lo;
  const h = ARC[lo][2] * (1 - smooth(t)) + ARC[lo + 1][2] * smooth(t);
  return { x: a.x, z: a.z, y: height(a.x, a.z) + h, heading: Math.atan2(dx / l, dz / l), rx: -dz / l, rz: dx / l };
}

/** Where she is at the share `u` with the cross offset `o` (m): the centre line moved to her right. */
export function placeOf(u: number, o: number): { x: number; y: number; z: number; heading: number } {
  const p = arcAt(u);
  const x = p.x + p.rx * o, z = p.z + p.rz * o;
  return { x, z, y: Math.max(p.y, height(x, z) + 1.2), heading: p.heading };
}

/** The rings as they hang: where each is. */
export const rings = (): { x: number; y: number; z: number; heading: number; u: number }[] => RING_AT.map((u, i) => ({ ...placeOf(u, RING_OFF[i]), u }));

/** The cross offset one frame later: it follows the stick (-1..1) quickly - a response well under 0.2 s - and never past ±STEER. */
export function follow(o: number, stick: number, dt: number): number {
  const goal = Math.max(-1, Math.min(1, stick)) * STEER;
  return o + (goal - o) * (1 - Math.exp(-FOLLOW * dt));
}

/** A ring is caught when she is within its radius across the arc as she passes it. */
export const caught = (o: number, ring: number): boolean => Math.abs(o - ring) < RING_R;

// ---- the day ----

/** The mark of the flower in the world's marks. */
export const MARK = 'flower';
/**
 * `flown`: the free flight of that day is used. `air:free` and `air:paid`: she is in the air - written at take-off,
 * turned to `flown` on landing; a flight cut by a reload or a closed tab leaves it. An unfinished free flight is free
 * again, an unfinished paid one has been paid and is not paid twice, so no star is lost without a flight.
 */
export type Mood = 'free' | 'paid' | 'prepaid';

/** What the next take-off costs: free (the first of the day, or one that was cut), prepaid (a paid one that was cut), paid. */
export function moodOf(ws: Partial<WorldState>, today: string): Mood {
  const m = markOf(ws, MARK);
  if (!m) return 'free';
  if (m.v === 'air:paid') return 'prepaid';
  if (m.v === 'air:free') return 'free';
  return m.v === 'flown' && m.day === today ? 'paid' : 'free';
}

/** Her stars allow it: the flight is free or prepaid, or she has PRICE of them. */
export const canFly = (s: Pick<Save, 'stars'>, ws: Partial<WorldState>, today: string): boolean => moodOf(ws, today) !== 'paid' || s.stars >= PRICE;

/**
 * Takes the flight's price (only a paid one costs) and writes that she is in the air. False - nothing changed (a paid
 * flight and fewer than PRICE stars). The only place the flower takes stars (src/game/no-penalties.test.ts).
 */
export function payFlight(s: Save, ws: WorldState, today: string): boolean {
  const mood = moodOf(ws, today);
  if (mood === 'paid') {
    if (s.stars < PRICE) return false;
    s.stars -= PRICE;
  }
  ws.marks = { ...(ws.marks ?? {}), [MARK]: { v: mood === 'free' ? 'air:free' : 'air:paid', day: today } };
  return true;
}

/** She has landed: the day's free flight is used (a paid one, if it was one, leaves it as it was). */
export function landed(ws: WorldState, today: string): void {
  ws.marks = { ...(ws.marks ?? {}), [MARK]: { v: 'flown', day: today } };
}
