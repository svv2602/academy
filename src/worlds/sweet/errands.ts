/**
 * The errands of the day of this world (src/game/errand-play.ts, the rule src/game/errand-rule.ts): data only - who asks,
 * what, where, to whom - so the unit test reads it without the world (src/worlds/errands.test.ts).
 */
import type { ErrandDef } from '../../game/errand-rule';
import type { SpokenKey } from '../../ui/strings';
import { RIVER, ZONES } from './layout';

/**
 * The errands of the day once the world's finale is done (src/game/errand-play.ts, the rule src/game/errand-rule.ts; the
 * customer's «да - делаем все» of 2026-12-20 to the table of 24 errands): one a day, the four in turn.
 */
export const ERRANDS = [
  { id: 'cupcake', kind: 'carry', from: 'pastila', to: 'kakao', thing: 'cupcake', ask: 'pastila_errand_cupcake', thanks: 'kakao_errand_cupcake_thx' },
  // on the river's west bank north of the shape bridge (./layout.ts RIVER runs along x = 0 there)
  { id: 'lollipops', kind: 'collect', from: 'polosatik', place: { x: RIVER[1].x - 6, z: RIVER[1].z + 26 }, thing: 'lollipop', ask: 'polosatik_errand_lollipops', thanks: 'polosatik_errand_lollipops_thx' },
  // east of the cake palace (its lowest tier 7 m round CAKE, 9 m south of the zone's middle)
  { id: 'icing', kind: 'bring', from: 'imbir', place: { x: ZONES.palace.x + 10, z: ZONES.palace.z - 5 }, thing: 'icing', ask: 'imbir_errand_icing', thanks: 'imbir_errand_icing_thx' },
  { id: 'jelly', kind: 'carry', from: 'tyanuchka', to: 'pastila', thing: 'jelly', ask: 'tyanuchka_errand_jelly', thanks: 'pastila_errand_jelly_thx' },
] as const satisfies readonly ErrandDef<SpokenKey>[];
