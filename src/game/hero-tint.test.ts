import { describe, expect, it } from 'vitest';
import { mainHue, paintPart, partCover } from './hero-tint';
import { outfitOf, setWearColor, wear, giveWear } from './wardrobe';
import { defaultSave } from '../core/save';

describe('the new heroine re-painted', () => {
  it('covers the texels of a part only, one texel around them', () => {
    // two triangles of part 5 make the left half of an 8x8 atlas; part 6 the right half
    const uv = [0, 0, 0.5, 0, 0, 1, 0.5, 1, 0.5, 0, 1, 0, 0.5, 1, 1, 1];
    const part = [5, 5, 5, 5, 6, 6, 6, 6];
    const index = [0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6];
    const m = partCover(uv, part, index, [5], 8, 8);
    for (let y = 0; y < 8; y++) {
      expect([...m.slice(y * 8, y * 8 + 8)]).toEqual([1, 1, 1, 1, 1, 0, 0, 0]);
    }
  });

  it('keeps the main hue and leaves a white apron and a flower of another colour', () => {
    // 10 green texels in two shades, 3 white, 2 red
    const px = [...Array(5).fill([60, 160, 80]), ...Array(5).fill([30, 100, 45]), ...Array(3).fill([250, 250, 250]), ...Array(2).fill([220, 40, 40])];
    const rgba = new Uint8ClampedArray(px.flatMap((c) => [...c, 255]));
    const t = mainHue(rgba, new Uint8Array(px.length).fill(1));
    expect([...t.texels]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const out = rgba.slice();
    paintPart(out, rgba, t, '#ff7eb6');
    // painted pink, the lighter shade lighter still; white and red as they were
    const r = (i: number) => [...out.slice(4 * i, 4 * i + 3)];
    expect(r(0)[0]).toBeGreaterThan(r(0)[1]);
    expect(r(0).reduce((a, b) => a + b)).toBeGreaterThan(r(5).reduce((a, b) => a + b));
    expect(r(10)).toEqual([250, 250, 250]);
    expect(r(13)).toEqual([220, 40, 40]);
  });

  it("leaves a bow of the hair's hue but much lighter", () => {
    // brown hair, 8 texels; a salmon bow, 2 texels of a near hue and twice as light
    const px = [...Array(8).fill([90, 50, 30]), ...Array(2).fill([240, 150, 120])];
    const rgba = new Uint8ClampedArray(px.flatMap((c) => [...c, 255]));
    expect([...mainHue(rgba, new Uint8Array(px.length).fill(1)).texels]).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('puts the texels back with no colour', () => {
    const rgba = new Uint8ClampedArray([60, 160, 80, 255, 30, 100, 45, 255]), out = rgba.slice();
    const t = mainHue(rgba, new Uint8Array(2).fill(1));
    paintPart(out, rgba, t, '#ff7eb6');
    expect([...out]).not.toEqual([...rgba]);
    paintPart(out, rgba, t, null);
    expect([...out]).toEqual([...rgba]);
  });
});

describe('the colour of her dress and hairdo in the save', () => {
  const save = () => { const s = defaultSave(); giveWear(s, 'cut-mint'); giveWear(s, 'cut-vyshyvanka'); giveWear(s, 'hair-braids'); return s; };

  it('is stored, given back, and put away when another is worn', () => {
    const s = save();
    expect(outfitOf(s).cutColor).toBeNull();
    expect(setWearColor(s, 'cut', '#FF7EB6')).toBe(true);
    expect(outfitOf(s).cutColor).toBe('#ff7eb6');
    expect(setWearColor(s, 'hair', '#f5d16b')).toBe(true);
    wear(s, 'cut-own');   // the same one again keeps it
    expect(outfitOf(s).cutColor).toBe('#ff7eb6');
    wear(s, 'cut-mint');
    expect(outfitOf(s).cutColor).toBeNull();
    expect(outfitOf(s).hairColor).toBe('#f5d16b');
    wear(s, 'hair-braids');
    expect(outfitOf(s).hairColor).toBeNull();
    expect(setWearColor(s, 'hair', '#f5d16b') && setWearColor(s, 'hair', null)).toBe(true);
    expect(s.wardrobe).not.toHaveProperty('hairColor');
    expect(setWearColor(s, 'cut', 'pink')).toBe(false);
  });

  it('never re-paints the embroidered dress', () => {
    const s = save();
    wear(s, 'cut-vyshyvanka');
    expect(setWearColor(s, 'cut', '#ff7eb6')).toBe(false);
    s.wardrobe = { ...s.wardrobe!, cutColor: '#ff7eb6' };
    expect(outfitOf(s).cutColor).toBeNull();
  });
});
