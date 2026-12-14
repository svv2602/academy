import type { Trades } from '../../game/trade';

/**
 * The asks of the reserve's characters (PLAY-41, the customer's word of 2026-12-14: «Да, обмен»): Лелека alone trades,
 * three pebbles for an eggshell - three common finds for a rare one, said with the shared lines (`trade_hi`,
 * `trade_rare`, `trade_done`), no line of its own.
 */
export const TRADES: Trades = {
  leleka: [{ id: 'rare', need: { pebble: 3 }, gives: { find: 'eggshell' } }],
};
