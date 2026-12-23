import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { oneSkin, type Rig } from './assets';

/** A model of `colors.length` triangles on one bone, a material each, as src/core/assets.ts `rig` gives it (a skeleton of its own per mesh). */
function model(colors: string[], extra: (m: THREE.SkinnedMesh, i: number) => void = () => {}): Rig {
  const bone = new THREE.Bone(), body = new THREE.Group();
  body.add(bone);
  colors.forEach((c, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([i, 0, 0, i + 1, 0, 0, i, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(12).fill(0), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
    g.setIndex([0, 1, 2]);
    const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    m.castShadow = true; m.scale.setScalar(100);
    m.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
    extra(m, i);
    body.add(m);
  });
  return { root: new THREE.Group().add(body), model: body, clips: new Map() };
}
const meshes = (r: Rig) => { const out: THREE.SkinnedMesh[] = []; r.model.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.SkinnedMesh); }); return out; };

describe('oneSkin: the parts of a model on one skeleton drawn as one', () => {
  it('one mesh of all the triangles, each vertex of the colour its material had, on the same bones and at the same scale', () => {
    const r = oneSkin(model(['#ff0000', '#00ff00', '#0000ff'])), [one, ...rest] = meshes(r);
    expect(rest).toEqual([]);
    expect(one.geometry.index!.count).toBe(9);
    const c = one.geometry.getAttribute('color');
    expect([0, 3, 6].map((i) => [c.getX(i), c.getY(i), c.getZ(i)])).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    expect(one.material).toMatchObject({ vertexColors: true, roughness: 0.75 });
    expect([one.scale.x, one.castShadow, one.frustumCulled, one.skeleton.bones.length]).toEqual([100, true, false, 1]);
  });

  it('the colours the file has in its vertices stay, times the material', () => {
    const [one] = meshes(oneSkin(model(['#ffffff', '#ffffff'], (m) => {
      m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(9).fill(0.5), 3));
      (m.material as THREE.MeshStandardMaterial).vertexColors = true;
    })));
    expect(one.geometry.getAttribute('color').getX(4)).toBeCloseTo(0.5, 6);
  });

  it('a model with a picture, a clear part or one mesh is left as it is', () => {
    expect(meshes(oneSkin(model(['#fff', '#fff'], (m, i) => { if (i) (m.material as THREE.MeshStandardMaterial).map = new THREE.Texture(); })))).toHaveLength(2);
    expect(meshes(oneSkin(model(['#fff', '#fff'], (m, i) => { if (i) (m.material as THREE.MeshStandardMaterial).transparent = true; })))).toHaveLength(2);
    expect(meshes(oneSkin(model(['#fff'])))).toHaveLength(1);
  });
});
