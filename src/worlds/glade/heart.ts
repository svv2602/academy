import * as THREE from 'three';
import type { WorldScope } from '../../game/scope';
import { mat } from '../../core/style';

/**
 * The heart over a pet or a guest of «Моя галявина» she taps (the customer's «ок, делаем так» of 2026-12-21: to the joy
 * there is, a heart over the animal; its sound is the joy's own): a small pink heart rises and fades in HEART_S. One mesh
 * for the place, shown only while it rises (a draw call then, none otherwise); a new tap moves it to the new animal.
 */
export const HEART_S = 1.4;
/** m it rises. */
const RISE = 0.45;

export interface Heart {
  show(at: THREE.Vector3): void;
  update(dt: number): void;
  /** For the walkthrough: shown now, and how many times since the place was built. */
  readonly levers: { shown(): boolean; count(): number };
}

/** The heart's shape: two round lobes and a point, flat, in the xy plane, about 0.4 m across. */
function heartGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape(), k = 0.2;
  s.moveTo(0, -k);
  s.bezierCurveTo(-k * 1.6, -k * 0.2, -k * 0.9, k * 1.1, 0, k * 0.45);
  s.bezierCurveTo(k * 0.9, k * 1.1, k * 1.6, -k * 0.2, 0, -k);
  return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.02);
}

export function createHeart(scene: THREE.Scene, scope: WorldScope, camera: THREE.Camera): Heart {
  const material = mat.own('glow', '#ff6fae', 0.7);
  material.transparent = true; material.depthWrite = false;
  const mesh = new THREE.Mesh(heartGeometry(), material);
  mesh.name = 'pet-heart'; mesh.visible = false; mesh.castShadow = false; mesh.renderOrder = 2;
  scene.add(mesh);
  scope.own(() => { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); });
  const from = new THREE.Vector3();
  let t = HEART_S, count = 0;
  return {
    show(at) { from.copy(at); t = 0; count++; mesh.visible = true; },
    update(dt) {
      if (!mesh.visible) return;
      t += dt;
      if (t >= HEART_S) { mesh.visible = false; return; }
      const k = t / HEART_S;
      mesh.position.copy(from).setY(from.y + RISE * k);
      mesh.scale.setScalar(0.6 + 0.5 * Math.min(1, k * 4));
      material.opacity = 1 - Math.max(0, (k - 0.5) * 2);
      // it faces the camera about the upright, so it reads as a heart from wherever she looks
      mesh.rotation.set(0, Math.atan2(camera.position.x - mesh.position.x, camera.position.z - mesh.position.z), 0);
    },
    levers: { shown: () => mesh.visible, count: () => count },
  };
}
