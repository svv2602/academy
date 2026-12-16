import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import SEASON from '../../tools/hero/season.json';
import { tintOver } from './hero-feet';
import { amuletParts, appendWear, bootsOn, CUT_FROM, NO_CUT, partTilt, SEASON_THINGS, shownThings, WEAR_FROM, wearMaterial, wearParts, type WearRow } from './hero-season';

// The table season.py writes into the model: a row per thing (season.json), then the smooth cap of hair under the hat
// (part 70) in place of her hair, every hairdo and the scalp (under_hat.common); a made-up row 77 for a hairdo of its own.
const TABLE: WearRow[] = [
  ...SEASON.items.map((i) => ({ part: i.part, id: i.id })),
  { part: 70, id: 'under-hat', of: SEASON.under_hat.common },
  { part: 77, id: 'under-hat', of: [36] },
];
const isDress = (p: number) => p === 2 || (p >= 10 && p < 30);

describe('her season wear on her one mesh (src/game/hero-season.ts)', () => {
  it('the model\'s things are the ones the game names, in the parts 50-69', () => {
    expect(SEASON.items.map((i) => i.id)).toEqual([...SEASON_THINGS]);
    for (const i of SEASON.items) expect(i.part >= WEAR_FROM && i.part < CUT_FROM, i.id).toBe(true);
    // the cap stands for her own hair (1), the scalp (3) and every hairdo (30-35, tools/hero/parts.json)
    expect(SEASON.under_hat.common).toEqual([1, 3, 30, 31, 32, 33, 34, 35]);
  });

  it('adds the things\' parts; under the hat her hair gives way to its cut copy, under a coat her dress goes', () => {
    expect(wearParts([0, 1, 2], TABLE, [], isDress)).toEqual([0, 1, 2]);
    expect(wearParts([0, 1, 2], TABLE, ['scarf', 'boots'], isDress)).toEqual([0, 1, 2, 51, 53]);
    expect(wearParts([0, 1, 2], TABLE, ['hat'], isDress)).toEqual([0, 2, 50, 70]);
    expect(wearParts([0, 3, 12, 31], TABLE, ['hat', 'jacket'], isDress)).toEqual([0, 50, 54, 70]);
    expect(wearParts([0, 3, 12, 36], TABLE, ['hat', 'raincoat'], isDress)).toEqual([0, 50, 55, 70, 77]);
    // a hairdo the table does not name stays as it is; a thing the table lacks is not shown
    expect(wearParts([0, 3, 2, 40], TABLE, ['hat'], isDress)).toEqual([0, 2, 40, 50, 70]);
    expect(wearParts([0, 1, 2], TABLE.filter((r) => r.id !== 'hat'), ['hat'], isDress)).toEqual([0, 1, 2]);
  });

  it('with the helmet on, the scarf is not shown (the customer 2026-12-11: «2. Со шлемом без шарфа»)', () => {
    expect(shownThings(['hat', 'scarf', 'mittens'])).toEqual(['hat', 'mittens']);
    expect(shownThings(['scarf', 'boots'])).toEqual(['scarf', 'boots']);
    expect(wearParts([0, 1, 2], TABLE, ['hat', 'scarf'], isDress)).toEqual([0, 2, 50, 70]);
    expect(wearParts([0, 1, 12], TABLE, ['hat', 'scarf', 'jacket', 'mittens'], isDress)).toEqual([0, 50, 52, 54, 70]);
    // a model without the helmet keeps the scarf
    expect(wearParts([0, 1, 2], TABLE.filter((r) => r.id !== 'hat'), ['hat', 'scarf'], isDress)).toEqual([0, 1, 2, 51]);
  });

  it('hangs the medallion of the Wheel of the Year: dim, lit stones by season, its copy over a scarf or a coat', () => {
    const A = SEASON.amulet, S = ['winter', 'spring', 'summer', 'autumn'] as const;
    // the parts season.py writes: the medallion, its four lit stones, then the same five over a scarf or a coat - all things
    const rows: WearRow[] = [
      { part: A.part, id: 'amulet' }, ...S.map((s, i) => ({ part: A.part + 1 + i, id: `amulet-${s}` })),
      { part: A.part + 5, id: 'amulet-over' }, ...S.map((s, i) => ({ part: A.part + 6 + i, id: `amulet-over-${s}` })),
      { part: A.over_cord_parts[0], id: 'amulet-over-cord' }, { part: A.over_cord_parts[1], id: 'amulet-over-cord-helmet' },
    ];
    for (const r of rows) expect(r.part >= WEAR_FROM && r.part < CUT_FROM && !SEASON.items.some((i) => i.part === r.part), r.id).toBe(true);
    const T = [...TABLE, ...rows];
    expect(amuletParts(T, [], null)).toEqual([]);
    expect(amuletParts(T, [], [])).toEqual([58]);
    expect(amuletParts(T, ['hat', 'boots'], ['autumn', 'winter', 'winter'])).toEqual([58, 59, 62]);
    expect(amuletParts(T, ['scarf'], ['spring'])).toEqual([63, 65, 68]);
    expect(amuletParts(T, ['jacket'], [...S])).toEqual([63, 64, 65, 66, 67, 68]);
    // the scarf is not shown under the helmet: the medallion hangs as without it, over a coat still over it
    expect(amuletParts(T, ['hat', 'scarf'], ['spring'])).toEqual([58, 60]);
    expect(amuletParts(T, ['hat', 'scarf', 'jacket'], ['spring'])).toEqual([63, 65, 69]);
    expect(amuletParts(TABLE, [], [...S])).toEqual([]);
  });

  it('cuts her body below the ankles only under boots', () => {
    expect([bootsOn([]), bootsOn(['hat', 'jacket']), bootsOn(['boots']), bootsOn(['raincoat', 'wellies'])]).toEqual([false, false, true, true]);
  });

  it('appends the wear\'s vertices and triangles after hers, its skin indices mapped to her bones by name', () => {
    const tri = (part: number, bone: number, y: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, y, 0, 1, y, 0, 0, y + 1, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute([bone, 0, 0, 0, bone, 0, 0, 0, bone, 0, 0, 0], 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
      g.setAttribute('_part', new THREE.Float32BufferAttribute([part, part, part], 1));
      g.setIndex([0, 1, 2]);
      return g;
    };
    const her = tri(0, 1, 0);
    appendWear(her, ['root', 'Head', 'foot_l'], tri(50, 0, 2), ['Head', 'root']);
    expect(her.getAttribute('position').count).toBe(6);
    expect(Array.from(her.getAttribute('_part').array)).toEqual([0, 0, 0, 50, 50, 50]);
    expect([0, 3].map((i) => her.getAttribute('skinIndex').getX(i))).toEqual([1, 1]);
    expect(her.getAttribute('position').getY(3)).toBe(2);
    expect(Array.from(her.userData.allIndex as ArrayLike<number>)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(() => appendWear(tri(0, 0, 0), ['root'], tri(50, 0, 0), ['tail'])).toThrow(/tail/);
  });

  it('grows the shoes\' tint with her vertices, none on the wear\'s (a short buffer drew nothing of her)', () => {
    const tri = (part: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Array(12).fill(0), 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
      g.setAttribute('_part', new THREE.Float32BufferAttribute([part, part, part], 1));
      g.setIndex([0, 1, 2]);
      return g;
    };
    const her = tri(0);
    her.setAttribute('feetTint', new THREE.BufferAttribute(new Uint8Array([9, 9, 9, 255, 0, 0, 0, 0, 0, 0, 0, 0]), 4, true));
    appendWear(her, ['root'], tri(50), ['root']);
    const t = her.getAttribute('feetTint') as THREE.BufferAttribute;
    expect(t.count).toBe(6);
    expect(t.normalized).toBe(true);
    expect(Array.from(t.array).slice(0, 4)).toEqual([9, 9, 9, 255]);
    expect(Array.from(t.array).slice(12)).toEqual(new Array(12).fill(0));
  });

  it('teaches her material the second sampler and the cut below the ankles, the cut off at first', () => {
    const mat = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    const u = wearMaterial(mat, new THREE.Texture());
    expect(u.ankle.value).toBe(NO_CUT);
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
    expect(sh.uniforms).toMatchObject({ seasonMap: u.seasonMap, ankle: u.ankle });
    expect(sh.vertexShader).toMatch(/attribute float _part;[\s\S]*vWear = step\(50\.0, _part\)/);
    expect(sh.fragmentShader).toMatch(/texture2D\(seasonMap, vMapUv\)/);
    expect(sh.fragmentShader).not.toMatch(/#include <map_fragment>/);
    expect(mat.customProgramCacheKey()).toMatch(/\|hero-season$/);
  });

  it('keeps what her material did before it: the shoes\' shapes keep their tint over the wear (a lost tint, 2026-12-14)', () => {
    const mat = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    tintOver(mat);
    wearMaterial(mat, new THREE.Texture());
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
    expect(sh.vertexShader).toMatch(/attribute vec4 feetTint;/);
    expect(sh.vertexShader).toMatch(/vWear = step/);
    expect(sh.vertexShader.match(/attribute float _part;/g) ?? []).toHaveLength(1);
    expect(mat.customProgramCacheKey()).toMatch(/\|feetTint\|hero-season$/);
  });

  it('the umbrella leans about her hand and comes back as it was; her other parts stay', () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 2, 0, 0, 3, 0], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 3));
    geo.setAttribute('_part', new THREE.Float32BufferAttribute([1, 57], 1));
    const lean = partTilt(geo, 57, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
    const at = () => Array.from(geo.getAttribute('position').array).map((n) => +n.toFixed(3));
    lean(Math.PI / 2);
    expect(at()).toEqual([0, 2, 0, -2, 1, 0]);                // 2 m over her hand: now 2 m out to the side of it
    expect(geo.getAttribute('normal').getX(1)).toBeCloseTo(-1);
    lean(Math.PI / 2); lean(0); lean(0);                       // asked twice: not turned twice
    expect(at()).toEqual([0, 2, 0, 0, 3, 0]);
  });
});
