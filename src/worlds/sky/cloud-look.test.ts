/** The clouds of the islands stay under the bloom's threshold in every season and at any hour (./cloud-look.ts). */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { phaseOf } from '../../game/daytime';
import { CLOUD_KNEE, PUFF_TRIANGLES, deckColour, deckMaterial, puffColour, puffGeometry, puffMaterial } from './cloud-look';
import { dressSkyWinter } from './winter-look';

const BLOOM = 0.9;   // src/core/renderer.ts
/** The light a cloud may come to before the patch: from the dark of a night to far over white. */
const LIT: readonly (readonly [number, number, number])[] = [[0.1, 0.12, 0.2], [0.75, 0.74, 0.7], [0.95, 0.98, 1.05], [1.4, 1.2, 1], [2.5, 2.5, 2.8]];
const shaderOf = (m: THREE.Material) => {
  const sh = { uniforms: {}, fragmentShader: 'void main() {\n#include <opaque_fragment>\n}', vertexShader: '' };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return sh.fragmentShader;
};

describe('the clouds under the threshold', () => {
  it('bridge and puffs, at every hour of the day, the evening and the night', () => {
    expect(CLOUD_KNEE.top).toBeLessThan(BLOOM);
    for (let hour = 0; hour < 24; hour += 0.5) {
      const { dusk, night } = phaseOf(hour);
      for (const lit of LIT) {
        for (const c of deckColour(lit, dusk, night)) expect(c, `deck ${hour}`).toBeLessThanOrEqual(CLOUD_KNEE.top);
        for (const k of [0, 0.5, 1]) for (const c of puffColour(lit, k, dusk, night)) expect(c, `puff ${hour}`).toBeLessThanOrEqual(CLOUD_KNEE.top);
      }
    }
    // a light under the bend is as it was, and a top is lighter than an underside
    expect(deckColour([0.5, 0.4, 0.3], 1, 0)).toEqual([0.5, 0.4, 0.3]);
    expect(puffColour([0.3, 0.35, 0.5], 1, 0, 0)[0]).toBeGreaterThan(puffColour([0.3, 0.35, 0.5], 0, 0, 0)[0]);
  });

  it('in the winter too, whose copies of the materials keep the patch, each once', () => {
    const scene = new THREE.Scene(), paint = deckMaterial(new THREE.MeshStandardMaterial());
    const deck = new THREE.Mesh(new THREE.BoxGeometry(), paint); deck.name = 'cloud-bridges';
    const puffs = new THREE.Mesh(puffGeometry(), puffMaterial(new THREE.MeshStandardMaterial({ flatShading: true }))); puffs.name = 'cloud-puffs';
    scene.add(deck, puffs);
    const check = () => {
      for (const m of [deck.material, puffs.material]) expect(shaderOf(m as THREE.Material).match(/uniform float uCloudDusk;/g)).toHaveLength(1);
      expect((puffs.material as THREE.MeshStandardMaterial).flatShading).toBe(false);
    };
    check();
    dressSkyWinter(scene, () => false);
    expect(deck.material).not.toBe(paint);
    check();
  });

  it('a heap has its triangles within the budget of the sea, and is light on top and shaded at the foot', () => {
    const geo = puffGeometry(), pos = geo.getAttribute('position'), light = geo.getAttribute('puffLight');
    expect(geo.index!.count / 3).toBeLessThanOrEqual(PUFF_TRIANGLES);
    expect((PUFF_TRIANGLES - 80) * 60).toBeLessThanOrEqual(20000);
    let top = 0, foot = 0;
    for (let i = 1; i < pos.count; i++) { if (pos.getY(i) > pos.getY(top)) top = i; if (pos.getY(i) < pos.getY(foot)) foot = i; }
    expect(light.getX(top)).toBeGreaterThan(0.9);
    expect(light.getX(foot)).toBeLessThan(0.1);
  });
});
