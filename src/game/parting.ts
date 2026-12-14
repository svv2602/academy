/**
 * After a goodbye (the customer's word of 2026-12-15: «может дать героине отойти ?»): she waves and walks a few steps
 * away from the resident, and its talk button does not come back until she has left its reach and returned - also when
 * something stood in her way. Only an explicit goodbye does this («Бувай», «Іншим разом», «Не зараз»); a task closed by
 * its cross or a chain not finished changes nothing. A tap on its figure still talks. Nothing is saved.
 */

/** m she walks from where she said goodbye. */
export const STEP_AWAY = 2.2;

interface Point { readonly x: number; readonly z: number }

export function createParting() {
  // the residents said goodbye to and not left yet, by the point of their talk spot (the resident's own `pos`)
  const parted = new Set<Point>();
  let from: Point | null = null;
  return {
    /** A goodbye said to the resident at `pos`: the walk is due. */
    part(pos: Point) { parted.add(pos); from = pos; },
    /** Whether the walk is still to come. */
    get due() { return from !== null; },
    /** No walk any more (she moves herself, or talks again); the button stays away until she has left. */
    drop() { from = null; },
    /** Where she walks, from (x, z) - straight away from the resident; once, null with no walk due. */
    walk(x: number, z: number): { x: number; z: number } | null {
      if (!from) return null;
      const dx = x - from.x, dz = z - from.z, d = Math.hypot(dx, dz);
      from = null;
      return d < 0.01 ? null : { x: x + (dx / d) * STEP_AWAY, z: z + (dz / d) * STEP_AWAY };
    },
    /** Whether the talk spot of reach `r` at `pos` still waits for her to leave; forgotten once she is out of it. */
    waits(pos: Point, r: number, x: number, z: number): boolean {
      if (!parted.has(pos)) return false;
      if (Math.hypot(pos.x - x, pos.z - z) <= r) return true;
      parted.delete(pos);
      return false;
    },
    /** Whether any resident waits (else the frame need not look). */
    get any() { return parted.size > 0; },
    clear() { parted.clear(); from = null; },
  };
}

/** The goodbyes of the game played (src/game/dialogue.ts says them, src/game/player.ts walks and hides the button). */
export const parting = createParting();
