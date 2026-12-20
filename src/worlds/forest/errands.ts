/**
 * The errands of the day of this world (src/game/errand-play.ts, the rule src/game/errand-rule.ts): data only - who asks,
 * what, where, to whom - so the unit test reads it without the world (src/worlds/errands.test.ts).
 */
import type { ErrandDef } from '../../game/errand-rule';
import type { SpokenKey } from '../../ui/strings';

/**
 * The errands of the day once the world's finale is done (src/game/errand-play.ts, the rule src/game/errand-rule.ts; the
 * customer's «да - делаем все» of 2026-12-20 to the table of 24 errands): one a day, the four in turn.
 */
export const ERRANDS = [
  // under the spruces west of the way in (each third tree of ./scenery.ts placeTrees outside the grove: two at (17.1, 1.3)
  // and (20.6, 1.7)), off the paths and 24 m from the stream
  { id: 'cones', kind: 'collect', from: 'shustrik', place: { x: 18.9, z: 4.5 }, thing: 'cone', ask: 'shustrik_errand_cones', thanks: 'shustrik_errand_cones_thx' },
  { id: 'book', kind: 'carry', from: 'mudrena', to: 'kolyuchka', thing: 'book', ask: 'mudrena_errand_book', thanks: 'kolyuchka_errand_book_thx' },
  // on the stream's south bank between its bridges' zone and the cave (./layout.ts STREAM, 3.2 m off its middle)
  { id: 'water', kind: 'bring', from: 'borovik', place: { x: 37.6, z: 17.7 }, thing: 'water', ask: 'borovik_errand_water', thanks: 'borovik_errand_water_thx' },
  { id: 'acorn', kind: 'carry', from: 'yasen', to: 'shustrik', thing: 'acorn', ask: 'yasen_errand_acorn', thanks: 'shustrik_errand_acorn_thx' },
] as const satisfies readonly ErrandDef<SpokenKey>[];
