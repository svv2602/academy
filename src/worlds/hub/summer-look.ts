import * as THREE from 'three';
import { berryBasketParts, buildSeasonPack, sunflowerParts } from '../../game/season-things';
import { FIR, firAt } from './winter-look';

/**
 * The hub in its summer of its own (WORLD-31; the customer 2026-12-12: «да, добавляем летние детали после весны и
 * осени - можно менять лето»; docs/worlds/seasons.md «Облик по местах»: «Древо в полной зелени»):
 *   - the Tree's crown in full green on every look (./tree-look.ts summerTone; how many clumps a look has is kept);
 *   - three sunflowers and a basket of bilberries where the fir of the winter stands (./winter-look.ts FIR), between
 *     the arches of the sweets and the sky, past the wicket of the glade: one pack, one draw call, no shadow
 *     (src/game/season-things.ts), the same shapes as the first world's summer.
 * The hub's season is taken as it is entered (src/game/travel.ts enterSeason): built once, never changed inside it.
 */

/** m: how tall the sunflowers stand, from the middle of the glade outward (lower than her eyes: no wall before the camera). */
export const HUB_SUNFLOWER_H = [1.3, 1.15, 1.0] as const;
/** m: the collider of the sunflowers and the basket (the fir's place, a little smaller). */
export const HUB_SUMMER_BLOCK = 0.9;

/** Lays the hub's summer things; `block(x, z, r)` gets their collider. Returns the pack. */
export function buildHubSummer(scene: THREE.Scene, block: (x: number, z: number, r: number) => void): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const { x, z } = firAt();
  // toward the middle of the glade (the Tree) and across it
  const inA = FIR.a + Math.PI, fx = Math.sin(inA), fz = Math.cos(inA), sx = Math.cos(inA), sz = -Math.sin(inA);
  // the basket a step nearer the middle, its handle across her way in
  berryBasketParts(parts, x + fx * 0.55, 0, z + fz * 0.55, inA);
  // the sunflowers in a row behind it, their faces to the middle of the glade
  HUB_SUNFLOWER_H.forEach((h, i) => {
    const side = (i - 1) * 0.42, off = -0.25 - (i % 2) * 0.2;
    sunflowerParts(parts, x + sx * side + fx * off, 0, z + sz * side + fz * off, h, inA + (i - 1) * 0.25);
  });
  block(x, z, HUB_SUMMER_BLOCK);
  return buildSeasonPack(scene, parts, 'hub-summer-pack');
}
