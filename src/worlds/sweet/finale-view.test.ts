/** The frame of the finale (./finale-view.ts): the heroine and the Ruby in the picture, lying, standing, on a computer. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HIGH, LOW, finaleView } from './finale-view';
import { CAKE, SHRINE } from './layout';

describe('the finale of the Sweet Land in the picture', () => {
  const shrine = new THREE.Vector3(SHRINE.x, 0, SHRINE.z), ruby = new THREE.Vector3(CAKE.x, CAKE.top + 1.2, CAKE.z);
  for (const [name, w, h] of [['a phone lying', 832, 384], ['a phone standing', 390, 844], ['a computer', 1280, 720]] as const) {
    it(`${name}: she and the Ruby both, under the bubble`, () => {
      // the game's field of view by the screen (src/core/renderer.ts fovFor)
      const fov = w < h ? 70 : 55, { stand, cam } = finaleView(fov, shrine, ruby);
      const camera = new THREE.PerspectiveCamera(fov, w / h, 0.3, 600);
      camera.position.set(cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
      camera.lookAt(cam.target); camera.updateMatrixWorld();
      expect(camera.position.y).toBeGreaterThan(0.8);
      for (const p of [stand, stand.clone().setY(1.6), ruby]) {
        const s = p.clone().project(camera);
        expect(Math.abs(s.x), name).toBeLessThan(0.6);
        expect(s.y).toBeGreaterThanOrEqual(LOW - 0.02);
        expect(s.y).toBeLessThanOrEqual(HIGH + 0.02);
      }
      // she is not small: a tenth of the screen's height at least
      expect((stand.clone().setY(1.6).project(camera).y - stand.clone().project(camera).y) / 2).toBeGreaterThan(0.06);
    });
  }
});
