/**
 * The forest's carrot and its rabbit (the customer's word of 2026-12-16): a patch of
 * cleared earth west of the central glade. A tap plants a carrot, it grows as she watches, and the rabbit of the glade's
 * guests comes, eats it, hops round her and leaves. No task, no timer of hers, nothing counted or saved; again as often
 * as she likes. The place and the seconds are here (pure); the drawing and the frame are ./carrot-play.ts.
 */
import { DEFAULT_SCALE, SCALE, ZONES, type Place } from './layout';

const off = (z: Place, dx: number, dz: number): Place => ({ x: z.x + dx * (SCALE / DEFAULT_SCALE), z: z.z + dz * (SCALE / DEFAULT_SCALE) });

/** The patch: 10 m from the central glade's middle, 6 m off the way to the village (./carrot.test.ts holds it). */
export const CARROT_AT: Place = off(ZONES.center, -9, 4.4);
/** m round the patch the undergrowth, the grass and the things of the seasons keep off. */
export const CARROT_CLEAR = 2.6;
/** m: the reach of the button by the patch; m the rabbit comes from, and the way it comes (radians, +z is 0). */
export const CARROT_R = 1.9, FROM_D = 8, FROM_A = Math.PI * -0.55;
export const CARROT_FROM: Place = { x: CARROT_AT.x + Math.sin(FROM_A) * FROM_D, z: CARROT_AT.z + Math.cos(FROM_A) * FROM_D };
/** How much larger than a bed's carrot and the glade's rabbit these are: one patch alone, seen from the game's camera. */
export const CARROT_SIZE = 1.5, RABBIT_SIZE = 1.5;
/**
 * The side of the patch the camera sees past her (a unit vector across the line from the camera to the patch, towards
 * the side of the screen she is not on; her in the middle - the left): the rabbit eats and is glad there.
 */
export function openSide(camera: Place, patch: Place, friend: Place): Place {
  const fx = patch.x - camera.x, fz = patch.z - camera.z, d = Math.hypot(fx, fz) || 1;
  const rx = -fz / d, rz = fx / d;                                  // the screen's right on the ground
  const s = (friend.x - patch.x) * rx + (friend.z - patch.z) * rz < -0.05 ? 1 : -1;
  return { x: rx * s, z: rz * s };
}
/** s a step of the carrot's growth (sprout, bush, ripe); s after ripe the rabbit sets off. */
export const GROW_S = 2.5, COME_AFTER = 1;
/** m: the patch is drawn only this near her; further than RESET_D with a carrot growing, it is empty again. */
export const SEEN_D = 25, RESET_D = 20;
