import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The parts of one merged mesh: each geometry painted in one colour (its vertices), moved into place. */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rotY = 0): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.rotateY(rotY); g.translate(x, y, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.parts.push(g);
  }
  /** The parts merged into one geometry (the caller's mesh and material). */
  geometry(): THREE.BufferGeometry { return mergeGeometries(this.parts, false)!; }
  mesh(name: string): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.parts, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    // the box of each shape: the check of a task's place looks at them, the mesh's own box spans the land (blockers.ts)
    m.userData.parts = this.parts.map((g) => { g.computeBoundingBox(); return g.boundingBox!.clone(); });
    return m;
  }
}
