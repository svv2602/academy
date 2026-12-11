import * as THREE from 'three';
import { LANDS } from './layout';

/**
 * The northern lights over the polar land of «Заповідник» (docs/worlds/world-6.md «Секреты» `aurora`, «Артефакт и
 * финал»): a few long ribbons of light, green into violet, high over the far side of the land. Off at first; the
 * secret by the ice floe flares them for a while, the finale leaves them on, faint, ever after. One mesh of its own
 * colours, see-through (added light would vanish into a day's bright sky), writing no depth, casting no shadow: one draw call while shown, none while off.
 */
export interface Aurora {
  readonly mesh: THREE.Mesh;
  /** How bright it should be, 0 (off) to 1; it comes and goes smoothly. */
  set(level: number): void;
  /** How bright it is now. */
  level(): number;
  update(dt: number, time: number): void;
  dispose(): void;
}

/**
 * Where the ribbons hang: low over the far side of the polar land (their foot near the ground: the camera behind her
 * looks down), m up - on from the far edge of its ice the way she comes
 * from the yard, so that the camera behind her, coming to the edge, looks at them.
 */
export const AURORA_AT = { x: LANDS.polar.x - 5, y: 4.5, z: LANDS.polar.z + 24 } as const;
/** Bands, their width and height in m. */
const BANDS = 4, W = 34, H = 9, SEG = 24;

export function createAurora(scene: THREE.Scene): Aurora {
  const parts: THREE.BufferGeometry[] = [];
  const green = new THREE.Color('#1fd17e'), violet = new THREE.Color('#7a4dff');
  for (let b = 0; b < BANDS; b++) {
    const g = new THREE.PlaneGeometry(W - b * 4, H - b, SEG, 1);
    const pos = g.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), top = pos.getY(i) > 0;
      pos.setZ(i, Math.sin(x * 0.22 + b * 1.3) * 2.2);          // a curtain's folds
      c.copy(green).lerp(violet, top ? 0.9 : 0.05);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.translate(b * 1.5 - 2, b * 1.2, -b * 2.5);
    parts.push(g);
  }
  const geo = parts.length === 1 ? parts[0] : mergeAll(parts);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'reserve-aurora'; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.position.set(AURORA_AT.x, AURORA_AT.y, AURORA_AT.z);
  mesh.rotation.y = Math.atan2(-AURORA_AT.x, -AURORA_AT.z);   // facing the yard
  mesh.visible = false;
  scene.add(mesh);
  let want = 0, now = 0;
  return {
    mesh,
    set(level) { want = Math.max(0, Math.min(1, level)); },
    level: () => now,
    update(dt, time) {
      now += (want - now) * Math.min(1, dt * 1.5);
      if (Math.abs(want - now) < 0.002) now = want;
      mesh.visible = now > 0.01;
      if (!mesh.visible) return;
      mat.opacity = now * (0.75 + Math.sin(time * 0.9) * 0.15);
      mesh.scale.y = 1 + Math.sin(time * 0.6) * 0.08;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}

function mergeAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((p) => p.toNonIndexed());
  const n = flat.reduce((s, p) => s + p.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of flat) { pos.set(p.attributes.position.array as Float32Array, o * 3); col.set(p.attributes.color.array as Float32Array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
