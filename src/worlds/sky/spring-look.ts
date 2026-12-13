/**
 * The Sky Islands in their spring (WORLD-31, docs/worlds/seasons.md «Облик по местам»): the crowns already blossom (the
 * islands' own BLOSSOM), the grass fresh (./life.ts SPRING_GRASS), petals in the air (the meadow's SEASON_MOTES.spring).
 * The pebbles and the little crystals in the grass are hidden: their call is taken by the spring's pack - birdhouses
 * and nests (./spring-pack.ts) - the sky has no call to spare (docs/worlds/seasons.md «Бюджет»).
 */
import type * as THREE from 'three';
import { STONES_MESH } from './life';

/** What the spring hides: the pebbles and crystals of the grass. */
export const SPRING_HIDDEN: readonly string[] = [STONES_MESH];

/** Lays the spring on the islands once everything stands: hides SPRING_HIDDEN; returns how many meshes it hid. */
export function dressSkySpring(scene: THREE.Scene): number {
  let n = 0;
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && SPRING_HIDDEN.includes(o.name)) { o.visible = false; n++; } });
  return n;
}
