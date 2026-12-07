import * as THREE from 'three';
import { mulberry32 } from '../../core/util';
import { Paint, WOOD } from './paint';

/**
 * The sunken ship in more detail (the customer's «оба», 2026-12-07 ≈21:45: the hold and the ship outside): what grows on
 * it and lies round it, in the ship's own frame (./landmarks.ts ship(): its length along x, the bow at +x, the stern at -x,
 * across z, its keel at y 0) - laid by rays cast on the hull itself, so each thing sits on its face:
 * - barnacles and shells on the hull below the rail, the holes torn in its sides with their broken plank ends;
 * - seaweed hanging down from the rail and the mast;
 * - an anchor lying in the sand by the bow, its chain from the bow down to it; barrels and crates about;
 * - a carved figure under the bowsprit;
 * - a torn sail on the mast - a mesh of its own: it sways (`sway`).
 * All but the sail go into the ship's painted shape: no draw call more; the sail is one more (no shadow).
 */

/** The ship's hull to cast rays on: a mesh of its geometry in its frame. */
function hullOf(geo: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), box = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute);
  /** The first face hit from `from` along `dir`: its point and its normal turned toward the ray's side. */
  const hit = (from: THREE.Vector3, dir: THREE.Vector3) => {
    ray.set(from, dir.clone().normalize());
    const h = ray.intersectObject(mesh, false)[0];
    if (!h?.face) return null;
    const n = h.face.normal.clone();
    if (n.dot(dir) > 0) n.negate();
    return { at: h.point, n };
  };
  return { hit, box };
}

const UP = new THREE.Vector3(0, 1, 0);
/** m: the yard (and the sail's top) under the mast's top. */
const YARD_DOWN = 1.6;
/** A matrix at `at`, its +y along `up` and turned `spin` round it, scaled `s`. */
function onFace(at: THREE.Vector3, up: THREE.Vector3, spin = 0, s = 1): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, up.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
  return new THREE.Matrix4().compose(at, q, new THREE.Vector3(s, s, s));
}

/** A strand of seaweed hanging from `top` down, a little out along `out`: two thin bends, `len` long. */
function strand(p: Paint, top: THREE.Vector3, out: THREE.Vector3, len: number, colour: string) {
  const down = new THREE.Vector3(0, -1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  let at = top.clone();
  for (const [part, lean] of [[0.45, 0.35], [0.55, 0.08]] as const) {
    const d = out.clone().setY(0).normalize().multiplyScalar(Math.sin(lean)).setY(-Math.cos(lean)).normalize();
    const l = len * part, mid = at.clone().addScaledVector(d, l / 2);
    q.setFromUnitVectors(down, d);
    p.add(new THREE.BoxGeometry(0.16, l, 0.02), colour, 0.12, m.compose(mid, q, one), true);
    at = at.clone().addScaledVector(d, l);
  }
}

/**
 * The things on the ship and round it, in its frame: a painted shape to keep with the hull; and, in the same frame, the
 * middles of its holes and the mast's top (the little fish swim through the one and round the other: ./landmarks.ts).
 */
export function shipDressing(geo: THREE.BufferGeometry): { geometry: THREE.BufferGeometry; holes: { at: THREE.Vector3; out: THREE.Vector3 }[]; mast: THREE.Vector3 } {
  const p = new Paint(), rnd = mulberry32(23), { hit, box } = hullOf(geo);
  const len = box.max.x - box.min.x, top = box.max.y;
  // ---- barnacles and shells on the hull's sides, below its rail ----
  const SHELLS = ['#f2e6d8', '#e8cfe4', '#f3c6a8', '#d9d2f0', '#ffffff'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const x = box.min.x + len * (0.12 + 0.76 * rnd()), y = 0.35 + rnd() * 1.4;
      const h = hit(new THREE.Vector3(x, y, side * 8), new THREE.Vector3(0, 0, -side));
      if (!h) continue;
      const c = SHELLS[Math.floor(rnd() * SHELLS.length)], s = 0.6 + rnd() * 0.8;
      // every third a glowing shell, turquoise or pink: it shines in the water
      if (i % 3 === 1) { p.add(new THREE.SphereGeometry(0.13, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 0.8), i % 2 ? '#7ff3ff' : '#ffb3f0', 1.1, onFace(h.at, h.n, rnd() * 6, s * 2.0)); continue; }
      if (i % 3) p.add(new THREE.ConeGeometry(0.09, 0.1, 6).translate(0, 0.05, 0), c, 0.08, onFace(h.at, h.n, rnd() * 6, s));      // a barnacle
      else p.add(new THREE.SphereGeometry(0.12, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 0.8), c, 0.12, onFace(h.at, h.n, rnd() * 6, s));   // a shell
    }
  }
  // ---- holes torn in both sides: dark inside, the hull's ribs seen across them, broken plank ends sticking out ----
  const holes: { at: THREE.Vector3; out: THREE.Vector3 }[] = [];
  for (const [side, f, y, sc] of [[-1, 0.3, 1.1, 1.7], [-1, 0.52, 1.0, 2.1], [-1, 0.74, 1.2, 1.5], [1, 0.32, 1.0, 2.0], [1, 0.55, 1.2, 1.5], [1, 0.76, 1.0, 1.8]] as const) {
    const h = hit(new THREE.Vector3(box.min.x + len * f, y, side * 8), new THREE.Vector3(0, 0, -side));
    if (!h) continue;
    holes.push({ at: h.at.clone(), out: h.n.clone() });
    const shape = new THREE.Shape(), n = 13;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, r = 0.5 * sc * (0.7 + 0.5 * ((k * 7) % 5) / 4);
      if (k === 0) shape.moveTo(Math.cos(a) * r * 1.3, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r);
    }
    // the hole lies in the face: its plane's normal (+z of the shape) along the face's
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), h.n);
    const m = new THREE.Matrix4().compose(h.at.clone().addScaledVector(h.n, 0.03), q, new THREE.Vector3(1, 1, 1));
    p.add(new THREE.ShapeGeometry(shape), '#1d140d', 0, m);
    // the ribs behind the hole, standing across it
    for (const dx of [-0.32, 0.32]) p.add(new THREE.BoxGeometry(0.12, 1.15 * sc, 0.1).translate(dx * sc, 0, 0.04), '#6b4428', WOOD.beam, m);
    p.add(new THREE.BoxGeometry(0.9 * sc, 0.08, 0.08).translate(0, 0.15 * sc, 0.05), '#5a3a22', WOOD.beam, m);
    // the broken plank ends round its rim, sticking out of the hull
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3, l = (0.22 + ((k * 5) % 4) * 0.09) * sc;
      const end = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.62 * sc, Math.sin(a) * 0.48 * sc, 0.08), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0, a + Math.PI / 2)), new THREE.Vector3(1, 1, 1));
      p.add(new THREE.BoxGeometry(0.11, l, 0.05), '#8a5a34', WOOD.beam, m.clone().multiply(end));
    }
    // a plank torn loose, hanging off the hole's lower rim
    p.add(new THREE.BoxGeometry(0.16, 1.1 * sc, 0.05).translate(0, -0.55 * sc, 0), '#7a5030', WOOD.beam,
      m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(0.25 * sc, -0.42 * sc, 0.12), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0.4)), new THREE.Vector3(1, 1, 1))));
  }
  // ---- seaweed hanging from the rail on both sides, and from the mast's top ----
  const WEED = ['#3f9a5c', '#2f7a4c', '#5cb874'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const x = box.min.x + len * (0.12 + 0.76 * (i / 15)) + (rnd() - 0.5) * 0.4;
      // the rail: the highest face of the hull there, near the side
      const down = hit(new THREE.Vector3(x, top + 2, side * 1.8), new THREE.Vector3(0, -1, 0));
      if (!down || down.at.y > 4.2) continue;
      strand(p, down.at.clone().setZ(down.at.z + side * 0.25), new THREE.Vector3(0, 0, side), 0.9 + rnd() * 1.4, WEED[i % 3]);
      // a second one beside it, now and then: a clump
      if (i % 3 === 0) strand(p, down.at.clone().add(new THREE.Vector3(0.18, 0, side * 0.27)), new THREE.Vector3(0.3, 0, side), 0.7 + rnd() * 0.8, WEED[(i + 1) % 3]);
    }
  }
  const mastTop = hit(new THREE.Vector3(0.6, top + 3, 0), new THREE.Vector3(0, -1, 0)) ?? { at: new THREE.Vector3(0.6, top, 0), n: UP };
  // the yard across the mast, where the torn sail hangs from (./landmarks.ts: the sail's top at it)
  p.add(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 6).rotateX(Math.PI / 2), '#6b4a2c', WOOD.beam, new THREE.Matrix4().makeTranslation(mastTop.at.x, mastTop.at.y - YARD_DOWN, mastTop.at.z));
  for (const a of [0, 1.3, 2.5, 3.8, 5.0]) strand(p, mastTop.at.clone().add(new THREE.Vector3(Math.cos(a) * 0.15, -0.4, Math.sin(a) * 0.15)), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 1.4, WEED[0]);
  // ---- the anchor in the sand off the bow, its chain from the bow down to it ----
  const bow = hit(new THREE.Vector3(box.max.x + 3, 2.2, 0), new THREE.Vector3(-1, 0, 0))?.at ?? new THREE.Vector3(box.max.x, 2.2, 0);
  const anchor = new THREE.Vector3(box.max.x + 2.6, 0.25, 1.6);
  const tilt = new THREE.Matrix4().compose(anchor, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.5, 1.25)), new THREE.Vector3(1, 1, 1));
  const iron = '#4a4f55';
  p.add(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 6).translate(0, 0.9, 0), iron, 0, tilt);
  p.add(new THREE.TorusGeometry(0.62, 0.08, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, 0.55, 0), iron, 0, tilt);
  for (const s of [-1, 1]) p.add(new THREE.ConeGeometry(0.17, 0.32, 4).rotateZ(s * 2.4).translate(s * 0.62, 0.62, 0), iron, 0, tilt);
  p.add(new THREE.TorusGeometry(0.16, 0.04, 4, 8).translate(0, 1.92, 0), iron, 0, tilt);
  p.add(new THREE.BoxGeometry(0.9, 0.1, 0.1).translate(0, 1.6, 0), '#6b4a2c', WOOD.beam, tilt);
  const ringAt = new THREE.Vector3(0, 1.92, 0).applyMatrix4(tilt);
  const links = 16;
  for (let k = 0; k <= links; k++) {
    const t = k / links, at = bow.clone().lerp(ringAt, t);
    at.y -= Math.sin(t * Math.PI) * 0.8;   // it sags
    at.y = Math.max(at.y, 0.08);
    const dir = ringAt.clone().sub(bow).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), k % 2 ? Math.PI / 2 : 0));
    p.add(new THREE.TorusGeometry(0.11, 0.035, 4, 8).scale(1.4, 1, 1), iron, 0, new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1)));
  }
  // ---- barrels and crates about, half in the sand ----
  for (const [x, z, lying, spin] of [[box.min.x - 1.6, 2.6, 0, 0], [box.min.x - 2.4, 1.2, 1, 0.7], [box.min.x + 3.5, -3.6, 1, 2.1], [box.max.x - 2.5, 3.8, 0, 0]] as const) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, lying ? 0.3 : 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spin, lying ? Math.PI / 2 : 0)), new THREE.Vector3(1, 1, 1));
    p.add(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10).translate(0, 0.47, 0), '#8a5f38', WOOD.beam, m);
    for (const y of [0.18, 0.76]) p.add(new THREE.TorusGeometry(0.43, 0.03, 4, 12).rotateX(Math.PI / 2).translate(0, y, 0), '#3d2c1f', 0, m);
  }
  for (const [x, z, s, spin, tiltZ] of [[box.min.x - 0.6, -3.4, 0.8, 0.4, 0], [box.min.x + 0.3, -4.2, 0.6, 1.2, 0.2], [box.max.x - 4.5, 3.2, 0.7, 0.9, -0.15]] as const) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, s / 2 - 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spin, tiltZ)), new THREE.Vector3(1, 1, 1));
    p.add(new THREE.BoxGeometry(s, s, s), '#9a6b3e', WOOD.wall, m);
    for (const d of [-1, 1]) p.add(new THREE.BoxGeometry(s * 1.02, 0.07, 0.07).translate(0, d * s * 0.42, s * 0.5), '#5a3d24', 0, m);
  }
  // ---- the carved figure under the bowsprit: a mermaid of the ship's wood, her hair and tail gilded ----
  // on the stem, just under where the chain leaves the bow
  const fig = bow.clone().add(new THREE.Vector3(0.1, -0.5, 0));
  const fm = new THREE.Matrix4().compose(fig, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.55)), new THREE.Vector3(1.4, 1.4, 1.4));
  p.add(new THREE.CapsuleGeometry(0.16, 0.5, 3, 8).translate(0, 0.35, 0), '#c08a55', WOOD.beam, fm);
  p.add(new THREE.SphereGeometry(0.15, 8, 6).translate(0, 0.82, 0.02), '#d19a64', 0, fm);
  p.add(new THREE.ConeGeometry(0.17, 0.55, 6).rotateX(0.2).translate(0, 0.62, -0.12), '#e0b04a', 0.15, fm);
  p.add(new THREE.ConeGeometry(0.14, 0.6, 6).rotateZ(Math.PI).translate(0, -0.25, 0), '#e0b04a', 0.15, fm);
  for (const s of [-1, 1]) p.add(new THREE.BoxGeometry(0.06, 0.4, 0.06).rotateZ(s * 0.5).translate(s * 0.15, 0.55, 0.1), '#c08a55', 0, fm);
  return { geometry: p.geometry(), holes, mast: mastTop.at.clone() };
}

/** The torn sail on the mast, in the ship's frame: its top at the yard, ragged at its foot, a hole torn in it. */
export function sailGeometry(geo: THREE.BufferGeometry): { geometry: THREE.BufferGeometry; at: THREE.Vector3 } {
  const { hit, box } = hullOf(geo);
  const mast = hit(new THREE.Vector3(0.6, box.max.y + 3, 0), new THREE.Vector3(0, -1, 0))?.at ?? new THREE.Vector3(0.6, box.max.y, 0);
  const w = 2.4, h = 2.2;
  const shape = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0);
  // its ragged foot: down the right, a tear along the bottom, up the left
  const foot = [[w / 2, -h * 0.9], [w * 0.3, -h], [w * 0.18, -h * 0.72], [0.05, -h * 0.95], [-w * 0.15, -h * 0.68], [-w * 0.3, -h * 0.92], [-w / 2, -h * 0.78]];
  for (const [x, y] of foot) shape.lineTo(x, y);
  shape.closePath();
  shape.holes.push(new THREE.Path().moveTo(-0.4, -0.75).lineTo(-0.08, -0.95).lineTo(-0.2, -1.3).lineTo(-0.48, -1.1).closePath());
  const g = new THREE.ShapeGeometry(shape, 4);
  // across the ship (its face to the sides), bellied a little by the current
  g.rotateY(Math.PI / 2);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + Math.sin((-pos.getY(i) / h) * Math.PI) * 0.25);
  g.computeVertexNormals();
  return { geometry: g, at: mast.clone().add(new THREE.Vector3(0, -YARD_DOWN, 0)) };
}
