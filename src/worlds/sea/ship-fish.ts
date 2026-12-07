import * as THREE from 'three';

/**
 * The little fish of the sunken ship (the customer's «сделать заметнее», 2026-12-07 ≈23:2x, of the ship outside): a few
 * swimming in at one hole of the hull and out at another across it and back, and a little school circling over the mast.
 * One instanced mesh of small faceted fish, each its own colour, no shadow: one draw call.
 */

/** How many swim through the hull, and in the school over the mast. */
export const THROUGH = 8, SCHOOL = 18;
/** m under the mast's top the school circles (round the mast's middle, where it is seen). */
const SCHOOL_DOWN = 3.2;
/** s of game time a crossing takes; m: how far out of a hole a crossing begins and ends. */
const CROSS_S = 7, OUT_M = 2.2;
const COLOURS = ['#ffd23f', '#ff9a3c', '#5fd0ff', '#ffe27a', '#ff7fbf', '#8ff0c8'];

function fishGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.2, 6, 4).scale(2.2, 1, 0.55);
  const tail = new THREE.ConeGeometry(0.18, 0.3, 3).rotateZ(Math.PI / 2).translate(-0.55, 0, 0);
  const parts = [body, tail].map((g) => (g.index ? g.toNonIndexed() : g));
  const pos: number[] = [];
  for (const g of parts) pos.push(...g.getAttribute('position').array);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** `holes` - the middles of the hull's holes in the world, the first half on one side; `mast` - the mast's top; `out` - each hole's way out of the hull (unit, in the world). */
export function createShipFish(scene: THREE.Scene, holes: readonly { at: THREE.Vector3; out: THREE.Vector3 }[], mast: THREE.Vector3) {
  const n = THROUGH + SCHOOL;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, flatShading: true, emissive: '#223', emissiveIntensity: 0.2 });
  mat.name = 'ship-fish';
  const mesh = new THREE.InstancedMesh(fishGeometry(), mat, n);
  mesh.name = 'ship-fish'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(COLOURS[i % COLOURS.length]));
  scene.add(mesh);
  // the crossings: a hole on one side to one on the other, each fish its own pair
  const half = Math.floor(holes.length / 2), a = holes.slice(0, half), b = holes.slice(half);
  const pairs = Array.from({ length: THROUGH }, (_, i) => ({ from: a[i % Math.max(1, a.length)], to: b[(i + 1) % Math.max(1, b.length)], ph: i / THROUGH }));
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), d = new THREE.Vector3(), prev = new THREE.Vector3();
  const look = (dir: THREE.Vector3) => q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.lengthSq() > 1e-6 ? dir.normalize() : d.set(1, 0, 0));
  /** Where a crossing is at `t` in 0..1: out of one hole, in, across, out of the other - and back on the way home. */
  const crossing = (pr: (typeof pairs)[number], t: number, out: THREE.Vector3) => {
    const k = t < 0.5 ? t * 2 : 2 - t * 2;   // there and back
    const A = pr.from.at.clone().addScaledVector(pr.from.out, OUT_M), B = pr.to.at.clone().addScaledVector(pr.to.out, OUT_M);
    // through both holes: A -> hole a -> hole b -> B, by thirds
    const pts = [A, pr.from.at, pr.to.at, B], seg = Math.min(2, Math.floor(k * 3)), f = k * 3 - seg;
    out.copy(pts[seg]).lerp(pts[seg + 1], f);
    out.y += Math.sin(t * Math.PI * 6) * 0.06;
    return out;
  };
  return {
    mesh,
    update(time: number) {
      let i = 0;
      if (a.length && b.length) {
        for (const pr of pairs) {
          const t = ((time / CROSS_S + pr.ph) % 1 + 1) % 1;
          crossing(pr, t, p); crossing(pr, (t + 0.003) % 1, prev);
          mesh.setMatrixAt(i++, m4.compose(p, look(d.copy(prev).sub(p)), s));
        }
      } else for (; i < THROUGH; i++) mesh.setMatrixAt(i, m4.makeScale(0, 0, 0));
      // the school: round the mast's top, each at its own height and radius, the ring breathing
      for (let k = 0; k < SCHOOL; k++, i++) {
        const ang = time * 0.5 + (k / SCHOOL) * Math.PI * 2, r = 2.6 + Math.sin(k * 1.7 + time * 0.8) * 0.4;
        p.set(mast.x + Math.cos(ang) * r, mast.y - SCHOOL_DOWN + Math.sin(k * 2.3) * 0.7 + Math.sin(time + k) * 0.15, mast.z + Math.sin(ang) * r);
        d.set(-Math.sin(ang), 0, Math.cos(ang));
        mesh.setMatrixAt(i, m4.compose(p, look(d), s));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
