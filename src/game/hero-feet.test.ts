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

/** A small skinned heroine: a body part (0), a dress (10) and a dress (11), the feet's vertices on foot_l/ball_l and foot_r/ball_r. */
function littleHeroine() {
  const mk = (n: string, x: number, y: number, z: number) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); return b; };
  const root = mk('root', 0, 0, 0), fl = mk('foot_l', -0.1, 0.05, 0), bl = mk('ball_l', -0.1, 0.02, 0.1), fr = mk('foot_r', 0.1, 0.05, 0), br = mk('ball_r', 0.1, 0.02, 0.1);
  root.add(fl, fr); fl.add(bl); fr.add(br);
  const pos: number[] = [], skin: number[] = [], w: number[] = [], part: number[] = [];
  const vert = (x: number, y: number, z: number, bone: number, p: number) => { pos.push(x, y, z); skin.push(bone, 0, 0, 0); w.push(1, 0, 0, 0); part.push(p); };
  for (const [bone, x] of [[1, -0.1], [3, 0.1]] as const) for (let i = 0; i < 12; i++) vert(x + (i % 3) * 0.02, 0.02 + (i % 4) * 0.01, (i % 5) * 0.03, bone, 0);
  const tri = (p: number, y: number) => { const at = pos.length / 3; vert(0, y, 0, 0, p); vert(0.1, y, 0, 0, p); vert(0, y, 0.1, 0, p); return [at, at + 1, at + 2]; };
  const index = [...tri(0, 1), ...tri(10, 0.5), ...tri(11, 0.5)];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map(() => 0.5), 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
  g.setAttribute('_part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial());
  const bones = [root, fl, bl, fr, br];
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.updateMatrixWorld(true);
  return { mesh, bones: Object.fromEntries(bones.map((b) => [b.name, b])) as Record<string, THREE.Object3D> };
}

describe('the shapes on her shoes stay through a change of her clothes (2026-12-15: bows and wings lost after a new dress)', () => {
  it('every pair, after a dress, a hairdo, a season thing and back: the shapes\' triangles are in the index', async () => {
    const { createFeet } = await import('./hero-feet');
    const { showParts } = await import('./hero');
    const { mesh, bones } = littleHeroine();
    showParts(mesh.geometry, [0, 10]);                   // the whole index is kept before the shapes come, as in buildHero
    const feet = createFeet(mesh, bones);
    const count = mesh.geometry.getAttribute('position').count, own = (mesh.geometry.userData.allIndex as ArrayLike<number>);
    expect(Array.from(own).filter((i) => i >= 42).length, 'the whole index has the shapes').toBeGreaterThan(0);
    const shapes = () => Array.from(mesh.geometry.index!.array).filter((i) => i >= 42).length;
    const before = shapes();
    expect(before).toBeGreaterThan(0);
    for (const parts of [[0, 11], [0, 10], [0, 10, 30], [0, 11, 50], [0, 10]]) {
      showParts(mesh.geometry, parts);
      expect(shapes(), `after ${parts}`).toBe(before);
    }
    for (const shoes of ['bow', 'winged', 'plain'] as const) {
      feet.set(shoes as never, null, false);
      showParts(mesh.geometry, [0, 11]);
      expect(shapes(), shoes).toBe(before);
    }
    expect(count).toBeGreaterThan(42);
  });
});
