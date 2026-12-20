/**
 * The errands of the day of this world (src/game/errand-play.ts, the rule src/game/errand-rule.ts): data only - who asks,
 * what, where, to whom - so the unit test reads it without the world (src/worlds/errands.test.ts).
 */
import type { ErrandDef } from '../../game/errand-rule';
import type { SpokenKey } from '../../ui/strings';
import { ZONES } from './layout';

/**
 * The errands of the day once the world's finale is done (src/game/errand-play.ts, the rule src/game/errand-rule.ts; the
 * customer's «да - делаем все» of 2026-12-20 to the table of 24 errands): one a day, the four in turn.
 */
export const ERRANDS = [
  { id: 'starmap', kind: 'carry', from: 'mertsal', to: 'veterok', thing: 'starmap', ask: 'mertsal_errand_starmap', thanks: 'veterok_errand_starmap_thx' },
  // on the windmills' island, south of its middle, clear of the three mills (./layout.ts MILLS) and of Chirika
  { id: 'fluff', kind: 'collect', from: 'lazur', place: { x: ZONES.mills.x + 1, z: ZONES.mills.z + 7 }, thing: 'fluff', ask: 'lazur_errand_fluff', thanks: 'lazur_errand_fluff_thx' },
  // on the pier's island, east of its middle (the gangway and the winds' table are west and south)
  { id: 'shipbell', kind: 'bring', from: 'gromykhalo', place: { x: ZONES.pier.x + 5, z: ZONES.pier.z + 1 }, thing: 'shipbell', ask: 'gromykhalo_errand_shipbell', thanks: 'gromykhalo_errand_shipbell_thx' },
  { id: 'kite', kind: 'carry', from: 'veterok', to: 'gromykhalo', thing: 'kite', ask: 'veterok_errand_kite', thanks: 'gromykhalo_errand_kite_thx' },
] as const satisfies readonly ErrandDef<SpokenKey>[];
