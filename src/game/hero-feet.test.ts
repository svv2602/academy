import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BEAT, BOW_PINK, BOW_WHITE, bowColour, bowGeometry, faceOut, footFrame, tintOver, wingGeometry } from './hero-feet';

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
  it('turns both feet\'s shapes along the foot and out, the second foot by a mirror (no turn gives one)', () => {
    const fwd = new THREE.Vector3(0.2, 0, 1).normalize(), up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
    for (const out of [right, right.clone().negate()]) {
      const { turn, mirror } = footFrame(fwd, up, out);
      const m = new THREE.Matrix4().makeRotationFromQuaternion(turn);
      if (mirror) m.multiply(new THREE.Matrix4().makeScale(1, 1, -1));
      expect(new THREE.Vector3(1, 0, 0).applyMatrix4(m).distanceTo(fwd)).toBeLessThan(1e-6);
      expect(new THREE.Vector3(0, 1, 0).applyMatrix4(m).distanceTo(up)).toBeLessThan(1e-6);
      expect(new THREE.Vector3(0, 0, 1).applyMatrix4(m).distanceTo(out)).toBeLessThan(1e-6);
      expect(mirror).toBe(out !== right);
    }
  });
  it('a mirrored shape still faces out: each triangle\'s winding agrees with its normals', () => {
    const g = faceOut(wingGeometry(0.1).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1)));
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    let agree = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const face = b.sub(a).cross(c.sub(a)), mean = new THREE.Vector3().fromBufferAttribute(n, i).add(new THREE.Vector3().fromBufferAttribute(n, i + 1)).add(new THREE.Vector3().fromBufferAttribute(n, i + 2));
      if (face.dot(mean) > 0) agree++;
    }
    expect(agree).toBe(p.count / 3);
  });
});
