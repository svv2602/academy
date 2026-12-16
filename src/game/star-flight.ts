import * as THREE from 'three';
import type { Save, WorldState } from '../core/save';
import { markOf } from './marks';

/**
 * A flight through rings of stars (the star flower of the Fairy Kingdom, src/worlds/fairy/star-flower.ts; the leaf of the
 * Enchanted Forest): a short flight along a fixed arc, she steers across it (± STEER m) to catch the rings; a ring is one
 * star, a missed ring is nothing - no sound, no word. The first flight of a day is free, the next ones cost PRICE stars.
 * Each world keeps its own mark of the day. Pure: the drawing and the flight are ./star-flight-play.ts.
 */

/** s: the lift from where she stands to the start of the arc, the flight itself, and the landing from its end. */
export const LIFT_S = 1.2, FLIGHT_S = 14, LAND_S = 1.2;
/** m: how far across the arc she may go to each side; how fast the cross offset follows the stick (1/s). */
export const STEER = 2.5, FOLLOW = 14;
/** The radius of a ring (m): it is caught when the cross offset is this near its own; its look is the same size. */
export const RING_R = 1.15;
/** The price of a flight after the free one of the day, in stars. */
export const PRICE = 5;

/** A point of the arc: where (x, y, z), which way it heads (rad, as her heading) and its right-hand side as a unit vector. */
export interface ArcPoint { x: number; y: number; z: number; heading: number; rx: number; rz: number }
export interface Ring { x: number; y: number; z: number; heading: number; u: number }

export interface Arc {
  /** The centre line at the share `u` (0..1) of the flight: eased at both ends, slowest where she takes off and lands. */
  arcAt(u: number): ArcPoint;
  /** Where she is at the share `u` with the cross offset `o` (m): the centre line moved to her right. */
  placeOf(u: number, o: number): { x: number; y: number; z: number; heading: number };
  /** The rings as they hang, at the shares `at` of the arc with the cross offsets `off`. */
  rings(at: readonly number[], off: readonly number[]): Ring[];
}

const smooth = (u: number) => u * u * (3 - 2 * u);

/** The arc through `points` - x, z and the clearance over the ground (m) - over the ground `height`, which is kept under it. */
export function makeArc(points: readonly (readonly [number, number, number])[], height: (x: number, z: number) => number): Arc {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const arcAt = (u: number): ArcPoint => {
    const s = smooth(Math.min(1, Math.max(0, u)));
    curve.getPointAt(s, a);
    curve.getPointAt(Math.min(1, s + 0.004), b); curve.getPointAt(Math.max(0, s - 0.004), c);
    const dx = b.x - c.x, dz = b.z - c.z, l = Math.hypot(dx, dz) || 1;
    const k = s * (points.length - 1);   // the clearance is by the index of the point, not by the length: close enough, it is a height
    const lo = Math.min(points.length - 2, Math.floor(k)), t = k - lo;
    const h = points[lo][2] * (1 - smooth(t)) + points[lo + 1][2] * smooth(t);
    return { x: a.x, z: a.z, y: height(a.x, a.z) + h, heading: Math.atan2(dx / l, dz / l), rx: -dz / l, rz: dx / l };
  };
  const placeOf = (u: number, o: number) => {
    const p = arcAt(u);
    const x = p.x + p.rx * o, z = p.z + p.rz * o;
    return { x, z, y: Math.max(p.y, height(x, z) + 1.2), heading: p.heading };
  };
  return { arcAt, placeOf, rings: (at, off) => at.map((u, i) => ({ ...placeOf(u, off[i]), u })) };
}

/** The cross offset one frame later: it follows the stick (-1..1) quickly - a response well under 0.2 s - and never past ±STEER. */
export function follow(o: number, stick: number, dt: number): number {
  const goal = Math.max(-1, Math.min(1, stick)) * STEER;
  return o + (goal - o) * (1 - Math.exp(-FOLLOW * dt));
}

/** A ring is caught when she is within its radius across the arc as she passes it. */
export const caught = (o: number, ring: number): boolean => Math.abs(o - ring) < RING_R;

// ---- the day ----

/**
 * `flown`: the free flight of that day is used. `air:free` and `air:paid`: she is in the air - written at take-off,
 * turned to `flown` on landing; a flight cut by a reload or a closed tab leaves it. An unfinished free flight is free
 * again, an unfinished paid one has been paid and is not paid twice, so no star is lost without a flight.
 */
export type Mood = 'free' | 'paid' | 'prepaid';

/** What the next take-off costs: free (the first of the day, or one that was cut), prepaid (a paid one that was cut), paid. */
export function moodOf(ws: Partial<WorldState>, today: string, mark: string): Mood {
  const m = markOf(ws, mark);
  if (!m) return 'free';
  if (m.v === 'air:paid') return 'prepaid';
  if (m.v === 'air:free') return 'free';
  return m.v === 'flown' && m.day === today ? 'paid' : 'free';
}

/**
 * Takes the flight's price (only a paid one costs) and writes that she is in the air. False - nothing changed (a paid
 * flight and fewer than PRICE stars). The only place a flight takes stars (src/game/no-penalties.test.ts).
 */
export function payFlight(s: Save, ws: WorldState, today: string, mark: string): boolean {
  const mood = moodOf(ws, today, mark);
  if (mood === 'paid') {
    if (s.stars < PRICE) return false;
    s.stars -= PRICE;
  }
  ws.marks = { ...(ws.marks ?? {}), [mark]: { v: mood === 'free' ? 'air:free' : 'air:paid', day: today } };
  return true;
}

/** She has landed: the day's free flight is used (a paid one, if it was one, leaves it as it was). */
export function landed(ws: WorldState, today: string, mark: string): void {
  ws.marks = { ...(ws.marks ?? {}), [mark]: { v: 'flown', day: today } };
}
