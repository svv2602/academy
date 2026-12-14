import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fadeAtCamera } from '../../core/materials';
import { PALETTE } from '../../core/style';
import { placeAt as at, seasonPart as part } from '../season-things';

/**
 * The wicket of «Моя галявина» (WORLD-29; its look - the customer 2026-12-14, a real garden gate): two posts with an
 * arch of two bows over them grown with a vine and flowers, a gate leaf of pickets standing open, a short run of fence
 * to each side. A shared look, so that both ends of a way are the same gate: the hub by the Tree, the glade (home and
 * to the reserve), the first world and the reserve. One mesh of vertex colours; `block` puts its posts, its fence and
 * its leaf into the colliders of the world that builds it. `facing`: the way one walks through it (radians, as a
 * heading); the leaf swings open that way, away from the side she arrives on.
 */
export const WICKET_W = 1.6;
/** m: how far the fence runs past a post, to each side. */
export const WICKET_FENCE = 0.75;
/** The leaf: its length, its hinge's place across (on the left post) and how far it stands open, rad. */
const LEAF = { w: 1.3, hinge: -WICKET_W / 2 + 0.11, open: 1.4 };
const WOOD = '#c48a50', DARK = PALETTE.woodDark, LIGHT = '#dcae73';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** The parts of the gate in its own frame: across along x, the way through it +z, the ground at 0. */
export function wicketParts(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], half = WICKET_W / 2;
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0, rz = 0) =>
    out.push(part(rz ? g.rotateZ(rz) : g, color, at(x, y, z, ry)));
  /** A picket with its point, standing at x, z. */
  const picket = (x: number, z: number, h: number, ry = 0) => {
    add(box(0.11, h, 0.045), LIGHT, x, h / 2 + 0.06, z, ry);
    add(new THREE.ConeGeometry(0.078, 0.11, 4), LIGHT, x, h + 0.11, z, ry + Math.PI / 4);
  };

  for (const s of [-1, 1]) {
    // the post with its cap, and the short run of fence past it
    add(box(0.17, 1.62, 0.17), WOOD, s * half, 0.81, 0);
    add(box(0.23, 0.07, 0.23), DARK, s * half, 1.64, 0);
    for (const k of [0.27, 0.51]) picket(s * (half + k), 0, 0.72);
    add(box(0.11, 0.95, 0.11), WOOD, s * (half + WICKET_FENCE), 0.475, 0);
    add(new THREE.IcosahedronGeometry(0.085, 0), DARK, s * (half + WICKET_FENCE), 1, 0);
    for (const y of [0.3, 0.66]) add(box(WICKET_FENCE, 0.07, 0.04), DARK, s * (half + WICKET_FENCE / 2), y, -0.035);
  }
  // the arch: two bows from post to post, joined by rungs
  for (const z of [-0.13, 0.13]) add(new THREE.TorusGeometry(half, 0.04, 6, 24, Math.PI), DARK, 0, 1.62, z);
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    add(box(0.05, 0.035, 0.3), WOOD, Math.cos(a) * half, 1.62 + Math.sin(a) * half, 0);
  }
  // the vine: leaves over the arch and down the posts, flowers among them
  const leaf = (x: number, y: number, z: number, i: number, r = 0.1) =>
    add(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.75, 1), i % 3 ? PALETTE.leaf : PALETTE.moss, x, y, z, i);
  const bloom = (x: number, y: number, z: number, i: number) => {
    add(new THREE.IcosahedronGeometry(0.07, 0), [PALETTE.rose, PALETTE.white, PALETTE.gold, PALETTE.petal][i % 4], x, y, z, i);
  };
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI, r = half + Math.sin(i * 2.7) * 0.06, z = Math.sin(i * 1.9) * 0.16;
    leaf(Math.cos(a) * r, 1.62 + Math.sin(a) * r, z, i);
    if (i % 3 === 1) bloom(Math.cos(a) * (r + 0.07), 1.62 + Math.sin(a) * (r + 0.07), i % 2 ? 0.17 : -0.17, i);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const y = 0.55 + i * 0.2, x = s * half + Math.sin(i * 2.3 + s) * 0.1, z = (i % 2 ? 1 : -1) * 0.1;
    leaf(x, y, z, i + 1, 0.08);
    if (i % 2 === (s > 0 ? 0 : 1)) bloom(x + s * 0.03, y + 0.08, z * 1.3, i + s + 2);
  }
  // the leaf of the gate, open: pickets on two rails and a brace, swung about its hinge on the left post
  const swung: THREE.BufferGeometry[] = [];
  const onLeaf = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rz = 0) =>
    swung.push(part(rz ? g.rotateZ(rz) : g, color, at(x, y, z)));
  for (let i = 0; i < 5; i++) {
    const x = 0.14 + i * 0.27, h = 0.82 + Math.sin((i / 4) * Math.PI) * 0.14;
    onLeaf(box(0.13, h, 0.045), LIGHT, x, h / 2 + 0.1, 0);
    onLeaf(new THREE.ConeGeometry(0.092, 0.12, 4).rotateY(Math.PI / 4), LIGHT, x, h + 0.16, 0);
  }
  for (const y of [0.3, 0.74]) onLeaf(box(LEAF.w, 0.08, 0.05), DARK, LEAF.w / 2, y, -0.04);
  onLeaf(box(Math.hypot(LEAF.w - 0.2, 0.44), 0.07, 0.04), DARK, LEAF.w / 2, 0.52, -0.045, Math.atan2(0.44, LEAF.w - 0.2));
  const swing = new THREE.Matrix4().makeRotationY(-LEAF.open).setPosition(LEAF.hinge, 0, 0.02);
  for (const g of swung) out.push(g.applyMatrix4(swing));
  return out;
}

/** The colliders of the gate in its own frame: across, along, radius. */
export const WICKET_BLOCKS: readonly (readonly [number, number, number])[] = [
  ...[-1, 1].flatMap((s) => [[s * (WICKET_W / 2), 0, 0.25], [s * (WICKET_W / 2 + 0.4), 0, 0.2], [s * (WICKET_W / 2 + WICKET_FENCE), 0, 0.15]] as const),
  [LEAF.hinge + Math.cos(LEAF.open) * LEAF.w * 0.6, Math.sin(LEAF.open) * LEAF.w * 0.6, 0.18],
];

export function buildWicket(scene: THREE.Object3D, x: number, z: number, facing: number, block: (x: number, z: number, r: number) => void): THREE.Mesh {
  const parts = wicketParts(), geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  // between the camera and her it dissolves, as the first world's buildings do: she arrives in front of it, the camera behind
  material.onBeforeCompile = (sh) => fadeAtCamera(sh);
  material.customProgramCacheKey = () => 'wicket|fade';
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.position.set(x, 0, z); mesh.rotation.y = facing;
  scene.add(mesh);
  const c = Math.cos(facing), s = Math.sin(facing);
  for (const [a, b, r] of WICKET_BLOCKS) block(x + a * c + b * s, z - a * s + b * c, r);
  return mesh;
}
