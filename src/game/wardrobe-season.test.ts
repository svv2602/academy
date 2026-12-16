import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { buy, canBuy, herWear, wearState } from './shop';
import { FIRST_SET, HIDDEN_WEAR, SEASON_PRICE, SEASON_WEAR, bindSeasonWear, giveFirstSet, giveWear, hasWear, shownWear, placeSeasonNow, putSeason, seasonWear, wearPlaceSeason, wearSeason } from './wardrobe';

afterEach(() => vi.unstubAllGlobals());
const fresh = (): Save => defaultSave();

describe('her season wear in the save (the customer 2026-12-11: «да, зима и осень сейчас, первый набор от родителей»)', () => {
  it('the first set: winter - the hat, the scarf, the boots; autumn - the rubber boots (her father\'s gift); given once', () => {
    const s = fresh();
    expect(giveFirstSet(s, 'winter')).toEqual(['season-hat', 'season-scarf', 'season-boots']);
    expect(giveFirstSet(s, 'winter')).toEqual([]);
    expect(giveFirstSet(s, 'autumn')).toEqual(['season-wellies']);
    expect(giveFirstSet(s, 'autumn')).toEqual([]);
    expect(s.wardrobe?.owned).toEqual([...FIRST_SET.winter, ...FIRST_SET.autumn]);
  });

  it('she wears the things of the season of her place: none in spring, in summer or with none told', () => {
    const s = fresh();
    giveFirstSet(s, 'winter'); giveFirstSet(s, 'autumn');
    expect(seasonWear(s, 'winter')).toEqual(['season-hat', 'season-scarf', 'season-boots']);
    expect(seasonWear(s, 'autumn')).toEqual(['season-wellies']);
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
    expect(wearSeason(s, 'season-mittens', false)).toBe(false);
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
  it('sold: the mittens 15, the umbrella 20; the first set is the parents\' gift; the two coats are neither sold nor given', () => {
    expect(SEASON_PRICE).toEqual({ 'season-mittens': 15, 'season-umbrella': 20 });
    const all = [...SEASON_WEAR.winter, ...SEASON_WEAR.autumn].filter((id) => !HIDDEN_WEAR.includes(id));
    expect(all.filter((id) => herWear(id)?.reward === 'parents').sort()).toEqual([...FIRST_SET.winter, ...FIRST_SET.autumn].sort());
    expect(all.filter((id) => herWear(id)?.price !== undefined).sort()).toEqual(Object.keys(SEASON_PRICE).sort());
    for (const id of HIDDEN_WEAR) { const s = fresh(); s.stars = 99; expect([canBuy(s, id), buy(s, id)]).toEqual([false, false]); }
  });

  it('three saves: a new game shows no coat; one with the jacket or with the raincoat keeps it, worn, no second gift', () => {
    const shown = (s: Save) => [...shownWear(s, 'winter'), ...shownWear(s, 'autumn')];
    const neu = fresh(); giveFirstSet(neu, 'winter'); giveFirstSet(neu, 'autumn');
    expect(shown(neu)).toEqual(['season-hat', 'season-scarf', 'season-mittens', 'season-boots', 'season-wellies', 'season-umbrella']);
    const jacket = fresh(); giveWear(jacket, 'season-jacket'); giveFirstSet(jacket, 'winter'); giveFirstSet(jacket, 'autumn');
    expect(shown(jacket)).toContain('season-jacket');
    expect(seasonWear(jacket, 'winter')).toContain('season-jacket');
    expect(wearSeason(jacket, 'season-jacket', false)).toBe(true);
    expect(hasWear(jacket, 'season-wellies')).toBe(true);
    const rain = fresh(); giveWear(rain, 'season-raincoat');
    expect(giveFirstSet(rain, 'autumn')).toEqual(['season-wellies']);   // the boots are not sold: she gets them too
    expect(giveFirstSet(rain, 'autumn')).toEqual([]);
    expect(shown(rain)).toContain('season-raincoat');
    expect(seasonWear(rain, 'autumn')).toEqual(['season-raincoat', 'season-wellies']);   // worn together
    expect(rain.wardrobe?.owned).toEqual(['season-raincoat', 'season-wellies']);
  });

  it('bought into her wardrobe; a gift is never sold', () => {
    const s = fresh(); s.stars = 40;
    expect(wearState(s, 'season-hat')).toEqual({ kind: 'reward', reward: 'parents' });
    expect(canBuy(s, 'season-hat')).toBe(false);
    expect(wearState(s, 'season-umbrella')).toEqual({ kind: 'price', price: 20, short: 0 });
    expect(buy(s, 'season-umbrella')).toBe(true);
    expect(s.stars).toBe(20);
    expect(hasWear(s, 'season-umbrella')).toBe(true);
    expect(seasonWear(s, 'autumn')).toEqual(['season-umbrella']);
    expect(buy(s, 'season-umbrella')).toBe(false);
  });
});

describe('what she chose herself is the more: the hat gives way to a head thing that quarrels with it', () => {
  it('not drawn under a crown, a wreath, a hat or a clip; drawn with the earrings; back when the thing comes off; stays hers and its tile\'s state in the save', () => {
    const s = fresh(); giveFirstSet(s, 'winter');
    const all = ['season-hat', 'season-scarf', 'season-boots'];
    expect(seasonWear(s, 'winter')).toEqual(all);
    for (const head of ['crown', 'wreath', 'wizard_hat', 'key_clip', 'tiara']) expect(seasonWear(s, 'winter', head), head).toEqual(['season-scarf', 'season-boots']);
    expect(seasonWear(s, 'winter', 'earrings_star')).toEqual(all);
    s.gear.head = 'crown';
    expect(seasonWear(s, 'winter')).toEqual(['season-scarf', 'season-boots']);
    expect(seasonWear(s, 'winter', null)).toEqual(all);            // a crown only tried on in the shop is told by the argument
    s.gear.head = null;
    expect(seasonWear(s, 'winter')).toEqual(all);
    expect(hasWear(s, 'season-hat')).toBe(true);
    expect(s.wardrobe?.off).toBeUndefined();
  });
});

describe('the season of her place puts the things on her (wearPlaceSeason)', () => {
  it('puts on what the save holds for the season told, by the names of her model', async () => {
    const s = fresh(); giveFirstSet(s, 'autumn');
    const put = vi.fn(async (_: readonly string[]) => true);
    bindSeasonWear(s, put);
    await wearPlaceSeason('autumn');
    expect(placeSeasonNow()).toBe('autumn');
    expect(put).toHaveBeenLastCalledWith(['wellies']);
    await wearPlaceSeason('summer');
    expect(put).toHaveBeenLastCalledWith([]);
    await putSeason(['season-umbrella']);
    expect(put).toHaveBeenLastCalledWith(['umbrella']);
  });

  it('never rejects: a model that cannot be brought leaves her without the things', async () => {
    const s = fresh(); giveFirstSet(s, 'winter');
    bindSeasonWear(s, async () => { throw new Error('no network'); });
    await expect(wearPlaceSeason('winter')).resolves.toBeUndefined();
  });
});
