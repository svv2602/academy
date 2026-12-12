import { landOf, type LandId } from './layout';

/**
 * The sound of nature of «Заповідник» by its land (docs/worlds/world-6.md «Карта»: the gates between the lands change
 * only the sky and the sound of nature): the place the sounds of nature are played for (src/core/nature.ts) is
 * `reserve:<land>` of the land she is in. On the ways between the lands - and over a margin past a land's edge - it stays
 * the last land's, so that walking along an edge never flips it back and forth; a change fades the old sounds out and
 * the new in (src/core/nature.ts NATURE_FADE). The sets: src/core/nature-sets.ts `reserve:*`.
 */
export const SOUND_PREFIX = 'reserve:';
/** m past a land's edge its sound still holds (landOf's margin), more than the sky's half band. */
export const SOUND_MARGIN = 4;
export const soundOf = (land: LandId) => `${SOUND_PREFIX}${land}`;

/** The place of the sounds as she walks: `at(x, z)` each frame. Starts in the yard (she comes in there). */
export function createLandSound(start: LandId = 'yard') {
  let last: LandId = start;
  return {
    at(x: number, z: number): string {
      const l = landOf(x, z, SOUND_MARGIN);
      if (l) last = l;
      return soundOf(last);
    },
  };
}
