import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import ZONES from './hero-zones.json';
import { CUFF_FROM, CUTS, PATTERNS, SHOES, cutOf, giveWear, hasWear, outfitOf, patternAt, setShoeColor, sleeveAt, trimAt, wear, type PatternId } from './wardrobe';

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

describe('the cut of a dress (the customer 2026-12-10)', () => {
  it('each dress of the set its own: the sea a sailor trim, the candy lace, the starry and rainbow puffs, the stripes long sleeves', () => {
    expect(cutOf('waves')).toEqual({ trim: 'sailor' });
    expect(cutOf('candy')).toEqual({ trim: 'lace' });
    expect(cutOf('starry').sleeves).toBe('puff');
    expect(cutOf('rainbow').sleeves).toBe('puff');
    expect(cutOf('stripes').sleeves).toBe('long');
    expect(cutOf('plain')).toEqual({});
    for (const id of Object.keys(CUTS)) expect(PATTERNS as readonly string[]).toContain(id);
  });
  it('the sailor trim: navy at the edge, a white line, navy again, then the dress', () => {
    const at = (ring: number) => trimAt('sailor', ring, 0.3)?.color ?? null;
    expect([0, 1, 2, 3, 4, 7].map(at)).toEqual(['#1f3a8a', '#1f3a8a', '#ffffff', '#1f3a8a', null, null]);
  });
  it("the lace: warm white at the edge, three rings deep at a scallop's middle, a hole in it, a smoothed edge", () => {
    const cover = (ring: number, round: number) => trimAt('lace', ring, round)?.cover ?? 0;
    const mid = 1 / 12, gap = 0;                              // a scallop's middle; between two scallops
    expect(trimAt('lace', 0, gap)?.color).toBe('#fff4e4');
    expect(cover(0, gap)).toBe(1);
    expect(cover(0, mid)).toBe(1);
    expect(cover(1, mid)).toBe(0);                            // its hole
    expect(cover(2, mid)).toBe(1);
    expect(cover(2, gap)).toBe(0);
    expect(cover(1, gap)).toBeGreaterThan(0);                 // the smoothed edge between scallops: part of a ring
    expect(cover(1, gap)).toBeLessThan(1);
    for (let r = 0; r < 1; r += 0.01) expect(cover(3, r)).toBe(0);
    for (let r = 0; r < 1; r += 0.01) { const c = cover(2, r); expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1); }
  });
  it("the long sleeves end in a white cuff at the wrist; a short sleeve has none", () => {
    const wrist = { h: CUFF_FROM + 0.005, round: 0.3 }, elbow = { h: 0.33, round: 0.3 };
    expect(sleeveAt('stripes', wrist, '#ff5a5f')).toEqual({ color: '#ffffff', light: 0.02 });
    expect(sleeveAt('stripes', elbow, '#ff5a5f')).toEqual(patternAt('stripes', elbow, '#ff5a5f'));
    expect(sleeveAt('starry', wrist, '#ff5a5f')).toEqual(patternAt('starry', wrist, '#ff5a5f'));
  });
  it('a sleeve wears the dress\'s pattern by its own point; the rainbow\'s sleeves its violet', () => {
    const p = { h: 0.13, round: 0.4 };
    expect(sleeveAt('stripes', p, '#ff5a5f')).toEqual(patternAt('stripes', p, '#ff5a5f'));
    const v1 = sleeveAt('rainbow', p, '#ff5a5f'), v2 = sleeveAt('rainbow', { h: 0.02, round: 0.9 }, '#ff5a5f');
    expect(v1).toEqual(v2);
    expect(v1).toEqual(patternAt('rainbow', { h: 0.75, round: 0 }, '#ff5a5f'));
  });
});
