import * as THREE from 'three';

/**
 * The camera of the building, fitted (Б1, 2026-12-09: «весь участок выше полосы деталей»): the plot whole - every
 * corner of its ground and of its columns three high - within the free box of the screen: under the counters, left of
 * the column of buttons, over the bar of pieces. The camera stands as src/game/camera.ts puts it for a task
 * (`g.camTask`): at `dist` from its target, turned `yaw`, looking down `pitch`, at the target. Before, the distance was
 * fitted to the window's height less the bar, round the plot's middle: the near row lay under the bar (the frames of
 * 2026-12-09, mobile-plot.png).
 *
 * Pure: a camera of its own with the game's lens and aspect; the target is moved over the ground and the distance changed
 * until the points' frame on the screen lies in the box, centred. Nothing of the game's camera is touched.
 */
export interface FitBox { left: number; right: number; top: number; bottom: number }
export interface FitIn {
  /** The game's lens (deg, vertical) and the window's size (px). */
  fov: number; w: number; h: number;
  yaw: number; pitch: number;
  /** The points that must be seen (the plot's corners on the ground and three floors up), in the world. */
  points: readonly THREE.Vector3[];
  /** The free part of the screen (px from the window's left and top). */
  box: FitBox;
  /** Where to start: the plot's middle. */
  center: THREE.Vector3;
}
export interface FitOut { target: THREE.Vector3; dist: number }

/** Where the camera stands for this target, distance, turn and slant (src/game/camera.ts, a task's frame). */
export function poseOf(cam: THREE.PerspectiveCamera, target: THREE.Vector3, dist: number, yaw: number, pitch: number) {
  cam.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
}

/** The points' frame on the screen (px) as this camera sees them. */
export function frameOf(cam: THREE.PerspectiveCamera, points: readonly THREE.Vector3[], w: number, h: number) {
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  const v = new THREE.Vector3();
  for (const p of points) {
    v.copy(p).project(cam);
    const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
  }
  return { left: l, right: r, top: t, bottom: b };
}

export function fitPlot(o: FitIn): FitOut {
  const cam = new THREE.PerspectiveCamera(o.fov, o.w / o.h, 0.1, 500);
  const target = o.center.clone();
  // the ground's two ways as the camera sees them: across the screen and up it (away from the camera)
  const right = new THREE.Vector3(Math.cos(o.yaw), 0, -Math.sin(o.yaw)), away = new THREE.Vector3(-Math.sin(o.yaw), 0, -Math.cos(o.yaw));
  const bw = o.box.right - o.box.left, bh = o.box.bottom - o.box.top;
  let dist = 10;
  for (let i = 0; i < 60; i++) {
    poseOf(cam, target, dist, o.yaw, o.pitch);
    const f = frameOf(cam, o.points, o.w, o.h);
    const fw = f.right - f.left, fh = f.bottom - f.top;
    // the size: the frame fills the box by its tighter side (a little room left, 4 %)
    const scale = Math.max(fw / bw, fh / bh) / 0.96;
    // the place: the frame's middle to the box's middle, in px; one px is about this many metres at the target
    const px = (2 * dist * Math.tan((o.fov * Math.PI) / 360)) / o.h;
    const dx = (o.box.left + o.box.right) / 2 - (f.left + f.right) / 2, dy = (o.box.top + o.box.bottom) / 2 - (f.top + f.bottom) / 2;
    target.addScaledVector(right, -dx * px * 0.8).addScaledVector(away, (dy * px * 0.8) / Math.max(0.3, Math.sin(o.pitch)));
    dist *= 1 + (scale - 1) * 0.8;
    if (Math.abs(scale - 1) < 0.002 && Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) break;
  }
  return { target, dist };
}
