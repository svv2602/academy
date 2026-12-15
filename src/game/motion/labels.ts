/**
 * The numbers over the targets of a motion game in one draw call: one mesh of `n` quads that face the camera and share one
 * texture (src/core/canvas-text.ts `numbersTexture`), drawn once per game. A world with draw calls to spare uses a sprite for
 * each target; the sky, with none, this. `place(i, at)` puts quad `i` over a world point (call it every frame: the quad turns
 * to the camera), `hide(i)` takes it away. With `depthTest` the quads stand in the scene (she may stand in front of one); by default they are drawn over everything.
 */
import * as THREE from 'three';
import { numbersTexture } from '../../core/canvas-text';

export function createLabels(camera: THREE.Camera, numbers: readonly number[], size: number, tint: string, depthTest = false) {
  const n = numbers.length, tex = numbersTexture(numbers);
  const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), index: number[] = [];
  for (let i = 0; i < n; i++) {
    uv.set([i / n, 0, (i + 1) / n, 0, (i + 1) / n, 1, i / n, 1], i * 8);
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(index);
  const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, color: tint, transparent: true, depthTest, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  const attr = geo.attributes.position as THREE.BufferAttribute;
  const put = (i: number, at: THREE.Vector3 | null) => {
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    const h = size / 2, corners: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
    corners.forEach(([x, y], k) => {
      if (at) attr.setXYZ(i * 4 + k, at.x + right.x * x + up.x * y, at.y + right.y * x + up.y * y, at.z + right.z * x + up.z * y);
      else attr.setXYZ(i * 4 + k, 0, -1000, 0);
    });
    attr.needsUpdate = true;
  };
  for (let i = 0; i < n; i++) put(i, null);
  return {
    mesh,
    /** The quad `i` centred on `at` (its middle). */
    place(i: number, at: THREE.Vector3) { put(i, at); },
    hide(i: number) { put(i, null); },
    dispose() { mesh.geometry.dispose(); mat.dispose(); tex?.dispose(); },
  };
}
