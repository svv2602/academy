/**
 * The errands of the day of this world (src/game/errand-play.ts, the rule src/game/errand-rule.ts): data only - who asks,
 * what, where, to whom - so the unit test reads it without the world (src/worlds/errands.test.ts).
 */
import type { ErrandDef } from '../../game/errand-rule';
import type { SpokenKey } from '../../ui/strings';
import { LANDS } from './layout';

/**
 * The errands of the day once the world's finale is done (src/game/errand-play.ts, the rule src/game/errand-rule.ts; the
 * customer's «да - делаем все» of 2026-12-20 to the table of 24 errands): one a day, the four in turn.
 */
export const ERRANDS = [
  // by the oak Shustriachka planted (./sapling.ts PLANT_AT: 8 m west, 6 m north of the steppe's middle), 3 m west of it
  { id: 'nuts', kind: 'collect', from: 'shustriachka', place: { x: LANDS.steppe.x - 11, z: LANDS.steppe.z + 5 }, thing: 'nut', ask: 'shustriachka_errand_nuts', thanks: 'shustriachka_errand_nuts_thx' },
  { id: 'ice', kind: 'carry', from: 'kovzanchyk', to: 'povilna', thing: 'ice', ask: 'kovzanchyk_errand_ice', thanks: 'povilna_errand_ice_thx' },
  { id: 'twig', kind: 'bring', from: 'leleka', place: { x: LANDS.shore.x + 5, z: LANDS.shore.z + 5 }, thing: 'twig', ask: 'leleka_errand_twig', thanks: 'leleka_errand_twig_thx' },
  { id: 'honey', kind: 'carry', from: 'burmylo', to: 'kovzanchyk', thing: 'honey', ask: 'burmylo_errand_honey', thanks: 'kovzanchyk_errand_honey_thx' },
] as const satisfies readonly ErrandDef<SpokenKey>[];
