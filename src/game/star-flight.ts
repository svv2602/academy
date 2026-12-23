import * as THREE from 'three';
import type { WorldState } from '../core/save';
import { markOf } from './marks';

/**
 * A flight through rings of stars (the star flower of the Fairy Kingdom, src/worlds/fairy/star-flower.ts; the leaf of the
 * Enchanted Forest): a short flight along a fixed arc, she steers across it (± STEER m) to catch the rings; a ring is one
 * star, a missed ring is nothing - no sound, no word. Every flight is free (the audit of 2026-12-22: it is what she likes
 * most, and the game took stars for just that). The first flight of a day in a world pays a star a ring; a flight again the
 * same day rings and counts for her record as ever, and pays one star on landing if she caught any - the rule of a game
 * of the board played again (2026-12-16): nine stars in seventeen seconds would outpay every task.
 * The flight of the party after the world's final (./final-party.ts) is paid as a first one whatever the day.
 * Each world keeps its own mark of the day. Pure: the drawing and the flight are ./star-flight-play.ts.
 */

/** s: the lift from where she stands to the start of the arc, the flight itself, and the landing from its end. */
export const LIFT_S = 1.2, FLIGHT_S = 14, LAND_S = 1.2;
/** m: how far across the arc she may go to each side; how fast the cross offset follows the stick (1/s). */
export const STEER = 2.5, FOLLOW = 14;
/** The radius of a ring (m): it is caught when the cross offset is this near its own; its look is the same size. */
export const RING_R = 1.15;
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
 * The world's mark: `flown` - a flight of that day is landed; `air:free` and `air:again` - she is in the air on the first
 * flight of the day or on a later one, written at take-off and turned to `flown` on landing, so a flight cut by a reload or
 * a closed tab leaves it (an unfinished first flight is the first again). `air:paid` is a save of the time a flight again
 * cost stars. Cut off then, it was paid for and pays a star a ring, as it was bought.
 */
export type Mood = 'first' | 'again' | 'prepaid';

/** What the next flight is: the first of the day (or one that was cut), a flight again, or one paid for and cut off. */
export function moodOf(ws: Partial<WorldState>, today: string, mark: string): Mood {
  const m = markOf(ws, mark);
  if (!m) return 'first';
  if (m.v === 'air:paid') return 'prepaid';
  return (m.v === 'flown' || m.v === 'air:again') && m.day === today ? 'again' : 'first';
}

const IN_AIR: Record<Mood, string> = { first: 'air:free', again: 'air:again', prepaid: 'air:paid' };

/** Writes that she is in the air and returns what this flight is; `party` - paid as the first of the day (./final-party.ts). */
export function takeOff(ws: WorldState, today: string, mark: string, party = false): Mood {
  const now = moodOf(ws, today, mark), mood = party && now === 'again' ? 'first' : now;
  ws.marks = { ...(ws.marks ?? {}), [mark]: { v: IN_AIR[mood], day: today } };
  return mood;
}

/** She has landed: the day's first flight is used. */
export function landed(ws: WorldState, today: string, mark: string): void {
  ws.marks = { ...(ws.marks ?? {}), [mark]: { v: 'flown', day: today } };
}
