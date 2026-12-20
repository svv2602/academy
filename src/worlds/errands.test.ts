/**
 * The errands of the day of the six worlds (src/game/errand-play.ts; the customer's «да - делаем все» of 2026-12-20 to the
 * table of 24 errands): four in each, each asked by a resident of its world with a line of its own and thanked with a line
 * of who gets it; their things are figures of src/game/errand-things.ts; the kinds: two to carry, one to collect, one to
 * bring; each line has a text with no number in digits.
 */
import { describe, expect, it } from 'vitest';
import { listFaults } from '../game/errand-rule';
import { isThing } from '../game/errand-things';
import { ERRANDS as fairy } from './fairy/errands';
import { ERRANDS as forest } from './forest/errands';
import { ERRANDS as sea } from './sea/errands';
import { ERRANDS as sweet } from './sweet/errands';
import { ERRANDS as sky } from './sky/errands';
import { ERRANDS as reserve } from './reserve/errands';
import { placeTrees } from './forest/scenery';
import { streamDist } from './forest/terrain';

const worlds = import.meta.glob<{ strings: { id: string; table: { uk: Record<string, string> }; spoken?: Record<string, string> } }>('./*/strings.ts', { eager: true });
const casts = import.meta.glob<{ voices: { cast: Record<string, { tells?: true }> } }>('./*/voices.ts', { eager: true });
const LISTS = { fairy, forest, sea, sweet, sky, reserve } as const;

describe('the errands of the day of each world', () => {
  for (const [id, list] of Object.entries(LISTS)) {
    it(`${id}: four, well formed, their lines and figures there`, () => {
      const strings = worlds[`./${id}/strings.ts`].strings, cast = casts[`./${id}/voices.ts`].voices.cast;
      const residents = Object.entries(cast).filter(([k, v]) => k !== 'cat' && !v.tells).map(([k]) => k);
      expect(list).toHaveLength(4);
      expect(listFaults(list, residents)).toEqual([]);
      expect(list.map((e) => e.kind).sort()).toEqual(['bring', 'carry', 'carry', 'collect']);
      for (const e of list) {
        expect(isThing(e.thing), `${e.id}: no figure ${e.thing}`).toBe(true);
        for (const key of [e.ask, e.thanks]) {
          expect(strings.table.uk[key], `${key}: no text`).toBeTruthy();
          expect(strings.spoken?.[key], `${key}: not recorded`).toBeTruthy();
          expect(strings.table.uk[key]).not.toMatch(/\d/);
        }
      }
      expect(new Set(list.map((e) => e.from)).size, 'four askers').toBe(4);
    });
  }
  it('forest: the cones lie under the spruces but off their trunks, the bucket off the stream', () => {
    const cones = forest.find((e) => e.id === 'cones')!.place, water = forest.find((e) => e.id === 'water')!.place;
    const trunks = placeTrees().trees;
    const near = Math.min(...trunks.map((t) => Math.hypot(t.x - cones.x, t.z - cones.z)));
    expect(near).toBeGreaterThan(2.2 + 0.8);
    expect(near).toBeLessThan(6);
    expect(streamDist(water.x, water.z)).toBeGreaterThan(2.2);
    expect(streamDist(water.x, water.z)).toBeLessThan(5);
  });
});
