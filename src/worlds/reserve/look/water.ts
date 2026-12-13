import * as THREE from 'three';
import { POOL, SEA } from './ground';

/**
 * The sea by the shore and the pool of the oasis: flat water, deeper toward its middle, a pale foam ring at its edge,
 * one mesh of vertex colours that breathes a little (no shader of its own).
 */
export interface Water { mesh: THREE.Mesh; update(time: number): void }

export function createWater(): Water {
  const pos: number[] = [], col: number[] = [];
  const disc = (cx: number, cz: number, r: number, rings: readonly [number, string][], y: number) => {
    const n = Math.max(20, Math.round(r * 5));
    const edge = (k: number, i: number): [number, number] => {
      const a = (i / n) * Math.PI * 2, wob = 1 + Math.sin(a * 5 + k) * 0.025 + Math.sin(a * 9) * 0.02;
      return [cx + Math.cos(a) * r * k * wob, cz + Math.sin(a) * r * k * wob];
    };
    let from = 0;
    rings.forEach(([to, colour], j) => {
      const c = new THREE.Color(colour);
      for (let i = 0; i < n; i++) {
        const a = edge(from, i), b = edge(from, i + 1), d = edge(to, i), e = edge(to, i + 1);
        for (const [x, z] of [a, e, d, a, b, e]) { pos.push(x, y + j * 0.0005, z); col.push(c.r, c.g, c.b); }
      }
      from = to;
    });
  };
  disc(SEA.x, SEA.z, SEA.r, [[0.4, '#4a9fc8'], [0.68, '#62b4d6'], [0.93, '#86cde2'], [1.03, '#cfe9ea']], 0.02);
  disc(POOL.x, POOL.z, POOL.r, [[0.55, '#4fa8c4'], [0.92, '#7fcad8'], [1.05, '#c4e4d8']], 0.02);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'reserve-water'; mesh.receiveShadow = true;
  return { mesh, update: (time) => { mesh.position.y = Math.sin(time * 1.3) * 0.006; } };
}
