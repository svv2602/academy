/**
 * The Sky Islands in their winter (WORLD-31, docs/worlds/seasons.md «Облик по местам»: `sky-winter`, the snow caps of the
 * islands, the northern lights in the dome at night): the snow of the shaders on what faces the sky - the rocks' tops, the
 * castle, the windmills, the observatory, the trees and the ground (src/game/snow.ts, no draw call). The clouds stay as
 * they are - the bridges' decks, the rails, the sea of clouds, the sky's clouds and the white clouds of Pip's command are
 * whiter than any snow and would only grey. The islands' flowers and grass are under the snow: hidden, their calls taken
 * by the winter's pack (./winter-pack.ts). The light (./magic.ts WINTER_LIGHT), the snowflakes (./life.ts) and the
 * lights in the dome (src/game/meadow/meadow.ts `uAurora`) are laid by the world as it builds.
 */
import * as THREE from 'three';
import { coverScene } from '../../game/snow';
import { CLOUDS_MESH, FLOWERS_MESH, GRASS_MESH } from './life';

/**
 * What of the scene takes no snow by its name: the clouds of every kind, and the ground - its snow is in its own colours
 * (./terrain.ts WINTER_GROUND), colder than the clouds, its ways and its rim drawn.
 */
export const BARE: ReadonlySet<string> = new Set(['sky-ground', 'cloud-bridges', 'cloud-gap-deck', 'cloud-rails', 'cloud-puffs', 'cloud-sea', CLOUDS_MESH, 'white-clouds-letters', 'secret-clouds', 'ledge-cloud']);
/** The creatures of the islands (./creatures.ts, instanced meshes `sky-<kind>`): everyone living stays as they are. */
export const LIVING: ReadonlySet<string> = new Set(['sky-bird', 'sky-lamb']);
/** What the winter hides: under the snow. */
export const UNDER_SNOW: readonly string[] = [FLOWERS_MESH, GRASS_MESH];

/**
 * Lays the winter on the islands once everything stands (after the magic: it gives the ground a material of its own);
 * `skip` names the heroine, the cat and the characters. Returns how many materials took the snow.
 */
export function dressSkyWinter(scene: THREE.Scene, skip: (o: THREE.Object3D) => boolean): number {
  const copies = new Map<THREE.Material, THREE.Material>();
  // a cloud may wear the painted material of the castle and the mills (./landmarks.ts paintMaterial): it gets a copy of
  // its own, bare - a thing left bare keeps its material bare everywhere (src/game/snow.ts), the castle would lose its snow
  const copy = (m: THREE.Material) => {
    let c = copies.get(m);
    if (!c) {
      c = m.clone();
      c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;   // clone() leaves them
      c.userData.noSnow = true;
      copies.set(m, c);
    }
    return c;
  };
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (UNDER_SNOW.includes(o.name)) o.visible = false;
    if (BARE.has(o.name)) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
    if (BARE.has(o.name) || LIVING.has(o.name)) o.userData.noSnow = true;
  });
  return coverScene(scene, skip);
}
