/**
 * The summer details of the Sweet Land (the customer's «да, добавляем летние детали», 2026-12-12): beds of candy
 * strawberries, an ice-cream cart under a striped umbrella by the square, a picnic by the chocolate river, pairs of
 * cherries on the garden's lollipop trees, and pinwheels along the ways, their five blades turning. What stands still is
 * painted parts for the summer's one mesh (./summer-pack.ts); the blades of all the pinwheels are one instanced mesh more.
 * Nothing of it has a collider and nothing lies on a way: she walks as she always did.
 */
import * as THREE from 'three';
import { paint, type Part } from './landmarks';
import { PATHS } from './layout';
import { gardenTrees, LOLLY } from './scenery';
import { groundFree } from './life';
import type { Collider } from './terrain';

type Spot = { readonly x: number; readonly z: number };

/** The beds of strawberries, on the meadows by the ways. */
export const BERRIES: readonly Spot[] = [{ x: 30.7, z: 5 }, { x: 46, z: -14 }, { x: -30, z: -38 }, { x: -30, z: 6 }, { x: 27, z: 29.5 }, { x: -28, z: 26 }];
/** The ice-cream cart, ahead of her as she comes in. */
export const CART: Spot = { x: 35.1, z: -11.6 };
/** The picnic by the river, on the mill's bank. */
export const PICNIC: Spot = { x: 15, z: 36 };
/** m: what each takes of the ground (the flowers and the grass keep out of it). */
export const BERRIES_R = 0.9, CART_R = 1.4, PICNIC_R = 1.6, WHEEL_R = 0.55;
/** The blades of a pinwheel: five, so that it never reads as a cross at rest. */
export const BLADES = 5;
/** m: a pinwheel stands this far from the middle line of a way, its hub this high; one every this far along a way. */
const WHEEL_OFF = 1.9, HUB = 1.35, WHEEL_STEP = 9, WHEELS = 16;

/** Where the pinwheels stand: along the ways, on their two sides in turn, turned to face the way. */
export function pinwheelSpots(blocked: readonly Collider[]): (Spot & { yaw: number })[] {
  const out: (Spot & { yaw: number })[] = [];
  let side = 1;
  for (const path of PATHS) for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
    for (let d = WHEEL_STEP / 2; d < len && out.length < WHEELS; d += WHEEL_STEP) {
      side = -side;
      const x = a.x + ((b.x - a.x) * d) / len + nx * WHEEL_OFF * side, z = a.z + ((b.z - a.z) * d) / len + nz * WHEEL_OFF * side;
      const clear = [BERRIES, [CART, PICNIC]].flat().every((t) => Math.hypot(t.x - x, t.z - z) > 2);
      if (clear && groundFree(x, z, blocked)) out.push({ x, z, yaw: Math.atan2(-nx * side, -nz * side) });
    }
  }
  return out;
}

/** The ground the summer's things take, for the flowers and the grass to keep out of. */
export function summerGround(wheels: readonly Spot[]): Collider[] {
  return [
    ...BERRIES.map((t) => ({ ...t, r: BERRIES_R })), { ...CART, r: CART_R }, { ...PICNIC, r: PICNIC_R },
    ...wheels.map((t) => ({ x: t.x, z: t.z, r: WHEEL_R })),
  ];
}

const RED = '#e8364f', SEED = '#ffe08a', LEAF = '#4fae4a', CREAM = '#fff4ea', ROSE = '#ff9ec4', MINT = '#8fe0c0';
const WAFER = '#e8a85c', BLUE = '#5cc8ff', SUN = '#ffc93c', WOOD = '#a86a3c', RIND = '#3f9a4a', LEMON = '#ffd84a';
const stand = (parts: Part[], x: number, y: number, z: number): Part[] => parts.map(([g, c]) => [g.translate(x, y, z), c]);

/** A candy strawberry standing on its point, `s` times 0.45 m tall: red with seeds, a cap of leaves. */
function strawberry(s: number): Part[] {
  const out: Part[] = [
    [new THREE.ConeGeometry(0.2, 0.3, 8).rotateX(Math.PI).translate(0, 0.15, 0), RED],
    [new THREE.SphereGeometry(0.2, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.3, 0), RED],
    [new THREE.ConeGeometry(0.16, 0.08, 5).translate(0, 0.45, 0), LEAF],
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3, y = i % 2 ? 0.2 : 0.29, r = 0.2 * Math.min(1, y / 0.3);
    out.push([new THREE.OctahedronGeometry(0.025).translate(Math.cos(a) * r, y, Math.sin(a) * r), SEED]);
  }
  return out.map(([g, c]) => [g.scale(s, s, s), c]);
}

/** A bed: four berries among flat leaves. */
function bed(): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    out.push([new THREE.SphereGeometry(0.28, 6, 3).scale(1.3, 0.16, 0.8).rotateY(-a).translate(Math.cos(a) * 0.45, 0.07, Math.sin(a) * 0.45), LEAF]);
  }
  out.push(...stand(strawberry(1.25), 0, 0.03, 0), ...stand(strawberry(1), 0.46, 0, 0.2), ...stand(strawberry(0.85), -0.4, 0, 0.34), ...stand(strawberry(0.9), -0.12, 0, -0.5));
  return out;
}

/** A cone of ice cream standing in its holder, its scoop on top. */
const cone = (color: string): Part[] => [
  [new THREE.ConeGeometry(0.13, 0.42, 8).rotateX(Math.PI).translate(0, 0.21, 0), WAFER],
  [new THREE.IcosahedronGeometry(0.17, 1).translate(0, 0.5, 0), color],
];

/** The cart: a box on two wheels with a handle, three cones on it, an umbrella of eight stripes over it. */
function cart(): Part[] {
  const out: Part[] = [
    [new THREE.BoxGeometry(1.7, 0.75, 0.95).translate(0, 0.78, 0), MINT],
    [new THREE.BoxGeometry(1.82, 0.12, 1.06).translate(0, 1.2, 0), CREAM],
    [new THREE.BoxGeometry(1.72, 0.14, 0.97).translate(0, 0.72, 0), ROSE],
    [new THREE.BoxGeometry(0.6, 0.06, 0.06).translate(1.12, 1.1, 0), WOOD],
    [new THREE.BoxGeometry(0.1, 0.5, 0.1).translate(-0.7, 0.25, 0), WOOD],
    [new THREE.CylinderGeometry(0.045, 0.045, 1.6, 6).translate(-0.55, 2, -0.2), CREAM],
  ];
  for (const z of [-0.52, 0.52]) {
    out.push([new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14).rotateX(Math.PI / 2).translate(0.45, 0.36, z), ROSE]);
    out.push([new THREE.CylinderGeometry(0.12, 0.12, 0.14, 8).rotateX(Math.PI / 2).translate(0.45, 0.36, z), CREAM]);
  }
  [ROSE, CREAM, '#8a5230'].forEach((color, i) => out.push(...stand(cone(color), 0.05 + i * 0.36, 1.24, 0.12)));
  for (let i = 0; i < 8; i++) {
    out.push([new THREE.ConeGeometry(1.15, 0.5, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4).translate(-0.55, 2.95, -0.2), i % 2 ? CREAM : RED]);
  }
  out.push([new THREE.IcosahedronGeometry(0.09, 0).translate(-0.55, 3.25, -0.2), SUN]);
  // a great cone on its side: what the cart sells, read from afar
  out.push(...cone(ROSE).map(([g, c]) => [g.scale(1.6, 1.6, 1.6).translate(-1.2, 0, 0.55), c] as Part));
  return out;
}

/** A slice of watermelon lying on its flat side: half a disc of rind, the red inside it, seeds. */
function slice(): Part[] {
  const out: Part[] = [
    [new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10, 1, false, -Math.PI / 2, Math.PI).translate(0, 0.05, 0), RIND],
    [new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10, 1, false, -Math.PI / 2, Math.PI).translate(0, 0.06, 0), '#ff5a6e'],
  ];
  for (const [x, z] of [[-0.14, 0.08], [0.02, 0.16], [0.15, 0.08]]) out.push([new THREE.OctahedronGeometry(0.03).translate(x, 0.13, z), '#3a2418']);
  return out;
}

/** The picnic: a checked blanket, slices of watermelon, a jug of lemonade and two glasses with straws. */
function picnic(): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) out.push([new THREE.BoxGeometry(0.4, 0.04, 0.4).translate((i - 2.5) * 0.4, 0.05, (k - 2.5) * 0.4), (i + k) % 2 ? CREAM : RED]);
  out.push(...stand(slice().map(([g, c]) => [g.scale(1.3, 1.3, 1.3), c] as Part), -0.55, 0.07, -0.3), ...stand(slice().map(([g, c]) => [g.rotateY(1.9).scale(1.3, 1.3, 1.3), c] as Part), -0.3, 0.07, 0.5));
  out.push(
    [new THREE.CylinderGeometry(0.2, 0.25, 0.55, 10).translate(0.45, 0.34, -0.2), LEMON],
    [new THREE.TorusGeometry(0.2, 0.03, 6, 12).rotateX(Math.PI / 2).translate(0.45, 0.62, -0.2), CREAM],
    [new THREE.TorusGeometry(0.16, 0.035, 6, 10, Math.PI).rotateZ(-Math.PI / 2).translate(0.67, 0.36, -0.2), CREAM],
  );
  for (const [x, z, color] of [[0.3, 0.45, ROSE], [0.75, 0.3, BLUE]] as const) {
    out.push([new THREE.CylinderGeometry(0.11, 0.09, 0.3, 8).translate(x, 0.22, z), color]);
    out.push([new THREE.CylinderGeometry(0.018, 0.018, 0.34, 4).rotateZ(-0.4).translate(x + 0.07, 0.46, z), CREAM]);
  }
  return out;
}

/** A pair of cherries on their stems, hanging from y = 0. */
function cherries(): Part[] {
  const out: Part[] = [];
  for (const side of [-1, 1]) {
    out.push([new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4).rotateZ(side * 0.4).translate(side * 0.1, -0.22, 0), LEAF]);
    out.push([new THREE.DodecahedronGeometry(0.19).translate(side * 0.2, -0.52, 0), '#c81e46']);
  }
  out.push([new THREE.SphereGeometry(0.14, 6, 4).scale(1.4, 0.2, 0.8).translate(0.14, 0.02, 0), LEAF]);
  return out;
}

/** All that stands still, on the ground `groundY`: the parts of the summer's mesh (./summer-pack.ts). */
export function summerThings(groundY: (x: number, z: number) => number, wheels: readonly (Spot & { yaw: number })[]): Part[] {
  const parts: Part[] = [];
  const put = (made: Part[], t: Spot) => parts.push(...stand(made, t.x, groundY(t.x, t.z), t.z));
  BERRIES.forEach((t) => put(bed(), t));
  put(cart().map(([g, c]) => [g.rotateY(0.5), c] as Part), CART);
  put(picnic(), PICNIC);
  // two pairs a tree, under its candy, one each side of the stick
  for (const t of gardenTrees()) for (const side of [-1, 1]) {
    const x = t.x + Math.cos(t.rot ?? 0) * side * 0.55 * t.s, z = t.z - Math.sin(t.rot ?? 0) * side * 0.55 * t.s;
    parts.push(...cherries().map(([g, c]) => [g.rotateY(t.rot ?? 0).translate(x, groundY(t.x, t.z) + (LOLLY.h - LOLLY.r * 0.45) * t.s, z), c] as Part));
  }
  for (const w of wheels) {
    put([[new THREE.CylinderGeometry(0.025, 0.035, HUB, 5).translate(0, HUB / 2, 0), CREAM]], w);
    put([[new THREE.IcosahedronGeometry(0.07, 0).translate(Math.sin(w.yaw) * 0.08, HUB, Math.cos(w.yaw) * 0.08), SUN]], w);
  }
  return parts;
}

/** The five blades of a pinwheel round its hub at the origin, in the plane across +z, each a curved sail of its colour. */
export function rotorGeometry(): THREE.BufferGeometry {
  const colours = [RED, SUN, BLUE, '#7bd36a', '#b78bff'];
  const parts: Part[] = Array.from({ length: BLADES }, (_, i) => {
    const sail = new THREE.BufferGeometry();
    sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.58, 0.03, 0, 0.42, 0.37, 0.1], 3));
    sail.computeVertexNormals();
    return [sail.rotateZ((i / BLADES) * Math.PI * 2), colours[i]];
  });
  const geo = paint(parts);
  for (const [g] of parts) g.dispose();
  return geo;
}

export interface Pinwheels {
  readonly mesh: THREE.InstancedMesh;
  update(time: number): void;
}

/** The blades of every pinwheel as one instanced mesh, turning. */
export function buildPinwheels(scene: THREE.Scene, wheels: readonly (Spot & { yaw: number })[], groundY: (x: number, z: number) => number): Pinwheels {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  material.userData.noSnow = true;
  const mesh = new THREE.InstancedMesh(rotorGeometry(), material, Math.max(1, wheels.length));
  mesh.name = 'summer-pinwheels';
  mesh.userData.noSnow = true;
  mesh.count = wheels.length;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0), axle = new THREE.Vector3(0, 0, 1);
  const update = (time: number) => {
    wheels.forEach((w, i) => {
      q.setFromAxisAngle(up, w.yaw).multiply(spin.setFromAxisAngle(axle, time * 2.2 + i * 1.3));
      p.set(w.x + Math.sin(w.yaw) * 0.06, groundY(w.x, w.z) + HUB, w.z + Math.cos(w.yaw) * 0.06);
      mesh.setMatrixAt(i, m4.compose(p, q, one));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return { mesh, update };
}
