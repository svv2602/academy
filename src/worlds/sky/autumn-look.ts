/**
 * The Sky Islands in their autumn (WORLD-31, docs/worlds/seasons.md «Облик по местам»: `sky-autumn-birds`, rusty crowns
 * and a wedge of birds leaving). The crowns, the grass and the wedge are built so as the world is (./scenery.ts
 * AUTUMN_CROWNS, ./life.ts AUTUMN_GRASS, ./creatures.ts WEDGE), the leaves in the air are the meadow's (SEASON_MOTES):
 * no shader of the leaves here - its mask of the green would take none of the islands' pink and lilac crowns. The flowers
 * have faded: hidden, their call taken by the autumn's pack (./autumn-pack.ts).
 */
import type * as THREE from 'three';
import { FLOWERS_MESH } from './life';

/** What the autumn hides: the flowers, faded. */
export const FADED: readonly string[] = [FLOWERS_MESH];

/** Lays the autumn on the islands once everything stands: hides what has faded; returns how many meshes it hid. */
export function dressSkyAutumn(scene: THREE.Scene): number {
  let n = 0;
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && FADED.includes(o.name)) { o.visible = false; n++; } });
  return n;
}
