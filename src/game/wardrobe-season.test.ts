import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { buy, canBuy, herWear, wearState } from './shop';
import { FIRST_SET, SEASON_PRICE, SEASON_WEAR, bindSeasonWear, giveFirstSet, hasWear, placeSeasonNow, putSeason, seasonWear, wearPlaceSeason, wearSeason } from './wardrobe';

/** The game as it is shown: the new heroine (?hero=new) or the old one. */
const shown = (search: string) => vi.stubGlobal('location', { search });
afterEach(() => vi.unstubAllGlobals());
const fresh = (): Save => defaultSave();

describe('her season wear in the save (the customer 2026-12-11: «да, зима и осень сейчас, первый набор от родителей»)', () => {
  it('the first set: winter - the hat, the scarf, the boots; autumn - the raincoat; given once', () => {
    const s = fresh();
    expect(giveFirstSet(s, 'winter')).toEqual(['season-hat', 'season-scarf', 'season-boots']);
    expect(giveFirstSet(s, 'winter')).toEqual([]);
    expect(giveFirstSet(s, 'autumn')).toEqual(['season-raincoat']);
    expect(s.wardrobe?.owned).toEqual([...FIRST_SET.winter, ...FIRST_SET.autumn]);
  });

  it('she wears the things of the season of her place: none in spring, in summer or with none told', () => {
    const s = fresh();
    giveFirstSet(s, 'winter'); giveFirstSet(s, 'autumn');
    expect(seasonWear(s, 'winter')).toEqual(['season-hat', 'season-scarf', 'season-boots']);
    expect(seasonWear(s, 'autumn')).toEqual(['season-raincoat']);
    for (const season of ['spring', 'summer', null] as const) expect(seasonWear(s, season)).toEqual([]);
    expect(seasonWear(fresh(), 'winter')).toEqual([]);
  });

  it('a thing taken off stays off till put back on; one she does not have is refused', () => {
    const s = fresh();
    giveFirstSet(s, 'winter');
    expect(wearSeason(s, 'season-scarf', false)).toBe(true);
    expect(seasonWear(s, 'winter')).toEqual(['season-hat', 'season-boots']);
    expect(s.wardrobe?.off).toEqual(['season-scarf']);
    expect(wearSeason(s, 'season-scarf', true)).toBe(true);
    expect(s.wardrobe?.off).toBeUndefined();
    expect(wearSeason(s, 'season-jacket', false)).toBe(false);
    expect(wearSeason(s, 'cut-mint', false)).toBe(false);
  });

  it('a wardrobe of a later version is neither read nor written', () => {
    const s = fresh();
    s.wardrobe = { v: 2, owned: ['season-hat'] };
    expect(seasonWear(s, 'winter')).toEqual([]);
    expect(giveFirstSet(s, 'winter')).toEqual([]);
    expect(s.wardrobe).toEqual({ v: 2, owned: ['season-hat'] });
  });
});

describe('her season wear in the shop', () => {
  it('sold: the jacket 30, the mittens 15, the rubber boots 20, the umbrella 20 - 85 stars; the first set is the parents\' gift', () => {
    expect(SEASON_PRICE).toEqual({ 'season-jacket': 30, 'season-mittens': 15, 'season-wellies': 20, 'season-umbrella': 20 });
    expect(Object.values(SEASON_PRICE).reduce((a, b) => a + b!, 0)).toBe(85);
    const all = [...SEASON_WEAR.winter, ...SEASON_WEAR.autumn];
    expect(all.filter((id) => herWear(id)?.reward === 'parents').sort()).toEqual([...FIRST_SET.winter, ...FIRST_SET.autumn].sort());
    expect(all.filter((id) => herWear(id)?.price !== undefined).sort()).toEqual(Object.keys(SEASON_PRICE).sort());
  });

  it('bought only while the new heroine is shown, into her wardrobe; a gift is never sold', () => {
    const s = fresh(); s.stars = 40;
    shown('');
    expect(canBuy(s, 'season-jacket')).toBe(false);
    shown('?hero=new');
    expect(wearState(s, 'season-hat')).toEqual({ kind: 'reward', reward: 'parents' });
    expect(canBuy(s, 'season-hat')).toBe(false);
    expect(wearState(s, 'season-jacket')).toEqual({ kind: 'price', price: 30, short: 0 });
    expect(buy(s, 'season-jacket')).toBe(true);
    expect(s.stars).toBe(10);
    expect(hasWear(s, 'season-jacket')).toBe(true);
    expect(seasonWear(s, 'winter')).toEqual(['season-jacket']);
    expect(buy(s, 'season-jacket')).toBe(false);
  });
});

describe('the season of her place puts the things on her (wearPlaceSeason)', () => {
  it('puts on what the save holds for the season told, by the names of her model; nothing for the old heroine', async () => {
    const s = fresh(); giveFirstSet(s, 'autumn');
    const put = vi.fn(async (_: readonly string[]) => true);
    bindSeasonWear(s, put);
    shown('?hero=new');
    await wearPlaceSeason('autumn');
    expect(placeSeasonNow()).toBe('autumn');
    expect(put).toHaveBeenLastCalledWith(['raincoat']);
    await wearPlaceSeason('summer');
    expect(put).toHaveBeenLastCalledWith([]);
    await putSeason(['season-umbrella']);
    expect(put).toHaveBeenLastCalledWith(['umbrella']);
    shown('');
    put.mockClear();
    await wearPlaceSeason('winter');
    expect(put).not.toHaveBeenCalled();
  });

  it('never rejects: a model that cannot be brought leaves her without the things', async () => {
    const s = fresh(); giveFirstSet(s, 'winter');
    bindSeasonWear(s, async () => { throw new Error('no network'); });
    shown('?hero=new');
    await expect(wearPlaceSeason('winter')).resolves.toBeUndefined();
  });
});
