/**
 * Room for the cat's line over a motion game. The cat's reply can run to two lines (a banner as tall as ≈ 24 % of the screen
 * at the phone's size), and the numbers over the targets must stay under it: a view whose labels reach into the banner is
 * a test failure (each world's `*.test.ts` calls `labelTopFrac`). The camera is the task camera of src/game/camera.ts
 * (target, yaw, pitch, dist), the lens the game's own (src/core/renderer.ts `fovFor`).
 */
import * as THREE from 'three';

/** The lens: src/core/renderer.ts `fovFor` (a module with the page in it, so the number is copied here). */
const fovFor = (aspect: number): number => (aspect < 1 ? 70 : 55);

/** The share of the screen's height from the top that the two-line banner of the cat covers (measured on 832x384: 0.235). */
export const BANNER_FRAC = 0.235;
/** The least gap, as a share of the height, between the banner and the top of a label. */
export const BANNER_GAP = 0.02;

export interface Eye { target: THREE.Vector3; yaw: number; pitch: number; dist: number }

/** Where the top of a label at `top` lies from the top of the screen, 0 at the top edge and 1 at the bottom (negative: above the screen). */
export function labelTopFrac(eye: Eye, top: THREE.Vector3, aspect = 832 / 384): number {
  const cam = new THREE.PerspectiveCamera(fovFor(aspect), aspect, 0.1, 500);
  cam.position.set(
    eye.target.x + Math.sin(eye.yaw) * Math.cos(eye.pitch) * eye.dist,
    eye.target.y + Math.sin(eye.pitch) * eye.dist,
    eye.target.z + Math.cos(eye.yaw) * Math.cos(eye.pitch) * eye.dist);
  cam.lookAt(eye.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return (1 - top.clone().project(cam).y) / 2;
}

/** Whether labels topping at `top` clear the banner. */
export const clearsBanner = (eye: Eye, top: THREE.Vector3, aspect?: number): boolean => labelTopFrac(eye, top, aspect) >= BANNER_FRAC + BANNER_GAP;
