import type { Trades } from '../../game/trade';

/**
 * The Sky Islands' asks (PLAY-28, src/game/trade.ts): so far its residents' favourite alone (part C3 of the cauldron, the
 * customer's word of 2026-11-29): Chirika's - a cloud peach of the garden by the Tree, for the cloud wand with a peach.
 * Said with the shared words (no line of its own). And Veterok's trade of three common finds for a rare one (PLAY-41, the
 * customer's word of 2026-12-01): cloudlets for a balloon, said with the shared `trade_rare`.
 */
export const TRADES: Trades = {
  chirika: [{ id: 'cloudpeach', need: { cloudpeach: 1 }, gives: { item: 'wand_cloudpeach' }, fruit: true }],
  veterok: [{ id: 'rare', need: { cloudlet: 3 }, gives: { find: 'balloon' } }],
};
