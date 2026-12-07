/**
 * Up and down in the water (the customer's «1 - да» of 2026-12-07 ≈21:51): in a world she swims in (WorldDef.move) the
 * button of the jump - Space on a computer - held takes her up, up to SWIM_TOP m over the floor; let go, she sinks back
 * to her height of swimming, slowly near the bottom. No strength to spend, no timer, nothing lost. Pure: the heroine's
 * frame (./player.ts) calls it with what is held and puts her at the height it gives.
 */

/** m over the floor at most (the masts, the jellyfish, the tops of the kelp are up there). */
export const SWIM_TOP = 6;
/** m/s up while held. */
export const RISE_SPEED = 1.8;
/** m/s down at the least and per metre of height: she sinks quicker high up, softly into her height. */
export const SINK_LEAST = 0.35, SINK_PER_M = 0.25;

/**
 * m/s down at most while the button down is held (the customer's «да» of 2026-12-08 ≈01:45 to two buttons); per metre
 * of height over her height of swimming: the last metre is soft, she settles into it, not onto it.
 */
export const DIVE_SPEED = 3, DIVE_PER_M = 3;

/**
 * How high above her height of swimming (`base` m over the floor) she is after `dt` s: `rise` now, `up` - the button
 * held (and she is free to move), `down` - the button down held (it wins over `up`).
 */
export function swimRise(rise: number, up: boolean, base: number, dt: number, down = false): number {
  const top = Math.max(0, SWIM_TOP - base);
  if (down) return Math.max(0, rise - dt * Math.min(DIVE_SPEED, SINK_LEAST + DIVE_PER_M * rise));
  if (up) return Math.min(top, rise + RISE_SPEED * dt);
  return Math.max(0, rise - dt * (SINK_LEAST + SINK_PER_M * rise));
}

/**
 * Her height in the water: `base` over what carries her (`ground`: the floor or a top she is on), or her rise over the
 * floor itself (`relief`) when that is higher - so up high she swims over a rock, not onto it.
 */
export const swimY = (ground: number, relief: number, base: number, rise: number): number => Math.max(ground + base, relief + base + rise);
