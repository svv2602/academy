/**
 * The places of reading in the valley of the fairies (LEARN-40, PLAY-42; ../../game/worldtasks/signpost.ts): what a
 * signpost's board or a scroll of the day can name here - the pond (its western shore, by the path to the unicorn), the
 * little house of the fairies, the red flowers by the way to the Great Tree. Each lies 15-25 m from SIGN_POST, the post
 * by Pip's feeder the walkthrough sets (./read-places.test.ts holds them to the rule and to the valley's ground).
 */
import type { ReadPlace } from '../../game/worldtasks/signpost';
import { HOUSE_REACH, RED_BEDS } from './en-places';
import { HOUSE } from './layout';

/** Where a post stands by Pip's feeder (two metres off, toward the spawn meadow, out of his way). */
export const SIGN_POST = { x: 7.5, z: 3 } as const;

export const READ_PLACES: readonly ReadPlace[] = [
  { id: 'pond', x: 3.2, z: -21.1, kind: 'pond', near: { uk: 'біля ставка', ru: 'у пруда' }, to: { uk: 'до ставка', ru: 'к пруду' } },
  { id: 'house', x: HOUSE.x, z: HOUSE.z, kind: 'house', r: HOUSE_REACH, near: { uk: 'біля будиночка', ru: 'у домика' }, to: { uk: 'до будиночка', ru: 'к домику' } },
  { id: 'flowers', x: RED_BEDS[1].x, z: RED_BEDS[1].z, kind: 'flowers', near: { uk: 'біля квітів', ru: 'у цветов' }, to: { uk: 'до квітів', ru: 'к цветам' } },
];
