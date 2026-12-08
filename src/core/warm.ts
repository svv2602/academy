/**
 * The warm-up of a world (the customer's «делаем все 4» of 2026-12-07 ≈22:58; the idea of 3DSceneRenderer): what a world
 * shows only later - a creature hidden till its event, a scene's model, a pack shown by a flag - is drawn once, unseen,
 * in the frame its world is first drawn in. A program compiles and a shadow map's depth program builds the first time
 * a thing is drawn, not when it is made: on a phone that was a frame of a quarter of a second at the moment the thing
 * first showed (the lesson of threejs-nanites: "compiled is not warm" - a thing the camera culls is never drawn).
 *
 * `warm.pending` asks for it; the frame (src/game/loop.ts) draws the scene once with everything hidden made visible and
 * nothing culled, and then, in the same frame, draws it as it is - so the picture of the warm-up never reaches the
 * screen. It is asked for by the first frame of the session (behind the start screen) and by the frame drawn behind the
 * closed frame of a change of world (src/game/travel.ts).
 *
 * Off until it is measured on the customer's phone (the lead's word of 2026-12-08: what drawing a whole scene uncut
 * costs there - seconds, or memory - is not known): `on` only with `&warm=1` in the address (the walkthrough:
 * E2E_WARM=1); turned on for everyone by one line once the measure says so.
 */
import type * as THREE from 'three';

export interface WarmMeasure {
  /** ms the warm-up's draw took (the programs it compiled with it). */
  ms: number;
  /** Things hidden that it showed for it, and things it drew outside the camera's view. */
  shown: number;
  unculled: number;
  /** Programs of the renderer before and after it. */
  programs: [number, number];
}

export const warm = {
  /** The warm-up is made at all (`&warm=1`). */
  on: false,
  pending: false,
  /** The warm-ups of the page, the latest last (at most 20). */
  done: [] as WarmMeasure[],
};

/** One draw of `scene` with everything in it visible and nothing culled; then all as it was. */
export function warmScene(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, now: () => number = () => performance.now()): WarmMeasure {
  const hidden: THREE.Object3D[] = [];
  const culled: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible) { hidden.push(o); o.visible = true; }
    if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
  });
  const before = renderer.info.programs?.length ?? 0;
  const t0 = now();
  try {
    renderer.render(scene, camera);
  } finally {
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  }
  const m: WarmMeasure = { ms: Math.round(now() - t0), shown: hidden.length, unculled: culled.length, programs: [before, renderer.info.programs?.length ?? 0] };
  warm.done.push(m); if (warm.done.length > 20) warm.done.shift();
  return m;
}
