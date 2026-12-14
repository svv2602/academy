import type { CollectDef, CollectItem } from '../../game/collections';
import { HOUSE, LANDS } from './layout';

/**
 * The collections of «Заповідник» (PLAY-25, the customer's word of 2026-12-14): only what nature has left by itself -
 * flat stony pebbles and empty eggshells, six of each, one of each in every part of the reserve (the yard and the five
 * lands), a few steps off a way; three rainbow drops up high and six pieces of a picture. Two of the eggshells lie on supports to jump up onto:
 * on the stump of the forest and on a flat stone of the steppe. Their places are checked by ./collect.test.ts.
 */

/** A support she jumps up onto and stands on (WorldGround.support): round, its top `top` m over the ground. */
export interface Support { x: number; z: number; r: number; top: number; kind: 'stump' | 'stone' }
/** The stump is the feeder of the forest (./look/lands.ts `forest`), the stone lies by the way through the steppe. */
export const SUPPORTS: readonly Support[] = [
  { x: LANDS.forest.x + 4, z: LANDS.forest.z + 2, r: 0.7, top: 0.6, kind: 'stump' },
  { x: -3.2, z: -26.5, r: 0.95, top: 0.6, kind: 'stone' },
];
/** m: she steps up onto a support from this much below its top (a jump), not from lower (walking into its side). */
export const STEP_UP = 0.35;

/** The top of the support at (x, z) when her feet at `feet` are up to STEP_UP below it (WorldGround.support), else null. */
export function support(x: number, z: number, feet: number): number | null {
  for (const s of SUPPORTS) if (Math.hypot(x - s.x, z - s.z) < s.r && feet >= s.top - STEP_UP) return s.top;
  return null;
}

/** On the ground: she walks into it. */
const lies = (kind: 'pebble' | 'eggshell', x: number, z: number): CollectItem => ({ kind, way: 'run', x, z, y: 0.2 });
/** On a support: she jumps up onto it. */
const onTop = (s: Support): CollectItem => ({ kind: 'eggshell', way: 'hop', x: s.x, z: s.z, y: s.top + 0.28 });

/** The finds; their order is their number in the save (ws.found): only ever added to at the end. */
export const COLLECT: CollectDef = {
  items: [
    // pebbles: the yard, the forest, the steppe, the shore, the desert, the polar land
    lies('pebble', 3.2, -8.1), lies('pebble', -32.5, -12), lies('pebble', 3.2, -31.2), lies('pebble', 19.8, -5.7),
    lies('pebble', 25.4, 21.8), lies('pebble', -14.4, 19.6),
    // eggshells, in the same order
    lies('eggshell', -8, 3.7), onTop(SUPPORTS[0]), onTop(SUPPORTS[1]), lies('eggshell', 25.2, -15.2),
    lies('eggshell', 14.6, 19.8), lies('eggshell', -19.9, 25.3),
    // three rainbow drops up high: by the crown of the oak, before the house's eaves and, the highest, by the berg
    { kind: 'rainbow', way: 'fly', x: LANDS.forest.x + 0.6, z: LANDS.forest.z - 1.4, y: 5.6 },
    { kind: 'rainbow', way: 'fly', x: HOUSE.x + 2.6, z: HOUSE.z + 2.4, y: 5.3 },
    { kind: 'rainbow', way: 'fly', x: LANDS.polar.x - 3.8, z: LANDS.polar.z - 4.5, y: 7.2 },
    // the pieces of the picture (PLAY-29), one in every part, set on the easel in the yard (./layout.ts EASEL); their
    // order is their cell of the frame, row by row
    ...[[10, 5], [-19, -5], [5, -21], [32, -10], [19, 26], [-18, 14]].map(([x, z]): CollectItem => ({ kind: 'piece', way: 'run', x, z, y: 0.35 })),
  ],
  // the five residents at the keeper's house with their feathers, accepted by the customer on 2026-12-14
  picture: { image: 'story/reserve/w6_picture', cols: 3, rows: 2 },
};

/**
 * The places of the find of the day (PLAY-26, src/game/daily-find.ts): one of them a day, one in every part of the
 * reserve, 6 m from every find and 12 m apart (./collect.test.ts).
 */
export const DAILY_PLACES: readonly { x: number; z: number }[] = [
  { x: -3.2, z: -9 }, { x: -20, z: -13.4 }, { x: -3.2, z: -33.6 }, { x: 19, z: -12.4 }, { x: 20.4, z: 16.6 }, { x: -22.6, z: 18.9 },
];
