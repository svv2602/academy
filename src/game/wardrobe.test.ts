import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import ZONES from './hero-zones.json';
import { PATTERNS, SHOES, giveWear, hasWear, outfitOf, patternAt, setShoeColor, wear, type PatternId } from './wardrobe';

const fresh = (): Save => defaultSave();

describe('the wardrobe in the save', () => {
  it('an old save (no field) wears the plain dress and the white shoes; they are hers, nothing else is', () => {
    const s = fresh();
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null });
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
    expect(outfitOf(s)).toEqual({ pattern: 'dots', shoes: 'boots', shoeColor: null });
    expect(s.wardrobe).toEqual({ v: 1, owned: ['dots', 'boots'], dress: 'dots', shoes: 'boots' });
    expect(wear(s, 'plain') && wear(s, 'shoes')).toBe(true);
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null });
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
    expect(outfitOf(s)).toEqual({ pattern: 'plain', shoes: 'shoes', shoeColor: null });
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

describe('the patterns of the dress', () => {
  const BASE = '#ff7eb6';
  const colours = (id: PatternId) => {
    const seen = new Set<string>();
    for (let h = 0.4; h < 0.8; h += 0.0013) for (let r = 0; r < 1; r += 0.013) seen.add(patternAt(id, { h, round: r }, BASE).color);
    return seen;
  };
  it("plain is the dress's own colour everywhere", () => {
    expect([...colours('plain')]).toEqual([BASE]);
  });
  it('every other pattern has two colours or more, and the patterns differ from each other', () => {
    const ids = PATTERNS.filter((id) => id !== 'plain');
    for (const id of ids) expect(colours(id).size, id).toBeGreaterThanOrEqual(2);
    // the same two colours (white on the dress) laid out differently: compared texel by texel over a patch of the skirt
    const layout = (id: PatternId) => { const out: string[] = []; for (let h = 0.5; h < 0.6; h += 0.0031) for (let r = 0; r < 1; r += 0.031) out.push(patternAt(id, { h, round: r }, BASE).color); return out.join(); };
    expect(new Set(ids.map(layout)).size).toBe(ids.length);
  });
  it("the dress's colour shows in the patterns on it; the stars and the rainbow have their own", () => {
    for (const id of ['dots', 'flowers', 'stripes', 'waves', 'candy'] as const) expect(colours(id).has(BASE), id).toBe(true);
    for (const id of ['starry', 'rainbow'] as const) expect(colours(id).has(BASE), id).toBe(false);
  });
  it('round the body a pattern meets itself at the seam of her back (a whole number of cells in a period)', () => {
    for (const id of PATTERNS) for (let h = 0.4; h < 0.8; h += 0.007) {
      expect(patternAt(id, { h, round: 0 }, BASE), `${id} at ${h}`).toEqual(patternAt(id, { h, round: 1 }, BASE));
    }
  });
  it('the map holds the height in whole periods of 4 bits: the model fits', () => {
    expect(ZONES.height / ZONES.period).toBeLessThanOrEqual(15);
  });
});
