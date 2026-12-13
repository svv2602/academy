import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SEA_GLINT, SEA_HAZE, SEA_KEY, SEA_SHARES, SEA_TOP, SUN_OFFSET, cloudSeaMaterial } from './cloud-sea';

/** The shaders three.js would compile the material with, after its own hook. */
function compiled(m: THREE.Material) {
  const lib = THREE.ShaderLib.basic;
  const sh = { uniforms: THREE.UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  m.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
  return sh;
}

describe('the sea of clouds', () => {
  it('stays one opaque unlit material of the floor\'s colour, which the magic and the haze still reach', () => {
    const m = cloudSeaMaterial('#c9d9ee');
    expect(m).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(m.transparent).toBe(false);
    expect(m.fog).toBe(true);
    expect(m.color.getHexString()).toBe('c9d9ee');
    expect(m.customProgramCacheKey()).toBe(SEA_KEY);
  });

  it('lays its pattern on the colour, a share again over the haze, the glints after it - every channel under the bloom', () => {
    const sh = compiled(cloudSeaMaterial('#c9d9ee'));
    expect(sh.vertexShader).toContain('vSeaW = (modelMatrix');
    // the pattern after the colour, its share over the haze after the fog; both held under SEA_TOP
    const f = sh.fragmentShader;
    expect(f.indexOf('diffuseColor.rgb = min(diffuseColor.rgb * seaK')).toBeGreaterThan(f.indexOf('#include <color_fragment>'));
    expect(f.indexOf('gl_FragColor.rgb = min(gl_FragColor.rgb * mix(vec3(1.0), seaK')).toBeGreaterThan(f.indexOf('#include <fog_fragment>'));
    expect(f.match(new RegExp(`vec3\\(${SEA_TOP.toFixed(3)}\\)`, 'g'))).toHaveLength(2);
    expect(SEA_TOP).toBeLessThan(0.9);
    // the glints only above the lowest tier, dimmer at night
    expect(f).toContain('if (uTier > 0.5)');
    expect(f).toContain('1.0 - 0.7 * uNight');
    expect(Object.keys(sh.uniforms)).toEqual(expect.arrayContaining(['uTime', 'uTier', 'uNight', 'uSeaSun']));
  });

  it('darkens the troughs and the shade a little, lifts the crests a little, and glints faintly', () => {
    for (const k of [...SEA_SHARES.trough, ...SEA_SHARES.shade]) expect(k).toBeGreaterThanOrEqual(0.7);
    expect(SEA_SHARES.crest).toBeLessThanOrEqual(1.15);
    expect(SEA_HAZE).toBeLessThanOrEqual(0.6);
    expect(SEA_GLINT.way + SEA_GLINT.sparkle).toBeLessThan(0.3);
  });

  it('its glints lie on the way to the islands\' sun', () => {
    const sh = compiled(cloudSeaMaterial('#c9d9ee'));
    const way = (sh.uniforms.uSeaSun as { value: THREE.Vector2 }).value;
    expect(way.x).toBeCloseTo(SUN_OFFSET.x / Math.hypot(SUN_OFFSET.x, SUN_OFFSET.z));
    expect(way.y).toBeCloseTo(SUN_OFFSET.z / Math.hypot(SUN_OFFSET.x, SUN_OFFSET.z));
  });
});
