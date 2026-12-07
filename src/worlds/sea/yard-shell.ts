import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { creatureMaterial, shape } from './creatures';

/**
 * A big shell on the yard of the sunken ship's mast, 6.7 m over the floor - what she finds up there when she swims up
 * (src/game/swim.ts; the customer's «1 - да» of 2026-12-07). A tap opens it: a pearl shines in it, sparkles and a sound;
 * it closes again a while later. Nothing is recorded and nothing is given. The shell's bottom and pearl one mesh, its
 * lid one more: two draw calls, no shadow.
 *
 * Its place: the yard of the ship as it is drawn (./landmarks.ts, the ship turned 0.3 rad; the yard across it, at
 * (39.43, 6.51, −56.49) by the partner's measure, the floor under it at −0.16), YARD_OUT along the yard from the mast.
 * The ship's own model has a crow's nest at the mast's top, 8 m up: the shell is on the yard, under it, within her reach.
 */
const YAW = 0.3, YARD_OUT = 0.7;
export const SHELL_AT = { x: 39.43 + Math.sin(YAW) * YARD_OUT, y: 6.51 + 0.06, z: -56.49 + Math.cos(YAW) * YARD_OUT } as const;
/** m over the floor under the yard (−0.16 there). */
export const SHELL_UP = SHELL_AT.y + 0.16;
/** m: the shell's size; s it stays open. */
export const SHELL_R = 0.32, OPEN_S = 4;

/** The shell's bottom, its hinge at the origin, lying along +x, and the pearl in it. */
export function nestGeometry(): THREE.BufferGeometry {
  return shape([
    { geo: new THREE.SphereGeometry(SHELL_R, 9, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.45, 1).translate(SHELL_R, 0, 0), colour: '#ffd9e6' },
    { geo: new THREE.IcosahedronGeometry(0.09, 1).translate(SHELL_R, 0.03, 0), colour: '#fffaf0', glow: 1 },
  ]);
}

/** The shell's lid, hinged at its back edge (the origin), lying shut along +x. */
export function lidGeometry(): THREE.BufferGeometry {
  return shape([{ geo: new THREE.SphereGeometry(SHELL_R, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(SHELL_R, 0, 0), colour: '#ffc2d6' }]);
}

/** How far open the shell is (0-1) `t` s after a tap: up quick, a while open, down slowly. */
export function openOf(t: number): number {
  if (!(t >= 0) || t >= OPEN_S) return 0;
  const ease = (k: number) => k * k * (3 - 2 * k);
  return t < 0.4 ? ease(t / 0.4) : t > OPEN_S - 1 ? ease(OPEN_S - t) : 1;
}

export interface YardShell {
  update(dt: number): void;
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  /** What a walkthrough reads: how far open, taps. */
  state(): { open: number; taps: number };
  readonly meshes: readonly THREE.Mesh[];
}

export function createYardShell(g: Pick<Game, 'scene' | 'sparks' | 'busy' | 'started' | 'touch'>): YardShell {
  // the pearl glows (the creatures' material: `glow` in its vertices, shown by the instance's act - here the shell open)
  const geo = nestGeometry();
  geo.setAttribute('aAct', new THREE.InstancedBufferAttribute(new Float32Array([0.3]), 1));
  const nest = new THREE.InstancedMesh(geo, creatureMaterial('yard-shell', ''), 1);
  // the shell lies along the yard, its hinge towards the mast
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW - Math.PI / 2);
  const hinge = new THREE.Vector3(SHELL_AT.x, SHELL_AT.y, SHELL_AT.z);
  nest.setMatrixAt(0, new THREE.Matrix4().compose(hinge, turn, new THREE.Vector3(1, 1, 1)));
  const lidGeo = lidGeometry();
  lidGeo.setAttribute('aAct', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
  const lid = new THREE.InstancedMesh(lidGeo, creatureMaterial('yard-shell-lid', ''), 1);
  for (const m of [nest, lid]) { m.name = 'sea-yard-shell'; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.setColorAt(0, new THREE.Color('#ffffff')); g.scene.add(m); }
  const pearl = new THREE.Vector3(SHELL_R, 0.05, 0).applyQuaternion(turn).add(hinge);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), open = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  let t = Infinity, taps = 0;
  const act = geo.getAttribute('aAct') as THREE.InstancedBufferAttribute;
  const draw = () => {
    const k = openOf(t);
    lid.setMatrixAt(0, m.compose(hinge, q.copy(turn).multiply(open.setFromAxisAngle(z, k * 1.9)), one)); lid.instanceMatrix.needsUpdate = true;
    act.setX(0, 0.3 + 1.4 * k); act.needsUpdate = true;
  };
  draw();
  return {
    meshes: [nest, lid],
    update(dt) { t += dt; draw(); },
    tap(screenDist) {
      if (g.busy || !g.started()) return false;
      if (screenDist(pearl) > (g.touch ? 70 : 46)) return false;
      if (openOf(t) === 0) t = 0;
      taps++;
      g.sparks.burst(pearl.clone(), '#fff6c8', 26, 2.4);
      sfx('chime');
      return true;
    },
    state: () => ({ open: openOf(t), taps }),
  };
}
