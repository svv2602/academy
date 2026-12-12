import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { uSeason, uSnow, uSnowTint } from './season';
import { FLOWER_FROST, coverScene, markLeafCards, markLeafy, snowCover, snowState, snowless } from './snow';

const compile = (m: THREE.Material) => {
  const sh = {
    uniforms: {} as Record<string, unknown>,
    vertexShader: 'void main(){\n#include <defaultnormal_vertex>\n#include <project_vertex>\n}',
    fragmentShader: 'void main(){\n#include <color_fragment>\n}',
  };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
  return sh;
};

describe('the snow on the things of a world in its winter (WORLD-31)', () => {
  it('chains into the material\'s own shader, with a key of its own, and reads the snow of the world entered', () => {
    const m = new THREE.MeshStandardMaterial();
    let own = 0;
    m.onBeforeCompile = () => { own++; };
    const key = m.customProgramCacheKey();
    snowCover(m);
    const sh = compile(m);
    expect(own).toBe(1);
    expect(sh.uniforms.uSnow).toBe(uSnow);
    expect(sh.vertexShader).toContain('vSnowN = ');
    expect(sh.vertexShader).toContain('vSnowW = ');
    expect(sh.fragmentShader).toContain('if (uSnow > 0.5)');
    expect(sh.fragmentShader).toContain('#include <color_fragment>');
    expect(m.customProgramCacheKey()).toBe(`${key}|snow1`);
  });

  it('a flower takes a frost only: its share is in the shader and in the key', () => {
    const m = snowCover(new THREE.MeshStandardMaterial(), FLOWER_FROST);
    expect(compile(m).fragmentShader).toContain(`up * ${FLOWER_FROST.toFixed(2)}`);
    expect(m.customProgramCacheKey()).toMatch(/\|snow0\.22$/);
  });

  it('a hundred things of one material: one material covered, no new material or geometry', () => {
    const root = new THREE.Group(), m = new THREE.MeshStandardMaterial(), geo = new THREE.BoxGeometry();
    for (let i = 0; i < 100; i++) root.add(new THREE.Mesh(geo, m));
    const before = snowState.count;
    expect(coverScene(root)).toBe(1);
    expect(coverScene(root)).toBe(0);
    expect(snowState.count).toBe(before + 1);
    const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>();
    root.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { mats.add(x.material as THREE.Material); geos.add(x.geometry); } });
    expect([mats.size, geos.size]).toEqual([1, 1]);
  });

  it('never on a character, a glow, the water, what is marked, what is skipped or hung under a bone', () => {
    const plain = () => new THREE.MeshStandardMaterial();
    const geo = new THREE.BoxGeometry();
    const skinned = new THREE.SkinnedMesh(geo, plain());
    expect(snowless(skinned, skinned.material as THREE.Material)).toBe(true);
    expect(snowless(new THREE.Mesh(geo), new THREE.MeshBasicMaterial())).toBe(true);
    expect(snowless(new THREE.Mesh(geo), new THREE.MeshStandardMaterial({ transparent: true }))).toBe(true);
    expect(snowless(new THREE.Mesh(geo), new THREE.MeshStandardMaterial({ emissive: '#ffffff', emissiveIntensity: 1 }))).toBe(true);
    const lamp = plain(); lamp.userData.daytimeLamp = true;
    expect(snowless(new THREE.Mesh(geo), lamp)).toBe(true);
    expect(snowless(new THREE.Mesh(geo), plain())).toBe(false);

    const root = new THREE.Group(), shared = plain();
    const hero = new THREE.Group(); hero.add(new THREE.Mesh(geo, shared));   // her dress of a cloth a house shares
    const bone = new THREE.Bone(); bone.add(new THREE.Mesh(geo, plain()));     // a crown on a resident's bone
    const marked = new THREE.Mesh(geo, plain()); marked.userData.noSnow = true;
    const red = new THREE.Mesh(geo, plain()), pink = new THREE.Mesh(geo, red.material); red.userData.snowK = 0;
    const house = new THREE.Mesh(geo, shared), roof = new THREE.Mesh(geo, plain());
    root.add(hero, bone, marked, red, pink, house, roof);
    expect(coverScene(root, (o) => o === hero)).toBe(1);
    expect(roof.material.customProgramCacheKey()).toMatch(/\|snow1$/);
    for (const m of [shared, marked.material, red.material, (bone.children[0] as THREE.Mesh).material])
      expect((m as THREE.Material).customProgramCacheKey()).not.toMatch(/snow/);
  });

  it('reads the season and the colour of the place\'s snow; a thing not leafy has no spring and no autumn', () => {
    const sh = compile(snowCover(new THREE.MeshStandardMaterial()));
    expect([sh.uniforms.uSeason, sh.uniforms.uSnowTint]).toEqual([uSeason, uSnowTint]);
    expect(sh.fragmentShader).toContain('mix(diffuseColor.rgb, uSnowTint, up * 1.00)');
    expect(sh.fragmentShader).not.toContain('uSeason > 1.5');
  });

  it('the leaves: marked by the names of a tree\'s materials, never a roof or a dress; their key and their shader', () => {
    const geo = new THREE.BoxGeometry();
    const named = (n: string) => { const m = new THREE.MeshStandardMaterial(); m.name = n; return m; };
    const tree = new THREE.Group(), leaves = named('Leaves'), dark = named('DarkGreen'), trunk = named('Wood');
    tree.add(new THREE.Mesh(geo, leaves), new THREE.Mesh(geo, dark), new THREE.Mesh(geo, trunk));
    const roof = new THREE.Mesh(geo, named('Green')), dress = new THREE.SkinnedMesh(geo, named('Green'));
    const fern = new THREE.Mesh(geo, named('Fern')); fern.userData.leafK = 0.5;
    expect(markLeafy(tree)).toBe(2);
    expect(markLeafy(tree)).toBe(0);
    const root = new THREE.Group(); root.add(tree, roof, dress, fern);
    coverScene(root);
    expect(leaves.customProgramCacheKey()).toMatch(/\|snow1\|leaf1$/);
    expect(trunk.customProgramCacheKey()).toMatch(/\|snow1$/);
    expect(roof.material.customProgramCacheKey()).toMatch(/\|snow1$/);
    expect((dress.material as THREE.Material).customProgramCacheKey()).not.toMatch(/snow|leaf/);
    expect(fern.material.customProgramCacheKey()).toMatch(/\|leaf0\.5$/);
    const f = compile(leaves).fragmentShader;
    expect(f).toContain('else if (uSeason > 1.5)');
    // the spring below 2.5, the autumn below 3.5, the summer of a place made for it (4) after them
    expect(f.indexOf('uSeason < 2.5')).toBeLessThan(f.indexOf('uSeason < 3.5'));
    expect(f).toContain('the summer of a place made for it');
    // only the green of its colour changes: a trunk in the same texture stays a trunk
    expect(f).toContain('float green = smoothstep(0.0, 0.05, lc.g - max(lc.r, lc.b));');
    const all = new THREE.Group(); all.add(new THREE.Mesh(geo, named('Bush')));
    expect(markLeafy(all, true)).toBe(1);
  });

  it('the leaf cards of instanced trees: the parts cut out by alpha, not their trunk', () => {
    const geo = new THREE.BoxGeometry();
    const card = new THREE.MeshStandardMaterial({ alphaTest: 0.5 }), bark = new THREE.MeshStandardMaterial();
    const cells = [{ mesh: new THREE.Mesh(geo, card) }, { mesh: new THREE.Mesh(geo, bark) }, { mesh: new THREE.Mesh(geo, card) }];
    expect(markLeafCards(cells)).toBe(1);
    expect([card.userData.leafy, bark.userData.leafy]).toEqual([true, undefined]);
  });
});
