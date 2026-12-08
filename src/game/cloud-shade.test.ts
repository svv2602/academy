/**
 * The shadows of clouds on the ground (./cloud-shade.ts): the patches go into the ground's own shader of each world with
 * a sky over its ground, after the first world's pond light (not over it), with names of their own, off on q0 and weaker
 * in the evening; the lever sets every material at once.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { uTier, uTime } from '../core/materials';
import { CLOUD_ANCHOR, CLOUD_SHADE, cloudShade, cloudShadeState, uCloudOn } from './cloud-shade';
import { uDusk, uNight } from './daytime';
import { bedLight } from '../worlds/fairy/terrain';

type Sh = THREE.WebGLProgramParametersWithUniforms;
const compile = (m: THREE.Material): Sh => {
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as Sh;
  m.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
  return sh;
};

describe('the patches in the ground\'s shader', () => {
  it('three\'s standard shader has the anchors the patches need', () => {
    expect(THREE.ShaderLib.standard.fragmentShader).toContain(CLOUD_ANCHOR);
    expect(THREE.ShaderLib.standard.vertexShader).toContain('#include <begin_vertex>');
  });

  it('after the lights are summed: the direct light only, off on q0, weaker in the evening, none at night; the game\'s time, tier and evening bound', () => {
    const sh = compile(cloudShade(new THREE.MeshStandardMaterial()));
    const after = sh.fragmentShader.slice(sh.fragmentShader.indexOf(CLOUD_ANCHOR));
    expect(after).toMatch(/reflectedLight\.directDiffuse \*= 1\.0 - ck;/);
    expect(after).not.toMatch(/indirectDiffuse \*=/);
    expect(after).toContain('uCloudTier > 0.5 && uCloudOn > 0.5');
    expect(after).toContain('(1.0 - 0.6 * uCloudDusk) * (1.0 - uCloudNight)');
    expect(sh.vertexShader).toContain('vCloudW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const u = sh.uniforms as Record<string, { value: unknown }>;
    expect(u.uCloudTime).toBe(uTime);
    expect(u.uCloudTier).toBe(uTier);
    expect(u.uCloudDusk).toBe(uDusk);
    expect(u.uCloudNight).toBe(uNight);
    expect(u.uCloudOn).toBe(uCloudOn);
    expect(u.uCloudK.value).toBe(CLOUD_SHADE.strength);
    expect(u.uCloudSize.value).toBe(CLOUD_SHADE.size);
  });

  it('the first world\'s pond light stays: both pieces in one shader, uTime declared once, a key of its own', () => {
    const plain = cloudShade(new THREE.MeshStandardMaterial());
    const m = cloudShade(bedLight(new THREE.MeshStandardMaterial()));
    const sh = compile(m);
    expect(sh.fragmentShader).toContain('vBedW');                     // the pond's caustics
    expect(sh.fragmentShader).toContain('reflectedLight.directDiffuse *= 1.0 - ck;');
    expect(sh.fragmentShader.match(/uniform float uTime\b/g)?.length).toBe(1);
    expect(m.customProgramCacheKey()).toBe('fairy-ground|bed-light|cloud-shade');
    expect(plain.customProgramCacheKey()).not.toBe(m.customProgramCacheKey());
    expect(plain.customProgramCacheKey()).toMatch(/\|cloud-shade$/);
  });

  it('a world\'s own numbers; the lever sets every material, null gives each its own back; on and off', () => {
    const a = compile(cloudShade(new THREE.MeshStandardMaterial(), { strength: 0.15, size: 40, wind: [0, 1] })).uniforms as Record<string, { value: unknown }>;
    const b = compile(cloudShade(new THREE.MeshStandardMaterial())).uniforms as Record<string, { value: unknown }>;
    expect(a.uCloudK.value).toBe(0.15);
    expect(a.uCloudWind.value).toEqual([0, 1]);
    cloudShadeState.strength(0.3);
    expect([a.uCloudK.value, b.uCloudK.value]).toEqual([0.3, 0.3]);
    cloudShadeState.strength(null);
    expect([a.uCloudK.value, b.uCloudK.value]).toEqual([0.15, CLOUD_SHADE.strength]);
    cloudShadeState.on = false; expect(uCloudOn.value).toBe(0);
    cloudShadeState.on = true; expect(uCloudOn.value).toBe(1);
  });
});

describe('the worlds', () => {
  const src = import.meta.glob(['../worlds/*/terrain.ts', '../worlds/hub/ground-look.ts', '../worlds/glade/look.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  it('the ground of every world under a sky has the patches; the sea (under the water) has not', () => {
    for (const f of ['fairy/terrain.ts', 'forest/terrain.ts', 'sweet/terrain.ts', 'sky/terrain.ts', 'hub/ground-look.ts', 'glade/look.ts']) {
      expect(src[`../worlds/${f}`], f).toMatch(/cloudShade\(/);
    }
    expect(src['../worlds/sea/terrain.ts']).not.toMatch(/cloudShade\(/);
  });
});
