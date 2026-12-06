import * as THREE from 'three';
import { fadeAtCamera } from '../../core/materials';

/**
 * The wicket of «Моя галявина» (WORLD-29): two posts and a bar of the first world's wood, in the hub by the Tree and on
 * the glade itself (home). A shared look, so that both ends of the way are the same gate; `block` puts its posts into
 * the colliders of the world that builds it. `facing`: the way one walks through it (radians, as a heading).
 */
export const WICKET_W = 1.6;
export function buildWicket(scene: THREE.Object3D, x: number, z: number, facing: number, block: (x: number, z: number, r: number) => void): THREE.Group {
  const root = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#b9793f', roughness: 0.9 });
  // between the camera and her it dissolves, as the first world's buildings do: she arrives in front of it, the camera behind
  wood.onBeforeCompile = (sh) => fadeAtCamera(sh);
  wood.customProgramCacheKey = () => 'wicket|fade';
  const post = new THREE.CylinderGeometry(0.09, 0.11, 1.5, 8);
  const across = new THREE.Vector2(Math.cos(facing), -Math.sin(facing));
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(post, wood);
    m.position.set((side * WICKET_W) / 2, 0.75, 0); m.castShadow = true;
    root.add(m);
    block(x + across.x * side * (WICKET_W / 2), z + across.y * side * (WICKET_W / 2), 0.25);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(WICKET_W + 0.3, 0.14, 0.14), wood);
  bar.position.set(0, 1.5, 0); bar.castShadow = true;
  root.add(bar);
  root.position.set(x, 0, z); root.rotation.y = facing;
  scene.add(root);
  return root;
}
