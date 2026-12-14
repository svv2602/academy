import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { propMaterial } from '../core/materials';
import { thinLight } from './thin-light';

const compile = (m: THREE.Material) => {
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(sh as never, null as never);
  return sh;
};

describe('the light through a thin leaf', () => {
  it('is added after the lights, over what already patched the shader, with a program of its own', () => {
    const m = propMaterial(0.01), was = m.customProgramCacheKey();
    thinLight(m);
    const sh = compile(m);
    expect(sh.fragmentShader).toContain('reflectedLight.directDiffuse += min(diffuseColor.rgb');
    expect(sh.fragmentShader.indexOf('thBack')).toBeGreaterThan(sh.fragmentShader.indexOf('#include <lights_fragment_end>'));
    expect(sh.vertexShader).toContain('uSway'); // the sway of the wind stays
    expect(m.customProgramCacheKey()).toBe(`${was}|thin`);
  });
  it('is put once, however often it is asked for', () => {
    const m = propMaterial();
    thinLight(m); thinLight(m);
    expect(compile(m).fragmentShader.split('float thBack').length - 1).toBe(1);
    expect(m.customProgramCacheKey().split('|thin').length - 1).toBe(1);
  });
});
