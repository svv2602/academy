import * as THREE from 'three';
import type { ShoesId } from './wardrobe';

/**
 * The shapes on her shoes (step 1г of the wardrobe, the plan the customer took 2026-12-10): a bow on the toe of each
 * shoe with the bow (`bow`), little wings at the heel of each winged shoe (`winged`) that beat fast in the air and
 * slowly on the ground. Our own shapes on the bones of the feet - they bend with the foot in every clip and change no
 * bone (the feet check of the block heroine stays as it was). They add no draw call: their vertices join her own skinned
 * mesh and material (the sky with Pip stands at 139 of its 140 calls), each piece on a pivot bone of its own hung on a
 * foot bone (`hero-bow-l` and the rest) - a pivot scaled to nothing hides its piece, the wings' pivots beat. Their
 * colours are a vertex attribute of their own (`feetTint`, the colour and how much of it) her material's shader puts
 * over her texture: her texture has no room left that would keep a colour through its mipmaps.
 */

/** The bones of a foot, by side. */
const FOOT: Readonly<Record<'l' | 'r', readonly string[]>> = { l: ['foot_l', 'ball_l', 'ball_leaf_l'], r: ['foot_r', 'ball_r', 'ball_leaf_r'] };
/** The bow's colour: pink on the white shoes, white on coloured ones (and pink again on a white-ish colour). */
export const BOW_PINK = '#ff7eb6', BOW_WHITE = '#ffffff';
/** The wings bigger and brighter than the first cream ones, raised (the customer 2026-12-14: «крылышки крупнее и ярче»,
 * «крылышки - подымать»). */
const WING = '#ffd23f';
export const WING_SIZE = 0.95;
/** The lowest feather's rise over the foot, radians, the next ones this much higher each. */
export const WING_RISE = 0.55, WING_FAN = 0.32;
/** The wings' beat: radians either side, beats a second on the ground and in the air. */
export const BEAT = { swing: 0.35, ground: 3, air: 16 } as const;

export interface Feet {
  /**
   * Shows the shapes of the pair she wears, the bow in a colour against the shoes'; none while `covered` (boots of her
   * season wear over the shoes, ./hero-season.ts).
   */
  set(shoes: ShoesId, shoeColor: string | null, covered?: boolean): void;
  /** Each frame (src/game/gear.ts update): the wings beat. */
  update(time: number, grounded: boolean): void;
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

/**
 * Wings in their own frame: the hinge at the origin along x (the foot), three feathers fanned back and up, out to +z (a
 * feather out to -x turns up by a turn about -z; the first ones turned about +z and lay down along the ground).
 */
export function wingGeometry(size: number): THREE.BufferGeometry {
  const feather = (i: number) => new THREE.IcosahedronGeometry(size * 0.5, 0).scale(1, 0.18, 0.32)
    .translate(-size * 0.45, 0, 0).rotateZ(-(WING_RISE + i * WING_FAN)).translate(0, 0, size * (0.06 + i * 0.03));
  return merge([feather(0), feather(1), feather(2)]);
}

/**
 * A foot's frame: x along the foot (`fwd`), y up, z to her outer side (`out`) - as a turn and a mirror. The frame of one
 * foot is the other's in a mirror; no turn gives a mirror (a quaternion of a mirrored basis is garbage: the left shoe's
 * wing lay across the foot, in to the other leg), so that foot's shapes are turned by the frame with z = fwd x up and
 * mirrored in z (`mirror`).
 */
export function footFrame(fwd: THREE.Vector3, up: THREE.Vector3, out: THREE.Vector3): { turn: THREE.Quaternion; mirror: boolean } {
  const z = new THREE.Vector3().crossVectors(fwd, up).normalize();
  return { turn: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fwd, up, z)), mirror: z.dot(out) < 0 };
}

/** The shape mirrored by `m` (a matrix of negative determinant) facing out again: each triangle's corners in the other order. */
export function faceOut(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of ['position', 'normal']) {
    const a = g.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!a) continue;
    for (let i = 0; i + 2 < a.count; i += 3) for (let k = 0; k < 3; k++) {
      const t = a.getComponent(i + 1, k); a.setComponent(i + 1, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, t);
    }
  }
  return g;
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
 * the model is scaled): their vertices join its geometry (a copy of it), their pivots its skeleton. Nothing happens -
 * no shapes - if the mesh is not of the kind (one material, bound as attached, no morphs).
 */
export function createFeet(mesh: THREE.SkinnedMesh, bones: Record<string, THREE.Object3D>): Feet {
  const none: Feet = { set() {}, update() {} };
  const src = mesh.geometry, mat = mesh.material;
  if (Array.isArray(mat) || mesh.bindMode !== 'attached' || src.morphAttributes.position) return none;
  const names = mesh.skeleton.bones.map((b) => b.name);
  const skinIndex = src.getAttribute('skinIndex'), skinWeight = src.getAttribute('skinWeight');
  const count = src.getAttribute('position').count, v = new THREE.Vector3();
  // the pieces: each with its pivot and its shape in the world of the rest pose
  const pieces: { kind: 'bow' | 'wing'; pivot: THREE.Bone; geo: THREE.BufferGeometry; mirror: boolean }[] = [];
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
    const { turn, mirror } = footFrame(fwd, up, out);
    const pivot = (name: string, at: THREE.Vector3) => {
      const p = new THREE.Bone(); p.name = name; p.visible = false;
      p.position.copy(at); p.quaternion.copy(turn); p.updateMatrixWorld(true);
      const shape = p.matrixWorld.clone();
      if (mirror) shape.multiply(new THREE.Matrix4().makeScale(1, 1, -1));
      foot.attach(p);
      return { p, shape };
    };
    const put = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { g.applyMatrix4(m); return mirror ? faceOut(g) : g; };
    // the bow: on the top of the toe, two thirds of the way to its tip
    const toe = pts.filter((_, i) => along[i] > lo + len * 0.55);
    const top = toe.reduce((t, p) => (p.y > t.y ? p : t), toe[0]);
    const bow = pivot(`hero-bow-${side}`, mid.clone().addScaledVector(fwd, lo + len * 0.7).setY(top.y + len * 0.04));
    pieces.push({ kind: 'bow', pivot: bow.p, geo: put(bowGeometry(len * 0.42), bow.shape), mirror });
    // the wings: at the heel's outer side, half way up the shoe
    const heel = pts.filter((_, i) => along[i] < lo + len * 0.25);
    const outMost = heel.reduce((t, p) => (p.dot(out) > t.dot(out) ? p : t), heel[0]);
    const ys = heel.map((p) => p.y), wingAt = mid.clone().addScaledVector(fwd, lo + len * 0.12).setY((Math.min(...ys) + Math.max(...ys)) / 2);
    wingAt.addScaledVector(out, outMost.clone().sub(mid).dot(out));
    const wing = pivot(`hero-wing-${side}`, wingAt);
    pieces.push({ kind: 'wing', pivot: wing.p, geo: put(wingGeometry(len * WING_SIZE), wing.shape), mirror });
  }
  if (!pieces.length) return none;
  // the bows first, then the wings: each kind's vertices one run, coloured as one
  pieces.sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'bow' ? -1 : 1));

  // The pivots join the skeleton: a pivot's bind is its world now, so at rest it moves nothing. In the attached bind
  // a vertex is skinned as bone x boneInverse x bindMatrix x position: the shapes go in through the bind's inverse.
  const sk = mesh.skeleton, first = sk.bones.length;
  for (const pc of pieces) { sk.bones.push(pc.pivot); sk.boneInverses.push(pc.pivot.matrixWorld.clone().invert()); }
  sk.boneMatrices = new Float32Array(sk.bones.length * 16);
  if (sk.boneTexture) { sk.boneTexture.dispose(); sk.boneTexture = null; }
  const toBind = mesh.bindMatrix.clone().invert(), toBindN = new THREE.Matrix3().getNormalMatrix(toBind);
  const add = pieces.reduce((k, p) => k + p.geo.getAttribute('position').count, 0), total = count + add;
  const geo = src.clone();
  for (const [name, attr] of Object.entries(src.attributes) as [string, THREE.BufferAttribute][]) {
    const Arr = attr.array.constructor as new (n: number) => THREE.TypedArray;
    const arr = new Arr(total * attr.itemSize);
    arr.set(attr.array as THREE.TypedArray);
    if (name === 'tangent') for (let i = count; i < total; i++) { arr[i * 4] = 1; arr[i * 4 + 3] = 1; }
    let at = count;
    pieces.forEach((pc, k) => {
      const pg = pc.geo, m = pg.getAttribute('position').count;
      for (let i = 0; i < m; i++, at++) {
        if (name === 'position') v.fromBufferAttribute(pg.getAttribute('position'), i).applyMatrix4(toBind).toArray(arr, at * 3);
        else if (name === 'normal') v.fromBufferAttribute(pg.getAttribute('normal'), i).applyMatrix3(toBindN).normalize().toArray(arr, at * 3);
        else if (name === 'skinIndex') arr[at * 4] = first + k;
        else if (name === 'skinWeight') arr[at * 4] = 1;
      }
    });
    const nAttr = new THREE.BufferAttribute(arr, attr.itemSize, attr.normalized);
    geo.setAttribute(name, nAttr);
  }
  if (src.index) {
    const old = src.index.array, idx = total > 65535 ? new Uint32Array(old.length + add) : new Uint16Array(old.length + add);
    idx.set(old);
    for (let i = 0; i < add; i++) idx[old.length + i] = count + i;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  // The wardrobe swaps her index from the whole one kept in userData.allIndex (./hero.ts showParts): a whole index made
  // before the shapes came lacked their triangles, and the first change of a dress, a hairdo or a season thing dropped
  // them. They are part 0, the body's: they join it. The userData object was shared with the source: a copy of its own.
  const whole = src.userData.allIndex as ArrayLike<number> | undefined;
  if (whole) {
    const Arr = total > 65535 || whole instanceof Uint32Array ? Uint32Array : Uint16Array, all = new Arr(whole.length + add);
    all.set(whole);
    for (let i = 0; i < add; i++) all[whole.length + i] = count + i;
    geo.userData = { ...src.userData, allIndex: all };
  }
  geo.clearGroups();
  for (const gr of src.groups) geo.addGroup(gr.start, gr.count, gr.materialIndex);
  if (src.groups.length) geo.groups[geo.groups.length - 1].count += add;
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  // their colours: 0 on her own vertices, the bow's (set by the shoes) and the wings' on theirs
  const tint = new Uint8Array(total * 4), tintAttr = new THREE.BufferAttribute(tint, 4, true);
  const range = { bow: [total, 0], wing: [total, 0] };
  let from = count;
  for (const pc of pieces) {
    const m = pc.geo.getAttribute('position').count, r = range[pc.kind];
    r[0] = Math.min(r[0], from); r[1] = Math.max(r[1], from + m); from += m;
  }
  // the attribute of her geometry as it is then: the puffed sleeves (./hero.ts puffOf) take a copy of it after this
  const tintRange = (kind: 'bow' | 'wing', hex: string) => {
    const attr = (mesh.geometry.getAttribute('feetTint') ?? tintAttr) as THREE.BufferAttribute, arr = attr.array as Uint8Array;
    const c = new THREE.Color(hex), q = [c.r, c.g, c.b].map((x) => Math.round(x * 255));
    for (let i = range[kind][0]; i < range[kind][1]; i++) arr.set([q[0], q[1], q[2], 255], i * 4);
    attr.needsUpdate = true;
  };
  tintRange('wing', WING);
  geo.setAttribute('feetTint', tintAttr);
  mesh.geometry = geo;
  tintOver(mat);

  // a mirrored wing beats the other way about its hinge: up is up on both feet
  const wings = pieces.filter((p) => p.kind === 'wing').map((p) => ({ b: p.pivot, base: p.pivot.quaternion.clone(), sign: p.mirror ? -1 : 1 }));
  const flap = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);
  let bowHex = '';
  let beating = false;
  return {
    set(shoes, shoeColor, covered = false) {
      const hex = bowColour(shoeColor);
      if (hex !== bowHex) { bowHex = hex; tintRange('bow', hex); }
      const kind = covered ? null : shoes === 'bow' ? 'bow' : shoes === 'winged' ? 'wing' : null;
      for (const p of pieces) { p.pivot.visible = p.kind === kind; p.pivot.scale.setScalar(p.kind === kind ? 1 : 1e-4); }
      beating = kind === 'wing';
      if (!beating) for (const w of wings) w.b.quaternion.copy(w.base);
    },
    update(time, grounded) {
      if (!beating) return;
      const a = Math.sin(time * Math.PI * 2 * (grounded ? BEAT.ground : BEAT.air)) * BEAT.swing;
      for (const w of wings) w.b.quaternion.copy(w.base).multiply(flap.setFromAxisAngle(axis, a * w.sign));
    },
  };
}

/**
 * Her material puts `feetTint` over its texture: the colour by the attribute's alpha (0 on her own vertices). Chained
 * into the material's own onBeforeCompile; the program's key tells it from the same material without it.
 */
export function tintOver(m: THREE.Material): void {
  const own = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, renderer) => {
    own(sh, renderer);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 feetTint;\nvarying vec4 vFeetTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeetTint = feetTint;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFeetTint;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vFeetTint.rgb, vFeetTint.a);');
  };
  m.customProgramCacheKey = () => `${key()}|feetTint`;
}
