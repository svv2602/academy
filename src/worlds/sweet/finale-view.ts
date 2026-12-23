/**
 * The frame of the Sweet Land's finale (the audit of 2026-12-23: the camera looked into the side of the cake, neither
 * the Ruby nor the heroine in sight): she stands before the cake facing the camera, which looks from the square side,
 * low and a little up, far enough for her and the Ruby on the candle's top - under the cat's words at the screen's top.
 */
import * as THREE from 'three';

/** m before the shrine she stands; m over the ground the camera stands. */
export const STAND = 11, EYE = 2.6;
/** The screen's share (-1 bottom .. 1 top) her feet and the Ruby stay within: under the bubble. */
export const LOW = -0.8, HIGH = 0.36;

export function finaleView(fov: number, shrine: THREE.Vector3, ruby: THREE.Vector3) {
  const stand = new THREE.Vector3(shrine.x, shrine.y, shrine.z + STAND);
  const half = Math.tan((fov * Math.PI) / 360), low = Math.atan(LOW * half), high = Math.atan(HIGH * half);
  let back = 8, up = 0, down = 0;
  for (; back < 60; back += 0.5) {
    up = Math.atan2(ruby.y - shrine.y - EYE, stand.z + back - ruby.z);
    down = Math.atan2(-EYE, back);
    if (up - down <= high - low) break;
  }
  // the view's own tilt upward: between what the Ruby and her feet ask
  const tilt = (up - high + (down - low)) / 2;
  const eye = new THREE.Vector3(stand.x, stand.y + EYE, stand.z + back);
  const target = eye.clone().add(new THREE.Vector3(0, Math.sin(tilt) * back, -Math.cos(tilt) * back));
  return { stand, cam: { target, yaw: 0, pitch: -tilt, dist: back, catAt: new THREE.Vector3(stand.x + 1, stand.y, stand.z + 0.2) } };
}
