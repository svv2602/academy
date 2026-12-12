import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, type Save } from '../core/save';
import { markSolved } from './mystery-stars';
import PARTS from '../../tools/hero/parts.json';
import { BOW_FINDS, DRESSES, HAIRDOS, PATTERNS, SHOES, WINGED_GOLD, WORLD_DRESS, countGold, earned, giveWear, grantEarned, putCloset, takeNews, hasWear, outfitOf, setShoeColor, wear } from './wardrobe';

const fresh = (): Save => defaultSave();

describe('the wardrobe in the save', () => {
  it('an old save (no field) wears the plain dress and the white shoes; they are hers, nothing else is', () => {
    const s = fresh();
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
    expect(hasWear(s, 'plain') && hasWear(s, 'shoes')).toBe(true);
    for (const id of [...PATTERNS, ...SHOES].filter((id) => id !== 'plain' && id !== 'shoes')) expect(hasWear(s, id), id).toBe(false);
    expect('wardrobe' in s).toBe(false);
  });

  it('only what she has is worn; a given thing is kept and worn', () => {
    const s = fresh();
    expect(wear(s, 'dots')).toBe(false);
    expect('wardrobe' in s).toBe(false);
    expect(giveWear(s, 'dots')).toBe(true);
    expect(giveWear(s, 'dots')).toBe(false);          // already hers
    expect(giveWear(s, 'cape')).toBe(false);          // no such thing
    expect(wear(s, 'dots')).toBe(true);
    expect(giveWear(s, 'boots') && wear(s, 'boots')).toBe(true);
    expect(outfitOf(s)).toEqual({ pattern: 'dots', shoes: 'boots', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
    expect(s.wardrobe).toEqual({ v: 1, owned: ['dots', 'boots'], dress: 'dots', shoes: 'boots' });
    expect(wear(s, 'plain') && wear(s, 'shoes')).toBe(true);
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
  });

  it('the new heroine\'s dresses and hairdos: her own are free, the others worn once given (the lead 2026-12-11: sold in the shop)', () => {
    const s = fresh();
    expect([hasWear(s, 'cut-own'), hasWear(s, 'hair-own'), hasWear(s, 'cut-mint'), hasWear(s, 'hair-buns')]).toEqual([true, true, false, false]);
    expect([wear(s, 'cut-mint'), wear(s, 'hair-buns')]).toEqual([false, false]);
    expect([giveWear(s, 'cut-mint'), giveWear(s, 'hair-buns'), giveWear(s, 'cut-own'), giveWear(s, 'cut-ballgown')]).toEqual([true, true, false, false]);
    expect([wear(s, 'cut-mint'), wear(s, 'hair-buns')]).toEqual([true, true]);
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null, cut: 'cut-mint', hairdo: 'hair-buns', cutColor: null, hairColor: null });
    expect(s.wardrobe).toMatchObject({ v: 1, cut: 'cut-mint', hairdo: 'hair-buns', owned: ['cut-mint', 'hair-buns'] });
    // one not given (a damaged save) or unknown is her own
    s.wardrobe = { v: 1, cut: 'cut-pink', hairdo: 'hair-mohawk' };
    expect(outfitOf(s)).toMatchObject({ cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
  });

  it('names every dress and hairdo of her model (tools/hero/parts.json), and her own first', () => {
    expect(DRESSES).toEqual(['cut-own', ...PARTS.dresses.map((d) => `cut-${d.id}`)]);
    expect(HAIRDOS).toEqual(['hair-own', ...PARTS.hair.map((h) => `hair-${h.id}`)]);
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

  it('a pattern she does not have (or unknown) is the plain one; a damaged colour is white', () => {
    const s = { ...fresh(), wardrobe: { v: 1, dress: 'starry', shoes: 'winged', shoeColor: 'blue', owned: [] } };
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null, cut: 'cut-own', hairdo: 'hair-own', cutColor: null, hairColor: null });
    expect(outfitOf({ wardrobe: { v: 1, dress: 'later_dress', owned: ['later_dress'] } }).pattern).toBe('plain');
  });

  it('a wardrobe of a later version is neither read nor written', () => {
    const later = { v: 2, dress: 'dots', owned: ['dots'] };
    const s = { ...fresh(), wardrobe: { ...later } };
    expect(outfitOf(s).pattern).toBe('plain');
    expect(hasWear(s, 'dots')).toBe(false);
    expect(giveWear(s, 'starry')).toBe(false);
    expect(setShoeColor(s, '#ffffff')).toBe(false);
    expect(s.wardrobe).toEqual(later);
  });
});

describe('the wardrobe at home (step 1в): what her progress earns comes into it', () => {
  const passed = (s: Save, ...ids: string[]) => { for (const id of ids) s.worlds[id] = { ...defaultWorld(), ...s.worlds[id], final: true }; };
  it('nothing comes before the wardrobe stands; put up, it takes the dots and what was earned before - quietly', () => {
    const s = fresh();
    passed(s, 'fairy', 'sea');
    expect(earned(s)).toEqual([]);
    expect(grantEarned(s)).toEqual([]);
    expect(putCloset(s)).toBe(true);
    expect(putCloset(s)).toBe(false);                          // the first one only
    expect(grantEarned(s, true)).toEqual(['dots', 'flowers', 'waves']);
    expect(s.wardrobe!.news).toBeUndefined();                  // quiet: no word of what lay in it
    expect(takeNews(s)).toBeNull();
    expect(grantEarned(s)).toEqual([]);                        // each thing once
  });
  it('a world\'s dress for the world passed; the rainbow for all five; later things are news, one word for them', () => {
    const s = fresh();
    putCloset(s); grantEarned(s, true);
    passed(s, 'forest');
    expect(grantEarned(s)).toEqual(['stripes']);
    expect(takeNews(s)).toBe('dress');
    expect(takeNews(s)).toBeNull();                            // told once
    passed(s, 'fairy', 'sea', 'sweet', 'sky');
    expect(grantEarned(s)).toEqual(['flowers', 'waves', 'candy', 'starry', 'rainbow']);
    expect(Object.keys(WORLD_DRESS)).toEqual(['fairy', 'forest', 'sea', 'sweet', 'sky']);
    expect(takeNews(s)).toBe('dress');
  });
  it('the shoes: the bow for the finds, the boots for the first crop, the winged ones for the golden stars; shoes only - their word', () => {
    const s = fresh();
    putCloset(s); grantEarned(s, true);
    s.worlds.fairy = { ...defaultWorld(), found: Array.from({ length: BOW_FINDS - 3 }, (_, i) => i) };
    s.worlds.sea = { ...defaultWorld(), found: [0, 1] };
    expect(grantEarned(s)).toEqual([]);
    s.worlds.sea.found!.push(2);
    expect(grantEarned(s)).toEqual(['bow']);
    (s.worlds as Record<string, unknown>).glade = { ...defaultWorld(), first: { carrot: '2030-01-02' } };
    expect(grantEarned(s)).toEqual(['boots']);
    for (let i = 1; i < WINGED_GOLD; i++) countGold(s);
    expect(grantEarned(s)).toEqual([]);
    countGold(s);
    expect(grantEarned(s)).toEqual(['winged']);
    expect(takeNews(s)).toBe('shoes');
  });
  it('a golden star solved counts once: another colour nothing, the same star again nothing (src/game/mystery-stars.ts markSolved)', () => {
    const s = fresh(), ws = defaultWorld(), state = { day: '2030-01-02', solved: [] as number[] };
    markSolved(s, ws, state, { id: 0, kind: 'gold' });
    expect(s.wardrobe!.gold).toBe(1);
    markSolved(s, ws, state, { id: 1, kind: 'blue' });
    expect(s.wardrobe!.gold).toBe(1);
    markSolved(s, ws, state, { id: 0, kind: 'gold' });
    expect(s.wardrobe!.gold).toBe(1);
    expect(state.solved).toEqual([0, 1]);
  });
});
