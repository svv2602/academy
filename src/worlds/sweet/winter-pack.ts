/**
 * The things of the winter of the Sweet Land (WORLD-31 step 4, docs/worlds/seasons.md: candy canes, a snowman of
 * marshmallow - one pack a place): drifts of powdered sugar, candy canes round the square, the marshmallow snowman and,
 * once Pastila's snowflake is made whole (its sticker in the save), the sugar snowflake standing by her. One geometry of
 * vertex colours under one material: one draw call, built once on the entry into the winter. Its colours are its own:
 * no snow of the shader on it (src/game/snow.ts).
 */
import * as THREE from 'three';
import { paint, type Part } from './landmarks';
import { ZONES } from './layout';

type Spot = { readonly x: number; readonly z: number };
const by = (x: number, z: number): Spot => ({ x: ZONES.square.x + x, z: ZONES.square.z + z });

/** The marshmallow snowman, west of the square. */
export const SNOWMAN = { ...by(-5, -7), r: 0.7 } as const;
/** The candy canes: where each stands and the way its crook looks. */
export const CANES: readonly (Spot & { facing: number })[] = [
  { ...by(-6.5, 1.5), facing: 0.4 }, { ...by(-8, -4), facing: 2.1 }, { ...by(5.5, 5.5), facing: -0.6 },
  { ...by(-3, 9), facing: 1.4 }, { ...by(7.5, -9), facing: 3.4 }, { ...by(-9, 7), facing: -2 },
];
/** The drifts of powder: x, z, radius, height. */
export const DRIFTS: readonly (Spot & { r: number; h: number })[] = [
  { ...by(-7.5, -9.5), r: 1.3, h: 0.35 }, { ...by(-9.5, 2), r: 1.1, h: 0.3 }, { ...by(8.5, 7), r: 1.4, h: 0.35 },
  { ...by(-5.5, 11), r: 1.2, h: 0.3 }, { ...by(3, -12), r: 1.5, h: 0.4 },
];
/** The snowflake made whole: by Pastila, on her right as she is seen from the way in. */
export const SNOWFLAKE = by(5, -5);

const POWDER = '#eef1fb', CANE_RED = '#d63a54', CANE_WHITE = '#f4ecf0', MARSH = '#f7eef0', MARSH_PINK = '#f7b6cd',
  CHOC = '#5a3320', CARROT = '#ff8a2a', PINK = '#f27cae', LILAC = '#a67cf0';
/** m: a cane's height, up to its crook. */
const CANE_H = 1.5;

/** A candy cane at the origin: stripes up the stick, a half ring for its crook. */
function cane(): Part[] {
  const out: Part[] = [];
  const bands = 8, h = CANE_H / bands, r = 0.09;
  for (let i = 0; i < bands; i++) out.push([new THREE.CylinderGeometry(r, r, h, 7).translate(0, h * (i + 0.5), 0), i % 2 ? CANE_WHITE : CANE_RED]);
  const hook = 0.25, turn = Math.PI / 5;
  for (let i = 0; i < 5; i++) out.push([new THREE.TorusGeometry(hook, r, 7, 3, turn).rotateZ(i * turn).translate(hook, CANE_H, 0), i % 2 ? CANE_WHITE : CANE_RED]);
  return out;
}

/** A marshmallow: a squat round cylinder with soft ends, its middle at y. */
function puff(r: number, h: number, y: number, color: string): Part[] {
  return [
    [new THREE.CylinderGeometry(r, r, h * 0.7, 12).translate(0, y, 0), color],
    [new THREE.CylinderGeometry(r * 0.78, r, h * 0.15, 12).translate(0, y + h * 0.425, 0), color],
    [new THREE.CylinderGeometry(r, r * 0.78, h * 0.15, 12).translate(0, y - h * 0.425, 0), color],
  ];
}

/** The snowman of three marshmallows at the origin, its face along +z. */
function snowman(): Part[] {
  const out: Part[] = [...puff(0.55, 0.6, 0.3, MARSH), ...puff(0.42, 0.48, 0.82, MARSH_PINK), ...puff(0.31, 0.4, 1.24, MARSH)];
  for (const y of [0.72, 0.92]) out.push([new THREE.SphereGeometry(0.055, 6, 4).translate(0, y, 0.43), CHOC]);
  for (const s of [-1, 1]) out.push([new THREE.SphereGeometry(0.045, 6, 4).translate(s * 0.11, 1.3, 0.3), CHOC]);
  out.push([new THREE.ConeGeometry(0.055, 0.24, 6).rotateX(Math.PI / 2).translate(0, 1.2, 0.42), CARROT]);
  out.push([new THREE.CylinderGeometry(0.2, 0.22, 0.2, 10).translate(0, 1.55, 0), LILAC]);
  out.push([new THREE.CylinderGeometry(0.32, 0.32, 0.04, 12).translate(0, 1.46, 0), LILAC]);
  return out;
}

/** The sugar snowflake of six arms on a stick, standing at the origin, facing +z. */
function snowflake(): Part[] {
  const out: Part[] = [[new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6).translate(0, 0.45, 0), CANE_WHITE]];
  const y = 1.35;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const arm = (g: THREE.BufferGeometry, color: string): Part => [g.rotateZ(a).translate(0, y, 0), color];
    out.push(arm(new THREE.BoxGeometry(0.11, 0.52, 0.09).translate(0, 0.26, 0), PINK));
    for (const s of [-1, 1]) out.push(arm(new THREE.BoxGeometry(0.06, 0.2, 0.08).translate(0, 0.08, 0).rotateZ(s * -0.8).translate(0, 0.28, 0), LILAC));
    out.push(arm(new THREE.SphereGeometry(0.07, 7, 5).translate(0, 0.52, 0), LILAC));
  }
  out.push([new THREE.CylinderGeometry(0.15, 0.15, 0.13, 12).rotateX(Math.PI / 2).translate(0, y, 0), '#ffd35c']);
  return out;
}

/** The parts turned by `facing` and stood at x, z on the ground y. */
const stand = (parts: Part[], x: number, y: number, z: number, facing = 0): Part[] =>
  parts.map(([g, c]) => [g.rotateY(facing).translate(x, y, z), c]);

export interface SweetWinterPlaces {
  groundY(x: number, z: number): number;
  /** Pastila's snowflake is made whole: it stands by her. */
  made: boolean;
}

/** The winter's things of the Sweet Land as one mesh. */
export function buildSweetWinterPack(scene: THREE.Scene, p: SweetWinterPlaces): THREE.Mesh {
  const parts: Part[] = [];
  for (const d of DRIFTS) parts.push([new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(d.r, d.h, d.r * 0.8).translate(d.x, p.groundY(d.x, d.z) - 0.05, d.z), POWDER]);
  for (const c of CANES) parts.push(...stand(cane(), c.x, p.groundY(c.x, c.z), c.z, c.facing));
  // the snowman looks to the middle of the square
  parts.push(...stand(snowman(), SNOWMAN.x, p.groundY(SNOWMAN.x, SNOWMAN.z), SNOWMAN.z, Math.atan2(ZONES.square.x - SNOWMAN.x, ZONES.square.z - SNOWMAN.z)));
  if (p.made) parts.push(...stand(snowflake(), SNOWFLAKE.x, p.groundY(SNOWFLAKE.x, SNOWFLAKE.z), SNOWFLAKE.z));
  const geo = paint(parts);
  for (const [g] of parts) g.dispose();
  geo.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true });
  material.userData.noSnow = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'winter-pack';
  mesh.userData.noSnow = true;
  mesh.receiveShadow = true;     // casts none: a shadow would be a draw call more in the sun's pass
  scene.add(mesh);
  return mesh;
}
