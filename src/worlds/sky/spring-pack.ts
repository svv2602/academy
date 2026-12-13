/**
 * The things of the spring of the Sky Islands (WORLD-31, docs/worlds/seasons.md «Облик по местам»): birdhouses on posts
 * beside the trees of the windmill and the castle islands (the pier's has none), nests with eggs at the feet of trees (where the winter's
 * drifts lie: ./winter-pack.ts `skyDrifts`). One geometry of vertex colours under one material: one draw call, built once
 * on the entry into the spring - in place of the pebbles of the grass (./spring-look.ts). Once Veterok's «Шпаківня» is
 * done (./spring-request.ts), his own birdhouse stands by him with two birds on its roof (`house`).
 */
import * as THREE from 'three';
import { buildSeasonPack, placeAt as m4, seasonPart as part } from '../../game/season-things';
import { ISLANDS, type Place } from './layout';
import { placeTrees } from './scenery';
import { skyDrifts } from './winter-pack';
import { birdGeometry } from './creatures';
import { skyPerch } from './autumn-pack';
import { SPRING_FLOCK } from './spring-request';

const WALL = SPRING_FLOCK.house!.wall, ROOF = SPRING_FLOCK.house!.roof, HOLE = '#3a2a24', POST = SPRING_FLOCK.rail;
const NEST = '#9a7048', EGG = '#cfe8ff';

/** m: a birdhouse stands this far beside its tree, round its island. */
export const HOUSE_OFF = 1.3;
/** How many of the trees of each island hold a birdhouse. */
export const HOUSES_AN_ISLAND = 2;
/** How many nests lie at the feet of trees. */
export const NESTS = 4;

/** The birdhouses: beside the first trees of the windmill and the castle islands, round the island from each tree. */
export function skyBirdhouses(trees: readonly (Place & { s: number })[] = placeTrees().trees): { x: number; z: number; facing: number }[] {
  return (['mills', 'castle'] as const).flatMap((id) => {
    const c = ISLANDS[id];
    return trees.filter((t) => Math.hypot(t.x - c.x, t.z - c.z) < c.r).slice(0, HOUSES_AN_ISLAND).map((t) => {
      const d = Math.hypot(t.x - c.x, t.z - c.z) || 1, ux = (t.x - c.x) / d, uz = (t.z - c.z) / d;
      // its hole toward the island's middle, where the ways are
      return { x: t.x + uz * HOUSE_OFF * t.s, z: t.z - ux * HOUSE_OFF * t.s, facing: Math.atan2(-ux, -uz) };
    });
  });
}

/** A birdhouse on its post at x, z (ground y), its hole toward `facing`: post, box, roof, hole. */
function birdhouse(parts: THREE.BufferGeometry[], x: number, y: number, z: number, facing: number, post = 1.4) {
  const fx = Math.sin(facing), fz = Math.cos(facing);
  parts.push(part(new THREE.CylinderGeometry(0.05, 0.06, post, 6), POST, m4(x, y + post / 2, z)));
  parts.push(part(new THREE.BoxGeometry(0.5, 0.5, 0.45), WALL, m4(x, y + post + 0.25, z, facing)));
  parts.push(part(new THREE.ConeGeometry(0.43, 0.32, 4), ROOF, m4(x, y + post + 0.66, z, facing + Math.PI / 4)));
  parts.push(part(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10), HOLE, m4(x + fx * 0.235, y + post + 0.28, z + fz * 0.235, facing, 1, 1, 1, Math.PI / 2)));
}

export interface SkySpringPackOptions {
  groundY(x: number, z: number): number;
  /** Veterok's place and heading, when his «Шпаківня» is done (its sticker in the save): his birdhouse stands by him. */
  house?: { x: number; z: number; heading: number } | null;
}

/** The spring's things of the islands as one mesh named `spring-pack`. */
export function buildSkySpringPack(scene: THREE.Scene, o: SkySpringPackOptions): THREE.Mesh {
  const { groundY } = o;
  const parts: THREE.BufferGeometry[] = [];
  const trees = placeTrees().trees;
  for (const { x, z, facing } of skyBirdhouses(trees)) birdhouse(parts, x, groundY(x, z), z, facing);
  // the nests: a low bowl of twigs with three pale-blue eggs in it
  skyDrifts(trees).slice(0, NESTS).forEach(([x, z]) => {
    const y = groundY(x, z);
    parts.push(part(new THREE.CylinderGeometry(0.3, 0.2, 0.14, 10, 1, true), NEST, m4(x, y + 0.07, z)));
    parts.push(part(new THREE.CircleGeometry(0.22, 10), NEST, m4(x, y + 0.03, z, 0, 1, 1, 1, -Math.PI / 2)));
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + x;
      parts.push(part(new THREE.SphereGeometry(0.07, 8, 6), EGG, m4(x + Math.cos(a) * 0.09, y + 0.1, z + Math.sin(a) * 0.09, 0, 1, 1.3, 1)));
    }
  });
  if (o.house) {
    const { x, z, facing } = skyPerch(o.house.x, o.house.z, o.house.heading), y = groundY(x, z);
    birdhouse(parts, x, y, z, facing + Math.PI, 1.2);
    for (const s of [-1, 1]) {
      const bird = birdGeometry().scale(1.3, 1.3, 1.3), tint = new THREE.Color(s > 0 ? SPRING_FLOCK.other : '#ffffff');
      const col = bird.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * tint.r, col.getY(i) * tint.g, col.getZ(i) * tint.b);
      const ax = Math.cos(facing), az = -Math.sin(facing), g0 = (bird.index ? bird.toNonIndexed() : bird).applyMatrix4(m4(x + ax * s * 0.16, y + 1.2 + 0.62, z + az * s * 0.16, facing + Math.PI));
      for (const k of Object.keys(g0.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g0.deleteAttribute(k);
      if (!g0.getAttribute('normal')) g0.computeVertexNormals();
      parts.push(g0);
    }
  }
  return buildSeasonPack(scene, parts, 'spring-pack');
}
