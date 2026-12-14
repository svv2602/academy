/**
 * The perfumes of the dressing table and the shine of its powder (the customer 2026-12-10: «духи которыми можно
 * побрызгаться, пудру»; the plan the lead took 2026-12-14: sparks of the shared pool, not a draw call more).
 *
 * A perfume is a puff where she stands and then a trail of its colours behind her steps; it lasts until she leaves the
 * world and is never saved. The powder is saved with the make-up (./wardrobe.ts `faceOf`): a glint by her face now and
 * then, in every world, until «Умитися».
 */
import * as THREE from 'three';
import type { Save } from '../core/save';
import type { Sparks } from './fx';
import { faceOf } from './wardrobe';

/** The perfumes and the two colours of each: soft ones, apart from one another. */
export const SCENTS = {
  rose: ['#ff7aa8', '#ffc2d8'],
  berry: ['#b07cff', '#e0c4ff'],
  sea: ['#5fd0ff', '#c4f4ff'],
  candy: ['#ffd24d', '#7dffc0'],
} as const;
export type ScentId = keyof typeof SCENTS;
export const SCENT_IDS = Object.keys(SCENTS) as ScentId[];

/** Seconds between two sparks of the trail, and between two glints of the powder. */
const STEP = 0.09, GLINT = 0.45;
/** Her face, metres over her feet. */
const FACE_HEIGHT = 1.25;

let scent: ScentId | null = null;
let puffs = false;
/** The perfume on her now, or null. */
export const scentNow = (): ScentId | null => scent;
/** Sprays a perfume on her (the puff shows on the next frame); null - none. */
export function spray(id: ScentId | null): void { scent = id; puffs = id !== null; }
let dabbed = false;
/** The powder put on just now: a small cloud of it by her face on the next frame, close shot or not. */
export function dab(): void { dabbed = true; }

/** The effects of one game: `update` each frame, with her place and her size (a tiny or a giant heroine). */
export function createPerfume(save: Pick<Save, 'wardrobe'>, sparks: Pick<Sparks, 'burst'>, rng: () => number = Math.random) {
  const at = new THREE.Vector3(), last = new THREE.Vector3();
  let sinceStep = 0, sinceGlint = 0, n = 0;
  const near = (p: THREE.Vector3, up: number, wide: number) => at.set(p.x + (rng() - 0.5) * wide, p.y + up, p.z + (rng() - 0.5) * wide);
  return {
    update(dt: number, p: THREE.Vector3, size = 1, atMirror = false): void {   // atMirror: no glint into a close shot
      const moved = Math.hypot(p.x - last.x, p.z - last.z);
      last.copy(p);
      if (puffs && scent) {
        puffs = false;
        for (const colour of SCENTS[scent]) sparks.burst(near(p, FACE_HEIGHT * 0.8 * size, 0.2), colour, 14, 1.2);
      }
      if (dabbed) {
        dabbed = false;
        sparks.burst(near(p, FACE_HEIGHT * size, 0.2), '#fff0d8', 12, 0.5);
      }
      if (scent && moved > 0.002 && (sinceStep += dt) >= STEP) {
        sinceStep = 0;
        sparks.burst(near(p, (0.25 + rng() * 0.5) * size, 0.45), SCENTS[scent][n++ % 2], 4, 0.45);
      }
      if ((sinceGlint += dt) >= GLINT) {
        sinceGlint = 0;
        if (!atMirror && faceOf(save).powder) sparks.burst(near(p, (FACE_HEIGHT + rng() * 0.25) * size, 0.45), '#fff6d0', 1, 0.15);
      }
    },
  };
}
