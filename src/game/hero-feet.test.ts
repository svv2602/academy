import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BEAT, BOOT_FLARE, BOOT_OFF, BOW_PINK, BOW_WHITE, bowColour, bowGeometry, SHAFT_SIDES, shaftGeometry, tintOver, wingGeometry } from './hero-feet';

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
  it('wraps a boot\'s shaft round her shin a little off it, never a bell at the ankle, its cuff over its top', () => {
    // a shin 4 cm across from 0.1 to 0.3 m, and a shoe's top 9 cm across at its foot
    const pts: THREE.Vector3[] = [];
    for (let y = 0.1; y <= 0.3; y += 0.02) for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t) * 0.04, y, Math.sin(t) * 0.04)); }
    for (let k = 0; k < 4; k++) { const t = (k / 4) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t) * 0.09, 0.1, Math.sin(t) * 0.09)); }
    const { shaft, cuff } = shaftGeometry(pts, 0.1, 0.25);
    const pos = shaft.getAttribute('position');
    let lo = Infinity, hi = -Infinity, rMax = 0;
    for (let i = 0; i < pos.count; i++) { lo = Math.min(lo, pos.getY(i)); hi = Math.max(hi, pos.getY(i)); rMax = Math.max(rMax, Math.hypot(pos.getX(i), pos.getZ(i))); }
    expect([lo, hi]).toEqual([expect.closeTo(0.1, 5), expect.closeTo(0.25, 5)]);
    expect(rMax).toBeGreaterThan(0.04);
    expect(rMax).toBeLessThanOrEqual((0.04 + BOOT_OFF) * BOOT_FLARE + 1e-6);
    expect(pos.count).toBe(3 * SHAFT_SIDES * 6);   // three bands of sides, two triangles each
    const c = cuff.getAttribute('position');
    let cLo = Infinity; for (let i = 0; i < c.count; i++) cLo = Math.min(cLo, c.getY(i));
    expect(cLo).toBeLessThan(0.25);
  });
});
