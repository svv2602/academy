/**
 * The winter evening at q2 (2026-12-22): the snow's fill on top of the light went over the bloom's threshold, and the hub's
 * meadow was 60 % white, the forest 18 %; the drifts of the first world and of the forest glowed at any hour. A lit snow
 * with a fill is held under the threshold, and a drift's own white is well under it.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { uTier } from '../core/materials';
import { buildWinterPack as fairyPack } from '../worlds/fairy/winter-pack';
import { buildWinterPack as forestPack } from '../worlds/forest/winter-pack';
import { cloudShade } from './cloud-shade';
import { SNOW_BLOOM_CAP } from './season';
import { snowCover } from './snow';

const threshold = Number(/new UnrealBloomPass\([^;]*,\s*([\d.]+)\)\);/.exec(readFileSync(new URL('../core/renderer.ts', import.meta.url), 'utf8'))![1]);

type Sh = THREE.WebGLProgramParametersWithUniforms;
const compile = (m: THREE.Material): Sh => {
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as Sh;
  m.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
  return sh;
};
/** The brightest vertex colour of a mesh (linear luminance). */
const brightest = (mesh: THREE.Mesh): number => {
  const c = mesh.geometry.getAttribute('color');
  let max = 0;
  for (let i = 0; i < c.count; i++) max = Math.max(max, 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i));
  return max;
};

describe('the snow stays under the bloom', () => {
  it('the cap of a lit snow is under the threshold of the bloom', () => {
    expect(threshold).toBeGreaterThan(0.5);
    expect(SNOW_BLOOM_CAP).toBeLessThan(threshold);
  });
  it('the snow of things and of the ground is held under the cap before it is written out, at the game\'s tier', () => {
    for (const patch of [snowCover, cloudShade]) {
      const sh = compile(patch(new THREE.MeshStandardMaterial()));
      const at = sh.fragmentShader.indexOf('outgoingLight = snowUnderBloom(');
      expect(at).toBeGreaterThan(0);
      expect(at).toBeLessThan(sh.fragmentShader.indexOf('#include <opaque_fragment>'));
      expect(sh.uniforms.uSnowTier).toBe(uTier);
    }
  });
  it('the drifts of the first world and of the forest are no brighter than the light leaves room for', () => {
    const flat = () => 0, at = { x: 0, z: 0, facing: 0 };
    const fairy = fairyPack(new THREE.Scene(), { groundY: flat, snowman: at });
    const forest = forestPack(new THREE.Scene(), { groundY: flat, center: at, clear: [], nuts: null });
    for (const mesh of [fairy, forest]) expect(brightest(mesh)).toBeLessThan(0.8);
  });
});
