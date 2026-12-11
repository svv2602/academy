import * as THREE from 'three';
import type { ShoesId } from './wardrobe';

/**
 * The shapes on her shoes (step 1г of the wardrobe, the plan the customer took 2026-12-10): a bow on the toe of each
 * shoe with the bow (`bow`), little wings at the heel of each winged shoe (`winged`) that beat fast in the air and
 * slowly on the ground. Our own shapes on the bones of the feet - they bend with the foot in every clip and change no
 * bone (the feet check of the block heroine stays as it was). One mesh a foot for each: at most two drawn at a time,
 * no shadow.
 *
 * Where they sit is found on the model itself, in its rest pose: the vertices the bones of each foot drive mostly - the
 * toe's top for the bow, the heel's outer side for the wings - so a model of other feet puts them on its own shoes.
 */

/** The bones of a foot, by side. */
const FOOT: Readonly<Record<'l' | 'r', readonly string[]>> = { l: ['foot_l', 'ball_l', 'ball_leaf_l'], r: ['foot_r', 'ball_r', 'ball_leaf_r'] };
/** The bow's colour: pink on the white shoes, white on coloured ones (and pink again on a white-ish colour). */
export const BOW_PINK = '#ff7eb6', BOW_WHITE = '#ffffff';
const WING = '#fff4d6';
/** The wings' beat: radians either side, beats a second on the ground and in the air. */
export const BEAT = { swing: 0.35, ground: 3, air: 16 } as const;

export interface Feet {
  /** Shows the shapes of the pair she wears, the bow in a colour against the shoes'. */
  set(shoes: ShoesId, shoeColor: string | null): void;
  /** Each frame (src/game/gear.ts update): the wings beat. */
  update(time: number, grounded: boolean): void;
  /** The meshes, for the walkthrough's checks: `hero-bow-l` and the rest. */
  readonly meshes: readonly THREE.Mesh[];
}

/** The colour of the bow on shoes of `shoeColor` (null - the white they were made in). */
export function bowColour(shoeColor: string | null): string {
  if (!shoeColor) return BOW_PINK;
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(shoeColor).getHSL(hsl, THREE.SRGBColorSpace);
  return hsl.l > 0.85 ? BOW_PINK : BOW_WHITE;
}

/** A bow in its own frame: x along the foot, y up, z to her outer side; the knot at the origin. */
export function bowGeometry(size: number): THREE.BufferGeometry {
  const lobe = (side: number) => new THREE.IcosahedronGeometry(size * 0.5, 0).scale(0.55, 0.5, 1).rotateX(side * 0.35).translate(0, size * 0.12, side * size * 0.48);
  const tail = (side: number) => new THREE.BoxGeometry(size * 0.12, size * 0.06, size * 0.5).rotateY(side * 0.5).translate(-size * 0.22, -size * 0.02, side * size * 0.18);
  const knot = new THREE.IcosahedronGeometry(size * 0.2, 0);
  return merge([lobe(1), lobe(-1), tail(1), tail(-1), knot]);
}

/** Wings in their own frame: the hinge at the origin along x (the foot), three feathers fanned back and up, out to +z. */
export function wingGeometry(size: number): THREE.BufferGeometry {
  const feather = (i: number) => new THREE.IcosahedronGeometry(size * 0.5, 0).scale(1, 0.18, 0.32)
    .translate(-size * 0.45, 0, 0).rotateZ(0.35 + i * 0.32).translate(0, 0, size * (0.06 + i * 0.03));
  return merge([feather(0), feather(1), feather(2)]);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((p) => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; });
  const n = flat.reduce((k, p) => k + p.getAttribute('position').count, 0), pos = new Float32Array(n * 3);
  let at = 0;
  for (const p of flat) { pos.set(p.getAttribute('position').array as Float32Array, at); at += p.getAttribute('position').count * 3; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Puts the shapes on the feet of `mesh`, its model in the rest pose with its world matrices up to date (buildHero, after
 * the model is scaled): each attached to the bone of its foot, keeping where it was put.
 */
export function createFeet(mesh: THREE.SkinnedMesh, bones: Record<string, THREE.Object3D>): Feet {
  const names = mesh.skeleton.bones.map((b) => b.name);
  const skinIndex = mesh.geometry.getAttribute('skinIndex'), skinWeight = mesh.geometry.getAttribute('skinWeight');
  const count = mesh.geometry.getAttribute('position').count, v = new THREE.Vector3();
  const bowMat = new THREE.MeshStandardMaterial({ color: BOW_PINK, roughness: 0.7, flatShading: true });
  const wingMat = new THREE.MeshStandardMaterial({ color: WING, roughness: 0.6, flatShading: true, emissive: WING, emissiveIntensity: 0.15, side: THREE.DoubleSide });
  const bows: THREE.Mesh[] = [], wings: { m: THREE.Mesh; base: THREE.Quaternion }[] = [];
  for (const side of ['l', 'r'] as const) {
    const ids = new Set(FOOT[side].map((b) => names.indexOf(b)).filter((i) => i >= 0));
    const foot = bones[FOOT[side][0]], ball = bones[FOOT[side][1]];
    if (!foot || !ball || !ids.size) continue;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (ids.has(skinIndex.getComponent(i, k))) w += skinWeight.getComponent(i, k);
      if (w > 0.5) pts.push(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).clone());
    }
    if (pts.length < 8) continue;
    // the foot's frame: forward from the ankle to the ball, flat; up; out - away from the body's middle
    const a = foot.getWorldPosition(new THREE.Vector3()), b = ball.getWorldPosition(new THREE.Vector3());
    const fwd = b.clone().sub(a).setY(0).normalize(), up = new THREE.Vector3(0, 1, 0);
    const out = new THREE.Vector3().crossVectors(fwd, up).normalize();
    const mid = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
    if (out.dot(mid.clone().sub(mesh.getWorldPosition(new THREE.Vector3())).setY(0)) < 0) out.negate();
    const along = pts.map((p) => p.clone().sub(mid).dot(fwd)), lo = Math.min(...along), hi = Math.max(...along), len = hi - lo;
    const basis = new THREE.Matrix4().makeBasis(fwd, up, out), turn = new THREE.Quaternion().setFromRotationMatrix(basis);
    const place = (m: THREE.Mesh, at: THREE.Vector3) => { m.position.copy(at); m.quaternion.copy(turn); m.updateMatrixWorld(true); foot.attach(m); };
    // the bow: on the top of the toe, two thirds of the way to its tip
    const toe = pts.filter((_, i) => along[i] > lo + len * 0.55);
    const top = toe.reduce((t, p) => (p.y > t.y ? p : t), toe[0]);
    const bowAt = mid.clone().addScaledVector(fwd, lo + len * 0.7).setY(top.y + len * 0.04);
    const bow = new THREE.Mesh(bowGeometry(len * 0.42), bowMat);
    bow.name = `hero-bow-${side}`; bow.castShadow = false; bow.visible = false;
    place(bow, bowAt);
    bows.push(bow);
    // the wings: at the heel's outer side, half way up the shoe
    const heel = pts.filter((_, i) => along[i] < lo + len * 0.25);
    const outMost = heel.reduce((t, p) => (p.dot(out) > t.dot(out) ? p : t), heel[0]);
    const ys = heel.map((p) => p.y), wingAt = mid.clone().addScaledVector(fwd, lo + len * 0.12).setY((Math.min(...ys) + Math.max(...ys)) / 2);
    wingAt.addScaledVector(out, outMost.clone().sub(mid).dot(out));
    const wing = new THREE.Mesh(wingGeometry(len * 0.6), wingMat);
    wing.name = `hero-wing-${side}`; wing.castShadow = false; wing.visible = false;
    place(wing, wingAt);
    wings.push({ m: wing, base: wing.quaternion.clone() });
  }
  const flap = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);
  return {
    meshes: [...bows, ...wings.map((w) => w.m)],
    set(shoes, shoeColor) {
      for (const b of bows) b.visible = shoes === 'bow';
      for (const w of wings) w.m.visible = shoes === 'winged';
      bowMat.color.set(bowColour(shoeColor));
    },
    update(time, grounded) {
      for (const w of wings) {
        if (!w.m.visible) continue;
        flap.setFromAxisAngle(axis, Math.sin(time * Math.PI * 2 * (grounded ? BEAT.ground : BEAT.air)) * BEAT.swing);
        w.m.quaternion.copy(w.base).multiply(flap);
      }
    },
  };
}
