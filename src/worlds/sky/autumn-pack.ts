/**
 * The things of the autumn of the Sky Islands (WORLD-31, docs/worlds/seasons.md «Облик по местам»): heaps of fallen leaves
 * at the feet of the trees (where the winter's drifts lie: ./winter-pack.ts `skyDrifts`), haystacks by the trees of the
 * windmill island, pumpkins by the tree of the castle island where the winter's sled stands (`skySled`). One geometry of
 * vertex colours under one material: one draw call, built once on the entry into the autumn - in place of the islands'
 * flowers, which have faded (./autumn-look.ts): the sky has no call to spare (docs/worlds/seasons.md «Бюджет»). Once
 * Mertsal's «Відліт птахів» is done (./autumn-request.ts), a perch with the birds resting on it stands by him (`perch`).
 */
import * as THREE from 'three';
import { buildSeasonPack, placeAt as m4, seasonPart as part } from '../../game/season-things';
import { ISLANDS, type Place } from './layout';
import { placeTrees } from './scenery';
import { skyDrifts, skySled } from './winter-pack';
import { birdGeometry } from './creatures';
import { AUTUMN_FLOCK } from './autumn-request';

/** The leaves of the heaps, by turns; the hay, the pumpkins, their stems. */
export const LEAVES = ['#e2783a', '#f0a640', '#c8553a'] as const;
const HAY = '#e3c06a', HAY_DARK = '#c49a48', PUMPKIN = '#f08a2a', STEM = '#6a7a3a', PERCH = AUTUMN_FLOCK.rail;

/** A geometry with its own colours (its `color` attribute) placed by `at`, for the pack: no uv, as `seasonPart`'s. */
function own(geo: THREE.BufferGeometry, at: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(at);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (g !== geo) geo.dispose();
  return g;
}

/** m: a haystack stands this far beside its tree, round its island. */
export const HAY_OFF = 1.5;

/** The haystacks: beside the trees of the windmill island, round the island from each tree (as the sled by its tree). */
export function skyHaystacks(trees: readonly (Place & { s: number })[] = placeTrees().trees): { x: number; z: number }[] {
  const c = ISLANDS.mills;
  return trees.filter((t) => Math.hypot(t.x - c.x, t.z - c.z) < c.r).slice(0, 3).map((t) => {
    const d = Math.hypot(t.x - c.x, t.z - c.z) || 1, ux = (t.x - c.x) / d, uz = (t.z - c.z) / d;
    return { x: t.x - uz * HAY_OFF * t.s, z: t.z + ux * HAY_OFF * t.s };
  });
}

/** m: the perch stands this far to the side of Mertsal and this far behind him (away from where he is talked to). */
export const PERCH_SIDE = 1.6, PERCH_BACK = 0.6;
/** The birds resting on the perch of the request done. */
export const RESTING = 4;

/** The perch of the request done: beside a resident at x, z who looks `heading`, along his facing. */
export function skyPerch(x: number, z: number, heading: number): { x: number; z: number; facing: number } {
  const fx = Math.sin(heading), fz = Math.cos(heading), sx = Math.cos(heading), sz = -Math.sin(heading);
  return { x: x + sx * PERCH_SIDE - fx * PERCH_BACK, z: z + sz * PERCH_SIDE - fz * PERCH_BACK, facing: heading };
}

export interface SkyAutumnPackOptions {
  groundY(x: number, z: number): number;
  /** Mertsal's place and heading, when his «Відліт птахів» is done (its sticker in the save): the perch stands by him. */
  perch?: { x: number; z: number; heading: number } | null;
}

/** The autumn's things of the islands as one mesh named `autumn-pack`. */
export function buildSkyAutumnPack(scene: THREE.Scene, o: SkyAutumnPackOptions): THREE.Mesh {
  const { groundY } = o;
  const parts: THREE.BufferGeometry[] = [];
  const trees = placeTrees().trees;
  // the heaps of leaves: a low dome of one colour and a few leaves of another on it
  skyDrifts(trees).forEach(([x, z, r], k) => {
    const y = groundY(x, z) - 0.04, c = LEAVES[k % LEAVES.length], top = LEAVES[(k + 1) % LEAVES.length];
    parts.push(part(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), c, m4(x, y, z, x * 0.7, r * 0.8, 0.28, r * 0.65)));
    for (let i = 0; i < 3; i++) {
      const a = k * 1.7 + i * 2.1, d = r * 0.35;
      parts.push(part(new THREE.CircleGeometry(0.16, 5), top, m4(x + Math.cos(a) * d, y + 0.27, z + Math.sin(a) * d, a, 1, 1, 1, -Math.PI / 2 + 0.25)));
    }
  });
  // the haystacks: a round stack under a cone of hay
  for (const { x, z } of skyHaystacks(trees)) {
    const y = groundY(x, z);
    parts.push(part(new THREE.CylinderGeometry(0.62, 0.7, 0.75, 10), HAY, m4(x, y + 0.37, z)));
    parts.push(part(new THREE.ConeGeometry(0.66, 0.7, 10), HAY_DARK, m4(x, y + 1.08, z, 0.3)));
  }
  // the pumpkins: three by the castle's tree, where the winter's sled stands
  {
    const { x, z, facing } = skySled(trees);
    const sx = Math.cos(facing), sz = -Math.sin(facing);
    [[-0.5, 0.34], [0.25, 0.42], [0.85, 0.26]].forEach(([u, r], k) => {
      const px = x + sx * u, pz = z + sz * u, y = groundY(px, pz);
      parts.push(part(new THREE.SphereGeometry(r, 10, 7), PUMPKIN, m4(px, y + r * 0.75, pz, k, 1, 0.75, 1)));
      parts.push(part(new THREE.CylinderGeometry(0.03, 0.045, 0.14, 5), STEM, m4(px, y + r * 1.5 + 0.05, pz, 0, 1, 1, 1, 0.2)));
    });
  }
  if (o.perch) {
    const { x, z, facing } = skyPerch(o.perch.x, o.perch.z, o.perch.heading);
    const y = groundY(x, z), ax = Math.cos(facing), az = -Math.sin(facing), w = 2.2, h = 0.6;
    parts.push(part(new THREE.CylinderGeometry(0.06, 0.06, w, 8), PERCH, m4(x, y + h, z, facing + Math.PI / 2, 1, 1, 1, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))));
    for (const s of [-1, 1]) parts.push(part(new THREE.CylinderGeometry(0.05, 0.06, h, 6), PERCH, m4(x + ax * s * (w / 2), y + h / 2, z + az * s * (w / 2))));
    for (let k = 0; k < RESTING; k++) {
      const u = (k - (RESTING - 1) / 2) * 0.5, bird = birdGeometry().scale(1.4, 1.4, 1.4);
      const tint = new THREE.Color(k % 2 ? AUTUMN_FLOCK.other : '#ffffff'), col = bird.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * tint.r, col.getY(i) * tint.g, col.getZ(i) * tint.b);
      parts.push(own(bird, m4(x + ax * u, y + h + 0.04, z + az * u, facing)));
    }
  }
  return buildSeasonPack(scene, parts, 'autumn-pack');
}
