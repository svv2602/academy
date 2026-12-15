import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, type Save } from '../core/save';
import { markSolved } from './mystery-stars';
import PARTS from '../../tools/hero/parts.json';
import { ALL_WORLDS_DRESS, BOW_FINDS, DRESSES, HAIRDOS, SHOES, WEAR_PRICE, WEAR_TRADE, WINGED_GOLD, WORLD_DRESS, dressWorld, isWorldDress, countGold, earned, giveWear, grantEarned, putCloset, takeNews, hasWear, outfitOf, setShoeColor, wear } from './wardrobe';

const fresh = (): Save => defaultSave();

describe('the wardrobe in the save', () => {
  it('a new save (no field) wears her own dress and hair and the white shoes; they are hers, nothing else is', () => {
    const s = fresh();
    expect(outfitOf(s)).toEqual({ shoes: 'shoes', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
    expect(hasWear(s, 'shoes') && hasWear(s, 'cut-own') && hasWear(s, 'hair-own')).toBe(true);
    for (const id of [...SHOES, ...DRESSES, ...HAIRDOS].filter((id) => !['shoes', 'cut-own', 'hair-own'].includes(id))) expect(hasWear(s, id), id).toBe(false);
    expect('wardrobe' in s).toBe(false);
  });

  it('only what she has is worn; a given thing is kept and worn; the patterns of the heroine before her are no things', () => {
    const s = fresh();
    expect(wear(s, 'bow')).toBe(false);
    expect('wardrobe' in s).toBe(false);
    expect(giveWear(s, 'bow')).toBe(true);
    expect(giveWear(s, 'bow')).toBe(false);           // already hers
    expect(giveWear(s, 'cape')).toBe(false);          // no such thing
    expect(giveWear(s, 'dots')).toBe(false);          // a pattern: gone with her (the customer 2026-12-12)
    expect(wear(s, 'bow')).toBe(true);
    expect(outfitOf(s)).toEqual({ shoes: 'bow', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
    expect(s.wardrobe).toEqual({ v: 1, owned: ['bow'], shoes: 'bow' });
    expect(wear(s, 'shoes')).toBe(true);
    expect(outfitOf(s).shoes).toBe('shoes');
  });

  it('the worlds give her dresses (the customer 2026-12-12): never sold, never traded; the shop sells hairdos only', () => {
    expect(WORLD_DRESS).toEqual({ fairy: 'cut-pink', forest: 'cut-mint', sea: 'cut-blue', sweet: 'cut-peach', sky: 'cut-lavender' });
    expect(ALL_WORLDS_DRESS).toBe('cut-yellow');
    const given = [...Object.values(WORLD_DRESS), ALL_WORLDS_DRESS];
    expect(new Set(given).size).toBe(6);
    // every dress of hers but her own comes from somewhere: a world or the trade, one of them only
    expect([...given, ...WEAR_TRADE.filter((id) => id.startsWith('cut-'))].sort()).toEqual(DRESSES.filter((id) => id !== 'cut-own').sort());
    for (const id of given) expect([isWorldDress(id), WEAR_PRICE[id], WEAR_TRADE.includes(id)], id).toEqual([true, undefined, false]);
    expect(Object.keys(WEAR_PRICE).every((id) => id.startsWith('hair-'))).toBe(true);
    expect([isWorldDress('cut-own'), isWorldDress('cut-vyshyvanka'), isWorldDress('hair-buns')]).toEqual([false, false, false]);
  });

  it('her dresses and hairdos: her own are free, the others worn once given', () => {
    const s = fresh();
    expect([hasWear(s, 'cut-own'), hasWear(s, 'hair-own'), hasWear(s, 'cut-mint'), hasWear(s, 'hair-buns')]).toEqual([true, true, false, false]);
    expect([wear(s, 'cut-mint'), wear(s, 'hair-buns')]).toEqual([false, false]);
    expect([giveWear(s, 'cut-mint'), giveWear(s, 'hair-buns'), giveWear(s, 'cut-own'), giveWear(s, 'cut-ballgown')]).toEqual([true, true, false, false]);
    expect([wear(s, 'cut-mint'), wear(s, 'hair-buns')]).toEqual([true, true]);
    expect(outfitOf(s)).toEqual({ shoes: 'shoes', shoeColor: null, cut: 'cut-mint', hairdo: 'hair-buns', cutColor: null, hairColor: null });
    expect(s.wardrobe).toMatchObject({ v: 1, cut: 'cut-mint', hairdo: 'hair-buns', owned: ['cut-mint', 'hair-buns'] });
    // one not given (a damaged save) or unknown is her own
    s.wardrobe = { v: 1, cut: 'cut-pink', hairdo: 'hair-mohawk' };
    expect(outfitOf(s)).toMatchObject({ cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
  });

  it('names every dress and hairdo of her model (tools/hero/parts.json), and her own first', () => {
    expect([...DRESSES].sort()).toEqual(['cut-own', ...PARTS.dresses.map((d) => `cut-${d.id}`)].sort());
    expect(DRESSES[0]).toBe('cut-own');
    expect(HAIRDOS).toEqual(['hair-own', ...PARTS.hair.map((h) => `hair-${h.id}`)]);
  });

  it('shows the dresses in the order of the worlds\' road: hers, each world\'s gift, the one of all five, the trade\'s (the lead 2026-12-12)', () => {
    expect(DRESSES).toEqual(['cut-own', ...Object.values(WORLD_DRESS), ALL_WORLDS_DRESS, ...WEAR_TRADE.filter((id) => id.startsWith('cut-'))]);
    expect(Object.keys(WORLD_DRESS)).toEqual(['fairy', 'forest', 'sea', 'sweet', 'sky']);
    expect(Object.entries(WORLD_DRESS).map(([w, id]) => dressWorld(id) === w)).toEqual([true, true, true, true, true]);
    expect([dressWorld(ALL_WORLDS_DRESS), dressWorld('cut-vyshyvanka'), dressWorld('cut-own')]).toEqual(['all', null, null]);
  });

  it('the colour of the shoes: a colour or white again (null); anything else is refused', () => {
    const s = fresh();
    expect(setShoeColor(s, '#FF5A5F')).toBe(true);
    expect(outfitOf(s).shoeColor).toBe('#ff5a5f');
    expect(setShoeColor(s, 'red')).toBe(false);
    expect(setShoeColor(s, null)).toBe(true);
    expect(outfitOf(s).shoeColor).toBeNull();
    expect('shoeColor' in s.wardrobe!).toBe(false);
  });

  it('a pair she does not have (or unknown) is the white one; a damaged colour is white; a pattern in the save is not read', () => {
    const s = { ...fresh(), wardrobe: { v: 1, dress: 'starry', shoes: 'winged', shoeColor: 'blue', owned: [] } };
    expect(outfitOf(s)).toEqual({ shoes: 'shoes', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
    expect(outfitOf({ wardrobe: { v: 1, shoes: 'later_shoes', owned: ['later_shoes'] } }).shoes).toBe('shoes');
  });

  it('a wardrobe of a later version is neither read nor written', () => {
    const later = { v: 2, shoes: 'boots', owned: ['boots'] };
    const s = { ...fresh(), wardrobe: { ...later } };
    expect(outfitOf(s).shoes).toBe('shoes');
    expect(hasWear(s, 'boots')).toBe(false);
    expect(giveWear(s, 'bow')).toBe(false);
    expect(setShoeColor(s, '#ffffff')).toBe(false);
    expect(s.wardrobe).toEqual(later);
  });
});

describe('the wardrobe at home (step 1в): what her progress earns comes into it', () => {
  const passed = (s: Save, ...ids: string[]) => { for (const id of ids) s.worlds[id] = { ...defaultWorld(), ...s.worlds[id], final: true }; };
  it('nothing comes before the wardrobe stands; put up, it takes what was earned before - quietly', () => {
    const s = fresh();
    passed(s, 'fairy', 'sea');
    expect(earned(s)).toEqual([]);
    expect(grantEarned(s)).toEqual([]);
    expect(putCloset(s)).toBe(true);
    expect(putCloset(s)).toBe(false);                          // the first one only
    expect(grantEarned(s, true)).toEqual(['cut-pink', 'cut-blue']);
    expect(s.wardrobe!.news).toBeUndefined();                  // quiet: no word of what lay in it
    expect(takeNews(s)).toBeNull();
    expect(grantEarned(s)).toEqual([]);                        // each thing once
  });
  it('a world\'s dress for the world passed; the yellow one for all five; later things are news, one word for them', () => {
    const s = fresh();
    putCloset(s); grantEarned(s, true);
    passed(s, 'forest');
    expect(grantEarned(s)).toEqual(['cut-mint']);
    expect(takeNews(s)).toBe('dress');
    expect(takeNews(s)).toBeNull();                            // told once
    passed(s, 'fairy', 'sea', 'sweet', 'sky');
    expect(grantEarned(s)).toEqual(['cut-pink', 'cut-blue', 'cut-peach', 'cut-lavender', 'cut-yellow']);
    expect(Object.keys(WORLD_DRESS)).toEqual(['fairy', 'forest', 'sea', 'sweet', 'sky']);
    expect(takeNews(s)).toBe('dress');
  });
  it('the shoes: the bow for the finds or the first crop, the winged ones for the blue and red stars; shoes only - their word', () => {
    const s = fresh();
    putCloset(s); grantEarned(s, true);
    s.worlds.fairy = { ...defaultWorld(), found: Array.from({ length: BOW_FINDS - 3 }, (_, i) => i) };
    s.worlds.sea = { ...defaultWorld(), found: [0, 1] };
    expect(grantEarned(s)).toEqual([]);
    s.worlds.sea.found!.push(2);
    expect(grantEarned(s)).toEqual(['bow']);
    (s.worlds as Record<string, unknown>).glade = { ...defaultWorld(), first: { carrot: '2030-01-02' } };
    expect(grantEarned(s)).toEqual([]);               // the first crop gives the bow: she has it already, nothing given twice
    for (let i = 1; i < WINGED_GOLD; i++) countGold(s);
    expect(grantEarned(s)).toEqual([]);
    countGold(s);
    expect(grantEarned(s)).toEqual(['winged']);
    expect(takeNews(s)).toBe('shoes');
  });
  it('the first crop of the glade gives the bow to one who has not got it; the boots are gone: an old save keeps them but wears the plain shoes, no news of them', () => {
    const s = fresh();
    putCloset(s); grantEarned(s, true);
    (s.worlds as Record<string, unknown>).glade = { ...defaultWorld(), first: { carrot: '2030-01-02' } };
    expect(grantEarned(s)).toEqual(['bow']);
    expect(SHOES).not.toContain('boots');
    const old = fresh();
    old.wardrobe = { v: 1, owned: ['boots', 'bow'], shoes: 'boots', news: ['boots'] };
    expect(outfitOf(old).shoes).toBe('shoes');
    expect(wear(old, 'boots')).toBe(false);
    expect(old.wardrobe!.owned).toEqual(['boots', 'bow']);   // kept as it was
    expect(takeNews(old)).toBeNull();
    expect(old.wardrobe!.news).toBeUndefined();
  });
  it('the winged shoes come for blue and red stars solved, the golden ones of before stay counted; a green one counts nothing', () => {
    const s = fresh();
    putCloset(s); grantEarned(s, true);
    s.wardrobe = { ...s.wardrobe!, gold: 1 };          // one golden star of an old save
    const ws = defaultWorld(), state = { day: '2030-01-02', solved: [] as number[] };
    markSolved(s, ws, state, { id: 0, kind: 'green' });
    markSolved(s, ws, state, { id: 1, kind: 'red' });
    expect(s.wardrobe!.gold).toBe(2);
    markSolved(s, ws, state, { id: 2, kind: 'blue' });
    expect(s.wardrobe!.gold).toBe(3);
    expect(outfitOf(s).shoes).toBe('shoes');
    expect(hasWear(s, 'winged')).toBe(true);
  });
  it('a golden star solved counts once: another colour nothing, the same star again nothing (src/game/mystery-stars.ts markSolved)', () => {
    const s = fresh(), ws = defaultWorld(), state = { day: '2030-01-02', solved: [] as number[] };
    markSolved(s, ws, state, { id: 0, kind: 'blue' });
    expect(s.wardrobe!.gold).toBe(1);
    markSolved(s, ws, state, { id: 1, kind: 'green' });
    expect(s.wardrobe!.gold).toBe(1);
    markSolved(s, ws, state, { id: 0, kind: 'blue' });
    expect(s.wardrobe!.gold).toBe(1);
    expect(state.solved).toEqual([0, 1]);
  });
});
