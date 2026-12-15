/**
 * Regalia of a grown-up resident built by `buildAdult` (./hero.ts): a mantle from the shoulders, loose hair down to its
 * collar, a crown of five points with a jewel - our own shapes (the review of the residents' looks, the customer's word
 * of 2026-12-10 20:39 «…не только для королевы, но и для других персонажей»; the look chosen by the lead the same day).
 * The model of the kits in its own outfit read as a famous studio's fairy: a royal look of our own takes that away.
 *
 * The mantle and the hair hang on bones (the spine, the head), rigid: one painted mesh each, so +2 draw calls; the crown
 * is one more, on the head. A world names the colours (its resident's look); this module names no one.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Regalia {
  /** The mantle's colour (none - no mantle) and its hem's (the hem, the collar and the crown's gold). */
  mantle?: string; hem: string;
  /** Loose hair from under the crown down to the mantle's collar, in this colour; none - the model's own hair only. */
  hair?: string;
  /** The crown's size against the crown of five points (about 0.3 m across). */
  crown: number;
  /** The crown's jewel. */
  gem: string;
  /** m above the head bone where the crown's band sits (none - CROWN_LIFT, on a grown-up's hair). */
  crownLift?: number;
}

/** Paints every vertex of `geo` one colour (an index-free copy without uv). */
export function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  if (g !== geo) geo.dispose();
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts, false)!; parts.forEach((p) => p.dispose()); g.computeBoundingSphere(); return g; };

/** A crown: a band of five points with a ball on each and a jewel in front, about 0.3 m across; its foot at y = 0. */
export function crownGeometry(gold = '#ffd24a', gem = '#e0508a'): THREE.BufferGeometry {
  const parts = [paint(new THREE.CylinderGeometry(0.15, 0.13, 0.1, 12, 1, true).translate(0, 0.05, 0), gold)];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    parts.push(paint(new THREE.ConeGeometry(0.035, 0.1, 4).translate(Math.sin(a) * 0.14, 0.15, Math.cos(a) * 0.14), gold));
    parts.push(paint(new THREE.SphereGeometry(0.02, 5, 4).translate(Math.sin(a) * 0.14, 0.21, Math.cos(a) * 0.14), gold));
  }
  parts.push(paint(new THREE.OctahedronGeometry(0.03).translate(0, 0.05, 0.155), gem));
  return merge(parts);
}

/** m: the mantle's length from the shoulders (to the shins of a grown-up of 1.7 m). */
export const MANTLE_LEN = 1.15;

/** The mantle: the back two thirds of an open cone, its hem and a high collar; its top at y = 0, hanging down -y; she faces +z. */
export function mantleGeometry(color: string, hem: string, len = MANTLE_LEN): THREE.BufferGeometry {
  const arc = Math.PI * 1.3, start = Math.PI - arc / 2;   // centred on the back (-z)
  return merge([
    paint(new THREE.CylinderGeometry(0.15, 0.42, len, 14, 3, true, start, arc).translate(0, -len / 2, 0), color),
    paint(new THREE.CylinderGeometry(0.425, 0.43, 0.07, 14, 1, true, start, arc).translate(0, -len + 0.035, 0), hem),
    // the collar stands up the neck: the loose hair ends inside it at the back
    paint(new THREE.CylinderGeometry(0.15, 0.16, 0.14, 14, 1, true, start, arc).translate(0, 0.06, 0), hem),
  ]);
}

/**
 * Loose hair: a half shell behind the head from under the crown down the nape, its end inside the mantle's collar;
 * relative to the head bone (y up, she faces +z).
 */
export function looseHairGeometry(color: string): THREE.BufferGeometry {
  return paint(new THREE.SphereGeometry(0.14, 12, 8, Math.PI, Math.PI, Math.PI * 0.02, Math.PI * 0.7).scale(1.16, 1.5, 1.3).translate(0, 0.0, -0.035), color);
}

export interface RegaliaRig { bones: Record<string, THREE.Object3D>; headBone: THREE.Object3D }

/**
 * Puts the regalia on a rig whose root is `root` (as it stands: up +y, facing +z of the root). Returns the meshes added
 * (their draw calls) and a disposer.
 */
export function wearRegalia(rig: RegaliaRig, root: THREE.Object3D, r: Regalia): { meshes: THREE.Mesh[]; dispose(): void } {
  // Kept upright as she stands, every frame before it is drawn: the clips lean her spine and her head (the idle leans
  // the spine some 25° forward), and a shape fixed to a bone once hung askew - the mantle off her back, the crown over
  // her eyes. Each follows its bone's place, turned as her root faces: a few small sums a frame.
  const qBone = new THREE.Quaternion(), qRoot = new THREE.Quaternion(), s = new THREE.Vector3();
  const turn = (bone: THREE.Object3D, m: THREE.Mesh, lift = 0, size = 1) => {
    const hold = () => {
      bone.getWorldQuaternion(qBone).invert(); root.getWorldQuaternion(qRoot);
      bone.getWorldScale(s);
      m.quaternion.copy(qBone.multiply(qRoot));
      m.scale.set(size / s.x, size / s.y, size / s.z);
      // up in her frame, in the bone's own units and axes
      m.position.set(0, lift, 0).applyQuaternion(m.quaternion).divide(s);
      m.updateMatrixWorld();
    };
    m.onBeforeRender = hold;
    bone.add(m);
    root.updateMatrixWorld(true);
    hold();
    return m;
  };
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffb300', emissiveIntensity: 0.35, roughness: 0.35 });
  const meshes: THREE.Mesh[] = [];
  // her own two buns carry the hair's texture, dark under the tint (a gold over brown reads dark): in the loose hair's colour, flat
  if (r.hair) {
    const want = new THREE.Color(r.hair);
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh, mat = m.material as THREE.MeshStandardMaterial | undefined;
      if (m.isSkinnedMesh && mat?.map && o.name !== 'Eyebrows' && mat.color.equals(want)) { mat.map = null; mat.needsUpdate = true; }
    });
  }
  const spine = rig.bones.spine_03 ?? rig.bones.spine_02 ?? rig.bones.neck_01 ?? rig.bones.Torso;
  if (spine && r.mantle) {
    const m = turn(spine, new THREE.Mesh(mantleGeometry(r.mantle, r.hem), cloth));
    m.name = 'regalia-mantle'; meshes.push(m);   // (no shadow of its own: +1 call in the shadow pass for a shadow the body's covers)
  }
  if (r.hair) {
    const m = turn(rig.headBone, new THREE.Mesh(looseHairGeometry(r.hair), cloth));
    m.name = 'regalia-hair'; meshes.push(m);
  }
  {
    const m = turn(rig.headBone, new THREE.Mesh(crownGeometry(r.hem, r.gem), gold), r.crownLift ?? CROWN_LIFT, r.crown);
    m.name = 'regalia-crown'; meshes.push(m);
  }
  return {
    meshes,
    dispose() {
      for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); }
      cloth.dispose(); gold.dispose();
    },
  };
}

/** m above the head bone where the crown's band sits (on the hair, over the buns). */
export const CROWN_LIFT = 0.12;
