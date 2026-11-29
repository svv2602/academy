import type { Trades } from '../../game/trade';

/**
 * The Sweet Land's asks (PLAY-28, src/game/trade.ts): so far its residents' favourite alone (part C3 of the cauldron, the
 * customer's word of 2026-11-29): Imbir's - a sugar flower of the garden by the Tree, for the sugar-flower wreath. Said
 * with the shared words (no line of its own).
 */
export const TRADES: Trades = {
  imbir: [{ id: 'sugarflower', need: { sugarflower: 1 }, gives: { item: 'sugar_wreath' }, fruit: true }],
};
