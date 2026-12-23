import { makeArc, type Ring } from '../../game/star-flight';
import { ISLANDS } from './layout';

/**
 * The paper plane of the Sky Islands: a big folded plane on a stone stand by the edge of the stargazer's island; its button
 * lifts her on it through rings of stars - the flight of the first world's star flower and the forest's leaf, with a way
 * of its own. Out over the sea of clouds, up round the observatory, over the bridge to the castle, and back low to the
 * island. The rules and the flight are shared (src/game/star-flight.ts); here the stand's place, the arc, the rings, the mark.
 *
 * The ground of this world breaks off at every edge (./terrain.ts: 22 m down to the clouds), so the arc's heights are the
 * world's own metres, not a clearance over the ground: over it she would drop with every edge she crosses.
 */

const O = ISLANDS.observatory;
/** Where the stand is, its radius and the height of its top: in sight from the bridge and from the shrine of the finale. */
export const STAND = { x: O.x + 8, z: O.z + 6, r: 0.6, h: 1 } as const;
/** m: how near the stand the button shows. */
export const PLANE_BUTTON_R = 2.8;
/** Where she comes down: on the island's grass, well inside its rail. */
export const PLANE_LAND = { x: O.x + 8.2, z: O.z + 3.6 } as const;
/** Where she stands after the finale's last scene (../../game/final-party.ts `standFor`): the stand ahead, the open sky behind it. */
export const AFTER_FINALE = { x: O.x + 1.8, z: O.z + 7.5 } as const;
/** The mark of the day's flight in the world's marks: not a thing changed in the world, no row of src/game/changes.ts (as the flower's). */
export const MARK = 'plane';
/**
 * m: a cross pressed farther than this from where she lands takes her there under a white fade. Nearer than the island's
 * edge is, so a glide down never goes over the clouds or through the rail.
 */
export const PLANE_FADE_BEYOND = 3;
/** m: the camera's distance in the air. */
export const PLANE_CAM = 8;

/** x, z from the island's middle and the height (m, the world's own); its points some 12 m apart. */
const WAY: readonly (readonly [number, number, number])[] = [
  [STAND.x - O.x, STAND.z - O.z, 4.6], [12.5, 4.5, 8.4], [18, -2, 11], [18.5, -11, 13.5], [11, -20.5, 16.5], [-1, -23.5, 19], [-13, -18.5, 21],
  [-18.5, -7, 21.5], [-16, 6, 20.5], [-7, 17, 19], [6, 24, 16.5], [20, 26, 12.5], [29, 18, 9.8], [27.5, 7.5, 9], [18.5, 3.4, 8.4], [PLANE_LAND.x - O.x, PLANE_LAND.z - O.z, 2.4],
];
export const PLANE_ARC: readonly (readonly [number, number, number])[] = WAY.map(([x, z, y]) => [O.x + x, O.z + z, y]);

/** The rings from side to side: without steering she catches three of nine. */
export const PLANE_RING_AT: readonly number[] = [0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84];
export const PLANE_RING_OFF: readonly number[] = [0, 2, -2, 2, 0, -2, 2, -2, 0];

export const planePath = makeArc(PLANE_ARC, () => 0);
export const planeRings = (): Ring[] => planePath.rings(PLANE_RING_AT, PLANE_RING_OFF);
