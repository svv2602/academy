/**
 * The places of reading in the forest (LEARN-40, PLAY-42; ../../game/worldtasks/signpost.ts): what a signpost's board or
 * a scroll of the day can name here - the central glade of the arch, the big mushroom by the way to the stream, the
 * stream's bank below it. Each lies 15-25 m from SIGN_POST, a post on the slope between the glade and the stream the
 * walkthrough sets (./read-places.test.ts holds them to the rule and to the forest's ground).
 */
import type { ReadPlace } from '../../game/worldtasks/signpost';
import { BIG_MUSHROOMS } from './en-places';
import { ZONES } from './layout';

/** Where a post stands: on the slope between the glade and the stream, the three places as far from it. */
export const SIGN_POST = { x: 26, z: 9 } as const;

export const READ_PLACES: readonly ReadPlace[] = [
  { id: 'glade', x: ZONES.center.x, z: ZONES.center.z, kind: 'glade', near: { uk: 'біля галявини' }, to: { uk: 'до галявини' } },
  { id: 'mushroom', x: BIG_MUSHROOMS[0].x, z: BIG_MUSHROOMS[0].z, kind: 'mushroom', near: { uk: 'біля гриба' }, to: { uk: 'до гриба' } },
  { id: 'stream', x: 43, z: 16, kind: 'stream', near: { uk: 'біля струмка' }, to: { uk: 'до струмка' } },
];
