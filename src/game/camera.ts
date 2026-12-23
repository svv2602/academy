import * as THREE from 'three';
import { input } from '../core/input';
import { camDistance, tuning } from '../core/tuning';
import { angleDiff, clamp, damp, lerp } from '../core/util';
import type { Game } from './context';
import { flyoverOf } from './flyover';
import { inWater } from './water';

/**
 * Under water (docs/worlds/world-3.md): the camera stands higher - it looks at a point WATER_LIFT m over her usual one,
 * with the same tilt, so the horizon and the landmarks over it stay where they are on the screen - and follows softer, by WATER_SOFT of its usual speed, so nothing turns sharply; the tasks and the scenes keep their own.
 */
export const WATER_LIFT = 0.6, WATER_SOFT = 0.5;
/** How fast the camera turns to where the sparkles lead (g.camTurn): nine tenths of the way in about a second. */
export const TURN_RATE = 2.4;

/**
 * The camera (ARCH-05): turned by a drag, then the dressing room on the start screen, a conversation/task framing or the
 * orbit behind the heroine. `focusDist` is the world's distance for a framed scene (a task in the world wants more room).
 * The tour of the world (src/game/flyover.ts) takes the camera over while it runs and hands it back smoothly after.
 */
export function createCamera(g: Game, focusDist: () => number): { look(): void; update(dt: number, time: number, mag: number): void } {
  /** How far a glide goes this frame: all the way while `g.camSnap` asks for it (debug). */
  const k = (rate: number, dt: number) => (g.camSnap ? 1 : damp(rate, dt));
  const { hero, cam, camera, groundY, started } = g;
  let userPitch = 0.36;             // set by dragging up/down
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), fp = new THREE.Vector3(), fl = new THREE.Vector3();
  return {
    look: () => {
      if (input.lookDX !== 0 || input.lookDY !== 0) g.camTurn = null;   // her finger turns it: never against her
      cam.yaw -= input.lookDX * tuning.lookX; input.lookDX = 0;
      userPitch = clamp(userPitch + input.lookDY * tuning.lookY, 0.06, 1.15); input.lookDY = 0;
    },
    update: (dt, time, mag) => {
      const hp = hero.root.position;
      const soft = inWater(g) ? WATER_SOFT : 1;
      if (!cam.focus && g.camLook?.yaw === undefined && mag > 0.3 && !input.touch) cam.yaw += clamp(angleDiff(hero.heading + Math.PI, cam.yaw), -1, 1) * 0.5 * soft * dt * (Math.abs(angleDiff(hero.heading + Math.PI, cam.yaw)) < 2.3 ? 1 : 0);
      if (!started()) {
        const wide = camera.aspect > 1.25;
        cam.yaw = Math.PI + 0.3 + Math.sin(time * 0.4) * 0.12;
        v.set(hp.x - Math.cos(cam.yaw) * (wide ? 1.0 : 0), hp.y + (wide ? 0.95 : 1.9), hp.z + Math.sin(cam.yaw) * (wide ? 1.0 : 0));
        cam.target.copy(v); cam.dist = wide ? 3.6 : 5.2; cam.pitch = 0.12;
      } else {
        const t = g.camTask;
        // once to where the sparkles lead (g.camTurn): behind her, facing the place; whatever else has the camera, or a step of hers, ends it
        if (g.camTurn && (t || cam.focus || g.camLook || g.busy || mag > 0.1)) g.camTurn = null;
        if (g.camTurn) {
          const left = angleDiff(Math.atan2(hp.x - g.camTurn.x, hp.z - g.camTurn.z), cam.yaw);
          cam.yaw += left * k(TURN_RATE, dt);
          if (Math.abs(left) < 0.01) g.camTurn = null;
        }
        if (t) {
          // a task in the world (src/game/worldtasks/core.ts): its own frame, looked at from above as a table; glided to
          v.copy(t.target); cam.yaw += angleDiff(t.yaw, cam.yaw) * k(3, dt);
        } else if (cam.focus) { v.copy(cam.focus).lerp(v2.copy(hp).setY(hp.y + 1.2), 0.3); cam.yaw += angleDiff(Math.atan2(hp.x - cam.focus.x, hp.z - cam.focus.z) + 0.5, cam.yaw) * damp(2, dt); }
        else if (g.camLook?.yaw !== undefined) { cam.yaw += angleDiff(g.camLook.yaw, cam.yaw) * k(3, dt); v.set(g.camLook.x ?? hp.x, g.camLook.y, g.camLook.z ?? hp.z); }   // a play's own side view (the leap of the sky)
        else v.set(hp.x, g.camLook ? g.camLook.y : hp.y + 1.5 * hero.root.scale.y + (soft < 1 ? WATER_LIFT : 0), hp.z);   // a tiny or a giant heroine (src/game/supplies.ts): her height
        cam.target.lerp(v, k(t || cam.focus ? 3 : 9 * soft, dt));
        cam.dist = lerp(cam.dist, t ? t.dist : g.camOverride ?? (cam.focus ? focusDist() : camDistance(camera.aspect)), k(3, dt));
        cam.pitch = lerp(cam.pitch, t ? t.pitch : cam.focus ? 0.3 : g.camLook ? g.camLook.pitch : Math.max(userPitch, g.camPitchMin ?? 0), k(t || cam.focus || g.camLook ? 3 : g.camPitchMin !== null ? 3 : 10 * soft, dt));
        g.camSnap = false;
      }
      camera.position.set(
        cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
        cam.target.y + Math.sin(cam.pitch) * cam.dist,
        cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
      camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 0.8);
      // The tour: its camera wins while it runs, then gives way to the one behind the heroine within a second.
      const fly = flyoverOf(g);
      fly?.update(dt);
      const w = fly ? fly.weight() : 0;
      if (fly && w > 0) {
        fly.pose(fp, fl);
        camera.position.lerp(fp, w);
        camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 0.8);
        camera.lookAt(fl.lerp(cam.target, 1 - w));
      } else camera.lookAt(cam.target);
    },
  };
}
