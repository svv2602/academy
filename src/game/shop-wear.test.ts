import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../core/save';
import { buy, canBuy, dealOf, herWear, wearState } from './shop';
import { DRESSES, HAIRDOS, WEAR_PRICE, WEAR_TRADE, hasWear, outfitOf } from './wardrobe';

/** The game as it is shown: the new heroine (?hero=new) or the old one. */
const shown = (search: string) => vi.stubGlobal('location', { search });
afterEach(() => vi.unstubAllGlobals());

describe('the new heroine\'s dresses and hairdos in the shop (the lead 2026-12-11)', () => {
  it('prices every one but her own and the two of a trade, by steps: 265 stars in all (dresses 155, hairdos 110)', () => {
    const sold = [...DRESSES, ...HAIRDOS].filter((id) => !['cut-own', 'hair-own'].includes(id) && !WEAR_TRADE.includes(id));
    expect(Object.keys(WEAR_PRICE).sort()).toEqual(sold.sort());
    expect(Object.values(WEAR_PRICE).reduce((a, b) => a + b!, 0)).toBe(265);
    expect([herWear('cut-own'), herWear('crown')]).toEqual([undefined, undefined]);
  });

  it('sells one with the new heroine shown: `buy` takes its price and puts it in her wardrobe', () => {
    shown('?hero=new');
    const s = defaultSave(); s.stars = 30;
    expect(wearState(s, 'cut-mint')).toEqual({ kind: 'price', price: 20, short: 0 });
    expect(canBuy(s, 'cut-mint')).toBe(true);
    expect(buy(s, 'cut-mint')).toBe(true);
    expect([s.stars, hasWear(s, 'cut-mint'), s.owned.includes('cut-mint')]).toEqual([10, true, false]);
    expect(wearState(s, 'cut-mint')).toEqual({ kind: 'owned', worn: false });
    expect(buy(s, 'cut-mint')).toBe(false);                  // never twice
    expect(buy(s, 'hair-curls')).toBe(false);                // 30 stars, 10 left: nothing taken
    expect(s.stars).toBe(10);
    expect(outfitOf(s).cut).toBe('cut-own');                 // bought, not worn until she puts it on
    expect([buy(s, 'cut-vyshyvanka'), canBuy(s, 'hair-buns')]).toEqual([false, false]);   // a trade's: never sold
  });

  it('sells none while the old heroine is shown, and none is ever the deal of the day', () => {
    shown('');
    const s = defaultSave(); s.stars = 500;
    expect([canBuy(s, 'cut-mint'), buy(s, 'hair-braids'), s.stars]).toEqual([false, false, 500]);
    shown('?hero=new');
    for (let d = 1; d <= 60; d++) expect(dealOf(s, `2026-12-${String(d).padStart(2, '0')}`)?.id ?? '').not.toMatch(/^(cut|hair)-/);
  });
});
