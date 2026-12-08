/**
 * Flight on bought wings (the customer's words of 2026-12-07: ≈21:5x «купив крылья у нее мог бы появиться полет», 21:58
 * «3 - 6», ≈22:00 «крылья в своем мире подымаются на 6 метров, а в чужих на 4» - «да»): pure, no game here.
 *
 * With bought wings on, the jump becomes a flight: held in the air, the wings beat and she rises, up to a ceiling over the
 * relief under her (never over a roof she stands on - else roof to roof she would climb without end); let go, she glides
 * down slowly and lands as after a jump. No strength, no timer, no penalty: the ceiling is the one limit. Wings of the world
 * she is in lift her to 6 m, wings of another world to 4 m; the hub and «Моя галявина» have no wings of their own: any lift
 * to 6 m. The free petals (and no wings) only jump, as before.
 */

/** m: the ceiling over the relief, with wings of this world and of another. */
export const OWN_CEILING = 6, OTHER_CEILING = 4;
/** m/s: the rise while held; the glide down once let go (a jump's fall is much faster); how fast she gets to either. */
export const RISE = 2.6, GLIDE = 1.2, EASE = 6;
/** m: within this of the ceiling the rise slows to a hover (no bump against it). */
export const SOFT = 0.6;
/** m/s: the landing before a scene, a talk, a task - quick, still not a fall. */
export const SETTLE = 5;
/** m/s: down while the button down is held (the customer's «да» of 2026-12-08 ≈01:45 to two buttons): quick, soft. */
export const DIVE = 3;

/** The wings that only jump: the free petals (and none). */
export const JUMP_ONLY: readonly (string | null)[] = [null, 'wings_petals'];
/**
 * The world whose wings these are: the butterfly's - the first world's (sold in the shop); the others - given by a
 * resident of their world (src/game/world-wings.ts).
 */
export const WINGS_WORLD: Readonly<Record<string, string>> = {
  wings_butterfly: 'fairy', wings_leaf: 'forest', wings_fin: 'sea', wings_caramel: 'sweet', wings_cloud: 'sky',
};
/** The places with no wings of their own: any wings lift to OWN_CEILING there. */
export const OPEN_SKY: readonly string[] = ['hub', 'glade'];

/** Whether these wings fly at all. */
export const flies = (wings: string | null | undefined): boolean => !!wings && !JUMP_ONLY.includes(wings);

/** m over the relief she may fly to with `wings` in `world`; 0 - they do not fly. */
export function ceilingOf(wings: string | null | undefined, world: string): number {
  if (!flies(wings)) return 0;
  if (OPEN_SKY.includes(world)) return OWN_CEILING;
  return WINGS_WORLD[wings!] === world ? OWN_CEILING : OTHER_CEILING;
}

export interface Air { y: number; vy: number }
/**
 * One step of flight in the air: `held` - the jump button held; `relief` - the ground's height under her (not a roof);
 * `ceiling` - m over it; `settle` - something wants her on the ground (a scene, a talk, a task): she comes down quickly;
 * `down` - the button down held: down at DIVE (it wins over `held`).
 * The landing itself stays the player's (as after a jump): this only moves her up and down in the air.
 */
export function flightStep(a: Air, held: boolean, relief: number, ceiling: number, dt: number, settle = false, down = false): Air {
  const top = relief + ceiling;
  let want: number;
  if (settle) want = -SETTLE;
  else if (down) want = -DIVE;
  else if (held) {
    const left = top - a.y;
    want = left <= 0 ? 0 : left < SOFT ? RISE * (left / SOFT) : RISE;
  } else want = -GLIDE;
  // the speed eases to what is wanted (a jump's upward speed fades into the rise, a fall into the glide)
  const k = 1 - Math.exp(-EASE * dt);
  const vy = a.vy + (want - a.vy) * k;
  let y = a.y + vy * dt;
  if (y > top) y = Math.max(a.y, top);
  return { y, vy: y === top && vy > 0 ? 0 : vy };
}
