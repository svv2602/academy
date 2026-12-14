import { describe, expect, it } from 'vitest';
import { tierOf } from '../../game/collections';
import { isRareTrade, tradeProblems } from '../../game/trade';
import { TRADES } from './trade';

describe('the trade of the reserve (PLAY-41, the customer\'s word of 2026-12-14)', () => {
  it('Leleka alone: three pebbles, the common find, for an eggshell, the rare one', () => {
    expect(tradeProblems(TRADES, 'reserve')).toEqual([]);
    expect(Object.keys(TRADES)).toEqual(['leleka']);
    const [ask] = TRADES.leleka;
    expect(isRareTrade(ask)).toBe(true);
    expect(ask.need).toEqual({ pebble: 3 });
    expect([tierOf('pebble'), tierOf('eggshell')]).toEqual(['common', 'rare']);
  });
});
