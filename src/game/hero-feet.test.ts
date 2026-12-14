import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BEAT, BOW_PINK, BOW_WHITE, bowColour, bowGeometry, tintOver, wingGeometry } from './hero-feet';

const tris = (g: { getAttribute(n: string): { count: number } }) => g.getAttribute('position').count / 3;

describe('the shapes on her shoes (step 1г of the wardrobe)', () => {
  it('the bow: pink on the white shoes and on a white-ish colour, white on a coloured pair', () => {
    expect(bowColour(null)).toBe(BOW_PINK);
    expect(bowColour('#ffffff')).toBe(BOW_PINK);
    expect(bowColour('#ff5a5f')).toBe(BOW_WHITE);
    expect(bowColour('#5cc8ff')).toBe(BOW_WHITE);
  });
  it('small: a bow and a pair of wings within 100 triangles each, about the size asked', () => {
    for (const g of [bowGeometry(0.06), wingGeometry(0.09)]) {
      expect(tris(g)).toBeLessThanOrEqual(100);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)).toBeLessThan(0.12);
    }
  });
  it('the wings beat faster in the air than on the ground', () => {
    expect(BEAT.air).toBeGreaterThan(BEAT.ground * 3);
    expect(BEAT.swing).toBeLessThan(0.6);
  });
  it('her material puts the shapes\' colour over its texture, keeping its own patch first', () => {
    const m = new THREE.MeshStandardMaterial(), seen: string[] = [];
    m.onBeforeCompile = () => { seen.push('own'); };
    tintOver(m);
    const sh = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer);
    expect(seen).toEqual(['own']);
    expect(sh.vertexShader).toContain('vFeetTint = feetTint;');
    expect(sh.fragmentShader).toContain('mix(diffuseColor.rgb, vFeetTint.rgb, vFeetTint.a)');
    expect(m.customProgramCacheKey()).toContain('feetTint');
  });
  it('raises the wings back and up from the hinge, none of a feather under it', () => {
    const pos = wingGeometry(0.1).getAttribute('position');
    let up = 0, back = 0;
    for (let i = 0; i < pos.count; i++) { up += pos.getY(i); back += pos.getX(i); }
    expect(up / pos.count).toBeGreaterThan(0.02);
    expect(back / pos.count).toBeLessThan(0);
  });
});
