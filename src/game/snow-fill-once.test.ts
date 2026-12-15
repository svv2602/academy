/**
 * A winter ground gets both patches on one material: the snow of things (./snow.ts snowCover) and the clouds' shadow with the
 * snow's fill light (./cloud-shade.ts). `uSnowFill` is declared by both, and a shader that declares it twice does not compile
 * (the sea, the Sweet Land and the sky in winter, 2026-12-15): it stands once after the preprocessor, in either order.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cloudShade } from './cloud-shade';
import { snowCover } from './snow';

type Sh = THREE.WebGLProgramParametersWithUniforms;
const compile = (m: THREE.Material): Sh => {
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as Sh;
  m.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
  return sh;
};
/** What a GLSL preprocessor keeps of `#ifndef X / #define X ... #endif` blocks (the only conditionals these declarations use). */
const preprocess = (src: string): string => {
  const defined = new Set<string>(), out: string[] = [], skip: boolean[] = [];
  for (const line of src.split('\n')) {
    const t = line.trim();
    const m = /^#ifndef\s+(\w+)/.exec(t);
    if (m) { skip.push(defined.has(m[1])); continue; }
    if (/^#ifdef|^#if\b/.test(t)) { skip.push(true); continue; }
    if (/^#endif/.test(t)) { skip.pop(); continue; }
    if (skip.some(Boolean)) continue;
    const d = /^#define\s+(\w+)/.exec(t);
    if (d) defined.add(d[1]);
    out.push(line);
  }
  return out.join('\n');
};
const declared = (src: string): number => (preprocess(src).match(/uniform\s+vec3\s+uSnowFill\s*;/g) ?? []).length;

describe('uSnowFill in a winter ground shader', () => {
  it('is declared once when snow and the clouds both patch one material, in either order', () => {
    const a = new THREE.MeshStandardMaterial(); snowCover(a); cloudShade(a);
    const b = new THREE.MeshStandardMaterial(); cloudShade(b); snowCover(b);
    expect(declared(compile(a).fragmentShader)).toBe(1);
    expect(declared(compile(b).fragmentShader)).toBe(1);
  });
  it('is declared once also with one patch alone', () => {
    const a = new THREE.MeshStandardMaterial(); snowCover(a);
    const b = new THREE.MeshStandardMaterial(); cloudShade(b);
    expect(declared(compile(a).fragmentShader)).toBe(1);
    expect(declared(compile(b).fragmentShader)).toBe(1);
  });
});
