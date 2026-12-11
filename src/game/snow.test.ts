import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { uSnow } from './season';
import { FLOWER_FROST, coverScene, snowCover, snowState, snowless } from './snow';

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
});
