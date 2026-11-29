import type { Trades } from '../../game/trade';

/**
 * The Sky Islands' asks (PLAY-28, src/game/trade.ts): so far its residents' favourite alone (part C3 of the cauldron, the
 * customer's word of 2026-11-29): Chirika's - a cloud peach of the garden by the Tree, for the cloud wand with a peach.
 * Said with the shared words (no line of its own).
 */
export const TRADES: Trades = {
  chirika: [{ id: 'cloudpeach', need: { cloudpeach: 1 }, gives: { item: 'wand_cloudpeach' }, fruit: true }],
};
