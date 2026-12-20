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
  { id: 'shells', kind: 'collect', from: 'kleshnya', place: { x: ZONES.reef.x + 5, z: ZONES.reef.z + 6 }, thing: 'shell', ask: 'kleshnya_errand_shells', thanks: 'kleshnya_errand_shells_thx' },
  { id: 'comb', kind: 'carry', from: 'khvylia', to: 'pantsyr', thing: 'comb', ask: 'khvylia_errand_comb', thanks: 'pantsyr_errand_comb_thx' },
  { id: 'coral', kind: 'bring', from: 'iskorka', place: { x: ZONES.reef.x - 3, z: ZONES.reef.z + 6 }, thing: 'coral', ask: 'iskorka_errand_coral', thanks: 'iskorka_errand_coral_thx' },
  { id: 'seaweed', kind: 'carry', from: 'bulk', to: 'kleshnya', thing: 'seaweed', ask: 'bulk_errand_seaweed', thanks: 'kleshnya_errand_seaweed_thx' },
] as const satisfies readonly ErrandDef<SpokenKey>[];
