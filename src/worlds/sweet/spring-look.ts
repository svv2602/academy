/**
 * The Sweet Land in its spring (WORLD-31 step 5, docs/worlds/seasons.md «Облик по местам»: candy trees in blossom, the land
 * paler and fresher): a clear light with a green bounce from the ground; the mint among the sugar is the ground's own
 * (./terrain.ts), the petals in the air are the specks round her (./life.ts), the blossom is the season's pack
 * (./spring-pack.ts). No shader of a season changes anything here: the land has no leaves of its own.
 */
import * as THREE from 'three';

/** The lights' colours in the spring. */
export const SWEET_SPRING_LIGHT = { sun: '#fff6e8', sky: '#f1f6ff', ground: '#d0e8a8' } as const;

export function dressSweetSpring(scene: THREE.Scene, sun: THREE.DirectionalLight): void {
  sun.color.set(SWEET_SPRING_LIGHT.sun);
  scene.traverse((o) => {
    if (o instanceof THREE.HemisphereLight) { o.color.set(SWEET_SPRING_LIGHT.sky); o.groundColor.set(SWEET_SPRING_LIGHT.ground); }
  });
}
