import type { SpokenKey } from './strings';

/**
 * The word of the picture left undone in the world played (src/game/explore-lead.ts keeps it): a tap on the cat says it
 * (./welcome.ts). Its own module: the tap is read without the lead's world code.
 */
export const pictureNow: { key: SpokenKey | null } = { key: null };
