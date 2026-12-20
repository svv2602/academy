/**
 * The errands of the day of this world (src/game/errand-play.ts, the rule src/game/errand-rule.ts): data only - who asks,
 * what, where, to whom - so the unit test reads it without the world (src/worlds/errands.test.ts).
 */
import type { ErrandDef } from '../../game/errand-rule';
import type { SpokenKey } from '../../ui/strings';
import { PATCH, POND } from './layout';

/**
 * The errands of the day once the kingdom's Crystal is whole (src/game/errand-play.ts, the rule src/game/errand-rule.ts;
 * the customer's «да - делаем все» of 2026-12-20 to the table of 24 errands): one a day, the four in turn.
 */
export const ERRANDS = [
  { id: 'wreath', kind: 'carry', from: 'queen', to: 'unicorn', thing: 'wreath', ask: 'queen_errand_wreath', thanks: 'unicorn_errand_wreath_thx' },
  // on the pond's east bank (the table's «біля струмка»: the kingdom has no stream that stays - ./bridge.ts's is a task's)
  { id: 'berries', kind: 'collect', from: 'fox', place: { x: POND.x + POND.r + 3.5, z: POND.z }, thing: 'berry', ask: 'fox_errand_berries', thanks: 'fox_errand_berries_thx' },
  { id: 'basket', kind: 'carry', from: 'mushking', to: 'deer', thing: 'basket', ask: 'mushking_errand_basket', thanks: 'deer_errand_basket_thx' },
  // by the flower patch the butterflies fly over (./layout.ts PATCH)
  { id: 'bell', kind: 'bring', from: 'deer', place: { x: PATCH.x - 2.5, z: PATCH.z - 1.5 }, thing: 'bell', ask: 'deer_errand_bell', thanks: 'deer_errand_bell_thx' },
] as const satisfies readonly ErrandDef<SpokenKey>[];
