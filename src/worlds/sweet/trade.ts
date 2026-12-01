import type { Trades } from '../../game/trade';

/**
 * The Sweet Land's asks (PLAY-28, src/game/trade.ts): so far its residents' favourite alone (part C3 of the cauldron, the
 * customer's word of 2026-11-29): Imbir's - a sugar flower of the garden by the Tree, for the sugar-flower wreath. Said
 * with the shared words (no line of its own). And Tyanuchka's trade of three common finds for a rare one (PLAY-41, the
 * customer's word of 2026-12-01): lollipops for a marmalade, said with the shared `trade_rare`.
 */
export const TRADES: Trades = {
  imbir: [{ id: 'sugarflower', need: { sugarflower: 1 }, gives: { item: 'sugar_wreath' }, fruit: true }],
  tyanuchka: [{ id: 'rare', need: { lollipop: 3 }, gives: { find: 'marmalade' } }],
};
