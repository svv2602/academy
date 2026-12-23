import { makeArc, type Ring } from '../../game/star-flight';
import { ALTAR } from './layout';
import { height } from './terrain';

/**
 * The leaf of the Enchanted Forest: a big autumn leaf on a stump by the way to the stream; its button lifts her on it
 * through rings of stars - the flight of the first world's star flower, with a way of its own. Out high over the tree
 * tops to the south-west, round through the south, and back low over the stream between the crowns. The rules and the
 * flight are shared (src/game/star-flight.ts); here the stump's place, the arc, the rings and the mark.
 * The way is measured (2026-12-16): turned through the north or the west the far end drew past 650k triangles.
 */

/** Where the stump stands, its radius and the height of its top. */
export const STUMP = { x: 30, z: 15, r: 0.75, h: 0.9 } as const;
/** m: how near the stump the button shows. */
export const LEAF_BUTTON_R = 3.2;
/**
 * Where she stands after the finale's last scene (../../game/final-party.ts `standFor`): on the path from the altar, so far that the
 * altar and the Emerald over it are behind the camera, not between it and her; the sparkles go along the path.
 */
export const AFTER_FINALE = { x: ALTAR.x - 1, z: ALTAR.z + 9.5 } as const;
/** The mark of the day's flight in the world's marks: not a thing changed in the world, no row of src/game/changes.ts (as the flower's). */
export const MARK = 'leaf';
/** m: a cross pressed farther from the stump than this takes her to it under a white fade, not through the crowns. */
export const LEAF_FADE_BEYOND = 8;

/** m: the camera's distance in the air - nearer than the flower's 8 m: the forest's frame is close to its budget. */
export const LEAF_CAM = 6.5;

/** x, z and the clearance over the ground (m); its points some 8 m apart, as the clearance goes by the point, not the length. */
export const LEAF_ARC: readonly (readonly [number, number, number])[] = [
  [STUMP.x, STUMP.z, 1.3], [30.6, 16.1, 9.6], [28.2, 24.7, 9.8], [23.6, 27.1, 10.1], [12.1, 26.2, 11.3], [-22.7, 38.2, 12.1], [-25.1, 48.4, 11.3],
  [-19.5, 55.8, 13.1], [-9.1, 56.7, 7.3], [6.1, 42.4, 7.6], [11.2, 36.8, 2.8], [13.5, 34.3, 3.5], [20, 27.8, 2.9], [25.7, 25.8, 3.5], [27.9, 23.8, 3.9], [32.7, 15.6, 0.4]
];

/** The rings: three over the tops, six over the water, from side to side - without steering she catches two of nine. */
export const LEAF_RING_OFF: readonly number[] = [0, -2, 2, -2, 2, 0, -2, 2, -2];
export const LEAF_RING_AT: readonly number[] = [0.18, 0.29, 0.4, 0.59, 0.645, 0.7, 0.755, 0.81, 0.865];

export const leafPath = makeArc(LEAF_ARC, height);
export const leafRings = (): Ring[] => leafPath.rings(LEAF_RING_AT, LEAF_RING_OFF);
