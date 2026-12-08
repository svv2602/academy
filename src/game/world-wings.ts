/**
 * The wings of the worlds (the customer's words of 2026-12-07 21:58 «1 - да», ≈22:00 «свои крылья 6 м, чужие 4» - «да»;
 * 2026-12-08 07:1x «4 - ок» and 08:5x «годятся, море - а»): in each world 2-5 one resident, once its chain is done, gives
 * its world's wings for a potion of that world and stars. On the choice of its talk («Обміняти») a card shows what goes - the
 * potion (from her stock) and the stars - and what comes; she has both: they go, the wings are hers ("my things", worn in
 * the fitting room, src/ui/shop.ts), its words of giving; she has not: the card says what is short, nothing goes. No penalty,
 * nothing to lose. In their own world they lift her to 6 m, elsewhere to 4 m (./flight-wings.ts WINGS_WORLD); in the sea
 * she swims, she does not fly there (the customer's «а»).
 *
 * The world names its resident (WorldDef of ./dialogue.ts `wings`): the shared code names none. Its lines are
 * `<who>_wings_offer` (said once, the first time the choice offers them) and `<who>_wings_give`, in the resident's voice.
 * Nothing new is saved: the wings given are hers (`save.owned`); `wings_offered_<who>` - a flag of its world.
 */
import type { Save, WorldState } from '../core/save';
import { stock, type WorldPotionId } from './shop';

/** The ids of the wings of the worlds 2-5 (src/game/gear.ts GEAR, src/game/gear-shapes.ts BUILT). */
export const WORLD_WINGS_IDS = ['wings_leaf', 'wings_fin', 'wings_caramel', 'wings_cloud'] as const;
export type WorldWingsId = (typeof WORLD_WINGS_IDS)[number];

/** A world's resident who gives its wings. */
export interface WingsOffer {
  /** The resident (its id in its world's characters). */
  readonly who: string;
  /** The wings it gives. */
  readonly wings: WorldWingsId;
  /** The potion of its world it asks for, one from her stock. */
  readonly potion: WorldPotionId;
  /** The stars it asks for. */
  readonly price: number;
}

/** Whether the wings are hers already: then it offers them no more. */
export const wingsGiven = (s: Pick<Save, 'owned'>, o: WingsOffer): boolean => s.owned.includes(o.wings);

/** Whether she has what it asks for: the potion in her stock and the stars. */
export const canTakeWings = (s: Save, o: WingsOffer): boolean => !wingsGiven(s, o) && stock(s, o.potion) > 0 && s.stars >= o.price;

/**
 * The wings taken: the potion leaves her stock, the stars are paid, the wings are hers. False - nothing changed (hers
 * already, or something is short).
 */
export function takeWings(s: Save, o: WingsOffer): boolean {
  if (!canTakeWings(s, o)) return false;
  s.stars -= o.price;
  s.supplies![o.potion] = stock(s, o.potion) - 1;
  if (s.supplies![o.potion] === 0) delete s.supplies![o.potion];
  s.owned.push(o.wings);
  return true;
}

/** Whether its words of offering are still to be said (once a game), and marks them said. */
export function offerNow(ws: Pick<WorldState, 'flags'>, o: WingsOffer): boolean {
  if (ws.flags[`wings_offered_${o.who}`] === true) return false;
  ws.flags[`wings_offered_${o.who}`] = true;
  return true;
}

/** The wings of the world played (set by ./dialogue.ts as the world is made; null - a world with none): the lever reads it. */
export const wingsNow: { offer: WingsOffer | null } = { offer: null };
