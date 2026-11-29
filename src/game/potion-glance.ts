/**
 * The glance at a potion's place (part C2b of the cauldron): the first time a visit she comes to the place's foot
 * (PotionPlace.around), the camera looks up at what the potion opens - the chest on the sea's arch, the lollipop on the
 * cake, the star on the sky's islet - for GLANCE_S, so the child sees what the potion is for while the cat tells of it.
 * Only while the places are on, the place not taken, nothing else holding the controls or the camera, and only as she
 * walks in: put there (a teleport of the walkthrough's measures, a scene) she gets no glance until she has left the foot.
 */
import type * as THREE from 'three';
import { WORLD_POTIONS } from './cauldron';
import type { Game } from './context';
import type { PotionPlace } from './potion-place';

/** s: how long the camera looks at the goal. */
export const GLANCE_S = 3;

/** The glance of `place` at `goal`: call it from the world's frame. */
export function createGlance(g: Pick<Game, 'cam' | 'busy' | 'hero'>, place: Pick<PotionPlace, 'taken' | 'around'>, goal: THREE.Vector3): (dt: number) => void {
  let done = false, left = 0, wasIn = true, walked = false;
  const hp = g.hero.root.position, was = hp.clone();
  return (dt) => {
    // in at the foot now by walking from outside it (not put there: over 1 m a frame)
    const isIn = place.around();
    if (!isIn) walked = false; else if (!wasIn) walked = Math.hypot(hp.x - was.x, hp.z - was.z) < 1;
    wasIn = isIn; was.copy(hp);
    if (left > 0) {
      left -= dt;
      if (left <= 0 || g.busy) { left = 0; if (g.cam.focus === goal) g.cam.focus = null; }
      return;
    }
    if (done || !walked || !WORLD_POTIONS.on || place.taken() || g.busy || g.cam.focus) return;
    done = true; left = GLANCE_S; g.cam.focus = goal;
  };
}
