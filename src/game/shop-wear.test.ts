import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../core/save';
import { buy, canBuy, dealOf, herWear, wearState } from './shop';
import { HAIRDOS, WEAR_PRICE, WEAR_TRADE, WORLD_DRESS, hasWear, outfitOf } from './wardrobe';

afterEach(() => vi.unstubAllGlobals());

describe('her dresses and hairdos in the shop (the lead 2026-12-11; the dresses the worlds\' gifts since 2026-12-12)', () => {
  it('prices every hairdo but her own and the trade\'s, by steps: 110 stars in all; no dress is sold', () => {
    const sold = HAIRDOS.filter((id) => id !== 'hair-own' && !WEAR_TRADE.includes(id));
    expect(Object.keys(WEAR_PRICE).sort()).toEqual([...sold].sort());
    expect(Object.values(WEAR_PRICE).reduce((a, b) => a + b!, 0)).toBe(110);
    expect([herWear('cut-own'), herWear('crown')]).toEqual([undefined, undefined]);
  });

  it('sells a hairdo: `buy` takes its price and puts it in her wardrobe', () => {
    const s = defaultSave(); s.stars = 30;
    expect(wearState(s, 'hair-braids')).toEqual({ kind: 'price', price: 20, short: 0 });
    expect(canBuy(s, 'hair-braids')).toBe(true);
    expect(buy(s, 'hair-braids')).toBe(true);
    expect([s.stars, hasWear(s, 'hair-braids'), s.owned.includes('hair-braids')]).toEqual([10, true, false]);
    expect(wearState(s, 'hair-braids')).toEqual({ kind: 'owned', worn: false });
    expect(buy(s, 'hair-braids')).toBe(false);               // never twice
    expect(buy(s, 'hair-curls')).toBe(false);                // 30 stars, 10 left: nothing taken
    expect(s.stars).toBe(10);
    expect(outfitOf(s).hairdo).toBe('hair-own');             // bought, not worn until she puts it on
    expect([buy(s, 'cut-vyshyvanka'), canBuy(s, 'hair-buns')]).toEqual([false, false]);   // a trade's: never sold
  });

  it('a world\'s dress is never sold: the shop shows it as the world\'s gift', () => {
    const s = defaultSave(); s.stars = 500;
    for (const id of [...Object.values(WORLD_DRESS), 'cut-yellow']) {
      expect([wearState(s, id), canBuy(s, id), buy(s, id)], id).toEqual([{ kind: 'reward', reward: 'world' }, false, false]);
    }
    expect(s.stars).toBe(500);
  });

  it('none is ever the deal of the day', () => {
    const s = defaultSave(); s.stars = 500;
    for (let d = 1; d <= 60; d++) expect(dealOf(s, `2026-12-${String(d).padStart(2, '0')}`)?.id ?? '').not.toMatch(/^(cut|hair)-/);
  });
});
