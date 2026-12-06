import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GUESTS, GUEST_POSES, MOUTH, makeGuest, type GuestPose } from './guests';

const meshes = (o: THREE.Object3D) => { const out: THREE.Mesh[] = []; o.traverse((x) => { if ((x as THREE.Mesh).isMesh) out.push(x as THREE.Mesh); }); return out; };
const frame = (o: THREE.Object3D) => { o.updateMatrixWorld(true); return meshes(o).map((m) => m.matrixWorld.toArray().map((v) => +v.toFixed(5))); };
const box = (o: THREE.Object3D) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };

describe('the guests of the glade', () => {
  it.each(GUESTS)('%s: two or three draw calls on one material, two shadows at most, the feet at 0, facing +z', (id) => {
    const g = makeGuest(id), ms = meshes(g.root);
    expect(ms.length).toBeGreaterThanOrEqual(2);
    expect(ms.length).toBeLessThanOrEqual(3);
    expect(new Set(ms.map((m) => m.material)).size).toBe(1);
    expect(ms.filter((m) => m.castShadow).length).toBeLessThanOrEqual(2);
    const b = box(g.root);
    expect(b.min.y).toBeGreaterThan(-0.04);
    expect(b.min.y).toBeLessThan(0.06);
    expect(b.max.y).toBeGreaterThan(0.25);       // a little one, but seen beside her (about 1.1 m)
    expect(b.max.y).toBeLessThan(0.9);
    // the head (or the horns) at the front: more of it on +z than on -z
    const front = g.root.getObjectByName(id === 'snail' ? 'horns' : 'head')!;
    expect(front.position.z).toBeGreaterThan(0);
    g.dispose();
  });
  it.each(GUESTS)('%s: every pose is a frame of t alone, the root never moved; the poses differ', (id) => {
    const a = makeGuest(id), b = makeGuest(id);
    for (const p of GUEST_POSES) for (const t of [0, 0.37, 1.9, 12.25]) {
      b.pose('walk', 5); b.pose(p, t); a.pose(p, t);
      expect(frame(b.root)).toEqual(frame(a.root));
      expect(a.root.position.toArray()).toEqual([0, 0, 0]);
    }
    const seen = (p: GuestPose) => [0.2, 0.45, 0.7, 1.1].map((t) => { a.pose(p, t); return JSON.stringify(frame(a.root)); }).join();
    expect(seen('stand')).not.toBe(seen('walk'));                     // it lives, and walking is not standing
    if (id === 'snail') expect(seen('hop')).toBe(seen('stand'));       // a snail does not hop
    else expect(seen('hop')).not.toBe(seen('stand'));
    for (const p of ['eat', 'joy'] as const) { expect(seen(p)).not.toBe(seen('stand')); expect(seen(p)).not.toBe(seen('walk')); }
    expect(seen('eat')).not.toBe(seen('joy'));
    // eating, the nose goes down: the head (the horns) turned forward and down at some moment of the cycle
    const front = a.root.getObjectByName(id === 'snail' ? 'horns' : 'head')!;
    expect([0, 0.25, 0.5, 0.75].some((t) => { a.pose('eat', t); return front.rotation.x + (front.parent as THREE.Object3D).rotation.x > 0.3; })).toBe(true);
    a.dispose(); b.dispose();
  });
  it.each(GUESTS)('%s: the mouth at the front of the head, inside the shape at rest', (id) => {
    const g = makeGuest(id), b = box(g.root), [x, y, z] = MOUTH[id];
    expect(x).toBe(0);
    expect(y).toBeGreaterThan(b.min.y); expect(y).toBeLessThan(b.max.y);
    expect(z).toBeGreaterThan(0); expect(z).toBeLessThan(b.max.z + 0.02); expect(z).toBeGreaterThan(b.max.z - 0.12);
    g.dispose();
  });
  it('a hundred guests share the one material; dispose frees each geometry and takes the guest out', () => {
    const scene = new THREE.Scene(), made = Array.from({ length: 100 }, (_, i) => makeGuest(GUESTS[i % 4]));
    for (const g of made) scene.add(g.root);
    expect(new Set(made.flatMap((g) => meshes(g.root).map((m) => m.material))).size).toBe(1);
    const freed: THREE.BufferGeometry[] = [];
    for (const m of meshes(made[0].root)) m.geometry.addEventListener('dispose', () => freed.push(m.geometry));
    const n = meshes(made[0].root).length;
    made[0].dispose();
    expect(freed).toHaveLength(n);
    expect(made[0].root.parent).toBeNull();
    for (const g of made.slice(1)) g.dispose();
  });
});
