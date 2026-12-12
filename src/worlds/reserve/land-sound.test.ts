/** The sound of nature by land (./land-sound.ts): the land she is in, the last one on the ways, no flip at an edge. */
import { describe, expect, it } from 'vitest';
import { NATURE } from '../../core/nature-sets';
import { createLandSound, SOUND_MARGIN, soundOf } from './land-sound';
import { LANDS, LAND_IDS } from './layout';

describe('the sound of nature of the reserve by land', () => {
  it('in each land its own; on the way between two the last one\'s', () => {
    const s = createLandSound();
    expect(s.at(0, 0)).toBe('reserve:yard');
    for (const id of LAND_IDS) expect(s.at(LANDS[id].x, LANDS[id].z)).toBe(`reserve:${id}`);
    const f = LANDS.forest, st = LANDS.steppe;
    s.at(f.x, f.z);
    expect(s.at((f.x + st.x) / 2, (f.z + st.z) / 2 + 6)).toBe('reserve:forest');   // between the forest and the steppe
  });
  it('every land has its set of sounds (src/core/nature-sets.ts)', () => {
    for (const id of LAND_IDS) expect(NATURE[soundOf(id)], id).toBeTruthy();
  });
  it('walking out of a land past its edge and back within the margin does not change it', () => {
    const s = createLandSound(), sh = LANDS.shore;
    s.at(sh.x, sh.z);
    const d = Math.hypot(sh.x, sh.z), ux = sh.x / d, uz = sh.z / d;   // outward, away from the yard
    for (const m of [0, 1, 2, SOUND_MARGIN - 0.5, 1, 0]) expect(s.at(sh.x + ux * (sh.r + m), sh.z + uz * (sh.r + m))).toBe('reserve:shore');
  });
});
