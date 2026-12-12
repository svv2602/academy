/**
 * The Sweet Land in its autumn (WORLD-31 step 7, docs/worlds/seasons.md «Облик по местам»: a fair - flags, balloons, a
 * great cake at the square): a warm light of the afternoon; the caramel among the sugar is the ground's own
 * (./terrain.ts), the confetti in the air are the specks round her (./life.ts), the fair's things are the season's pack
 * (./autumn-pack.ts).
 */
import * as THREE from 'three';

/** The lights' colours in the autumn. */
export const SWEET_AUTUMN_LIGHT = { sun: '#ffeccc', sky: '#fff8ee', ground: '#ffe0b8' } as const;

export function dressSweetAutumn(scene: THREE.Scene, sun: THREE.DirectionalLight): void {
  sun.color.set(SWEET_AUTUMN_LIGHT.sun);
  scene.traverse((o) => {
    if (o instanceof THREE.HemisphereLight) { o.color.set(SWEET_AUTUMN_LIGHT.sky); o.groundColor.set(SWEET_AUTUMN_LIGHT.ground); }
  });
}
