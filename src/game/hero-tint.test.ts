import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HAIR_SIDES, hairBothSides, hatClip, mainHue, paintPart, partCover } from './hero-tint';
import { wearMaterial } from './hero-season';
import { tintsOf } from './hero';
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

  it("paints a dark hairdo's near-black shade too, and leaves a dress's dark embroidery", () => {
    // dark brown hair (hue 10°), its grey, violet (hue 330°), near-black violet and grey-violet shade; a dark blue band (hue 230°) stays
    // (the buns kept violet-black patches in pink)
    const px = [...Array(8).fill([60, 35, 30]), ...Array(2).fill([24, 22, 23]), ...Array(2).fill([60, 25, 42]), ...Array(2).fill([18, 4, 20]), ...Array(2).fill([96, 81, 88]), ...Array(2).fill([30, 40, 90])];
    const rgba = new Uint8ClampedArray(px.flatMap((c) => [...c, 255])), cover = new Uint8Array(px.length).fill(1);
    expect([...mainHue(rgba, cover, true).texels]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect([...mainHue(rgba, cover).texels]).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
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

describe('the scalp under a hairdo (the customer 2026-12-14: «под новой прической видна старая»)', () => {
  const isDress = (p: number) => p === 2 || (p >= 10 && p < 30);
  it("a part's own colour is its main hue, its mean lightness", () => {
    // fair hair: a straw yellow in two shades, and a white daisy
    const px = [...Array(6).fill([230, 190, 110]), ...Array(4).fill([200, 160, 80]), ...Array(3).fill([250, 250, 250])];
    const t = mainHue(new Uint8ClampedArray(px.flatMap((c) => [...c, 255])), new Uint8Array(px.length).fill(1));
    const hsl = { h: 0, s: 0, l: 0 };
    new THREE.Color(t.hex).getHSL(hsl, THREE.SRGBColorSpace);
    expect(hsl.h * 360).toBeGreaterThan(30); expect(hsl.h * 360).toBeLessThan(50);
    expect(hsl.l).toBeCloseTo(t.mean, 2);
  });
  it('a hairdo in its own colour: the scalp (her own hair\'s texels) takes the hairdo\'s colour, not her chestnut', () => {
    // body 0, scalp 3, braids 31, own dress 2
    expect(tintsOf([0, 2, 3, 31], { cutColor: null, hairColor: null }, isDress)).toEqual([[2, null], [31, null], [1, { like: 31 }]]);
  });
  it('a hairdo re-painted: the hairdo and the scalp in the colour chosen', () => {
    expect(tintsOf([0, 3, 12, 33], { cutColor: '#ff7eb6', hairColor: '#f5d16b' }, isDress)).toEqual([[12, '#ff7eb6'], [33, '#f5d16b'], [1, '#f5d16b']]);
  });
  it('her own hair: in its own colour or the one chosen, as before', () => {
    expect(tintsOf([0, 1, 2], { cutColor: null, hairColor: null }, isDress)).toEqual([[2, null], [1, null]]);
    expect(tintsOf([0, 1, 2], { cutColor: null, hairColor: '#3b2a3a' }, isDress)).toEqual([[2, null], [1, '#3b2a3a']]);
  });
});

describe('her hair from both sides (./hero-tint.ts hairBothSides)', () => {
  const compile = (mat: THREE.Material) => {
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
    return sh;
  };
  it('draws both sides and drops a back face of all but the hair parts (her own, the hairdos, the cap)', () => {
    const mat = new THREE.MeshStandardMaterial();
    hairBothSides(mat);
    expect(mat.side).toBe(THREE.DoubleSide);
    const sh = compile(mat);
    expect(sh.vertexShader).toMatch(/attribute float _part;/);
    for (const [a, b] of HAIR_SIDES) expect(sh.vertexShader).toContain(`(_part > ${(a - 0.5).toFixed(1)} && _part < ${(b + 0.5).toFixed(1)})`);
    expect(sh.fragmentShader).toMatch(/if \(!gl_FrontFacing && vHairSide < 0\.5\) discard;/);
    expect(mat.customProgramCacheKey()).toMatch(/\|hairSides$/);
  });
  it('declares the part once under the season wear\'s shader', () => {
    const mat = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    hairBothSides(mat);
    wearMaterial(mat, new THREE.Texture());
    expect(compile(mat).vertexShader.match(/attribute float _part;/g) ?? []).toHaveLength(1);
  });
  it('cuts the hair under a closed hat by its uniforms, only with them given, in a program of its own', () => {
    const plain = new THREE.MeshStandardMaterial(), cut = new THREE.MeshStandardMaterial(), clip = hatClip();
    hairBothSides(plain);
    hairBothSides(cut, clip);
    expect(compile(plain).fragmentShader).not.toMatch(/hatR/);
    const sh = compile(cut);
    expect(sh.uniforms.hatInv).toBe(clip.inv);
    expect(sh.uniforms.hatR).toBe(clip.r);
    expect(sh.uniforms.hatFloor).toBe(clip.floor);
    expect(sh.uniforms.hatIn).toBe(clip.inner);
    expect(sh.vertexShader).toMatch(/vHatP = \(hatInv \* modelMatrix \* vec4\(transformed, 1\.0\)\)\.xyz;/);
    expect(sh.fragmentShader).toMatch(/if \(vHairSide > 0\.5 && hatR > 0\.0 && vHatP\.y > .*\) discard;/);
    expect(clip.r.value).toBe(0);   // no hat: nothing cut
    expect(cut.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  });
});
