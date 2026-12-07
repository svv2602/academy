import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { creatureMaterial, shape, type Bit } from './creatures';

/**
 * A crow's nest on the mast of the sunken ship, 6 m over the floor - what she finds up there when she swims up
 * (src/game/swim.ts; the customer's «1 - да» of 2026-12-07): a basket of planks round the mast, a big shell on its rim.
 * A tap opens the shell: a pearl shines in it, sparkles and a sound; it closes again a while later. Nothing is recorded
 * and nothing is given. The basket and the shell's bottom one mesh, its lid one more: two draw calls, no shadow.
 *
 * Its place is the mast of the ship as it is drawn (the ship of the lead's partner's branch: the yard at (39.43, 6.51,
 * −56.49), the floor under it at −0.16, the mast leaning 0.16 rad - at 6 m the mast is a tenth of a metre off the
 * yard's point, inside the basket).
 */
export const NEST = { x: 39.43, y: -0.16 + 6, z: -56.49 } as const;
/** m: the basket's radius (round the mast), its height; the shell's size; s it stays open. */
export const NEST_R = 0.6, NEST_H = 0.45, SHELL_R = 0.32, OPEN_S = 4;

/** The basket of planks round the mast, the shell's bottom on its rim (+x side) and the pearl in it; its origin the nest's foot. */
export function nestGeometry(): THREE.BufferGeometry {
  const bits: Bit[] = [];
  const planks = 14;
  for (let i = 0; i < planks; i++) {
    const a = (i / planks) * Math.PI * 2;
    bits.push({ geo: new THREE.BoxGeometry(0.26, NEST_H, 0.05).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * NEST_R, NEST_H / 2, Math.sin(a) * NEST_R), colour: i % 2 ? '#8a5a3a' : '#9b6a45' });
  }
  bits.push({ geo: new THREE.TorusGeometry(NEST_R, 0.04, 4, 16).rotateX(Math.PI / 2).translate(0, NEST_H, 0), colour: '#6e4a30' });
  bits.push({ geo: new THREE.CylinderGeometry(NEST_R, NEST_R, 0.06, 14).translate(0, 0.03, 0), colour: '#7a5236' });
  // the shell's bottom: a half bowl, ribbed by its facets, on the rim; the pearl in it
  bits.push({ geo: new THREE.SphereGeometry(SHELL_R, 9, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.45, 1).translate(NEST_R, NEST_H + 0.04, 0), colour: '#ffd9e6' });
  bits.push({ geo: new THREE.IcosahedronGeometry(0.09, 1).translate(NEST_R, NEST_H + 0.07, 0), colour: '#fffaf0', glow: 1 });
  return shape(bits);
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

export interface CrowsNest {
  update(dt: number): void;
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  /** What a walkthrough reads: how far open, taps. */
  state(): { open: number; taps: number };
  readonly meshes: readonly THREE.Mesh[];
}

export function createCrowsNest(g: Pick<Game, 'scene' | 'sparks' | 'busy' | 'started' | 'touch'>): CrowsNest {
  // the pearl glows (the creatures' material: `glow` in its vertices, shown by the instance's act - here the act is the shell open)
  const geo = nestGeometry();
  geo.setAttribute('aAct', new THREE.InstancedBufferAttribute(new Float32Array([0.3]), 1));
  const nest = new THREE.InstancedMesh(geo, creatureMaterial('crows-nest', ''), 1);
  nest.setMatrixAt(0, new THREE.Matrix4().makeTranslation(NEST.x, NEST.y, NEST.z));
  const lidGeo = lidGeometry();
  lidGeo.setAttribute('aAct', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
  const lid = new THREE.InstancedMesh(lidGeo, creatureMaterial('crows-nest-lid', ''), 1);
  for (const m of [nest, lid]) { m.name = 'sea-crows-nest'; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.setColorAt(0, new THREE.Color('#ffffff')); g.scene.add(m); }
  const hinge = new THREE.Vector3(NEST.x + NEST_R - SHELL_R, NEST.y + NEST_H + 0.04, NEST.z), pearl = new THREE.Vector3(NEST.x + NEST_R, NEST.y + NEST_H + 0.1, NEST.z);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  let t = Infinity, taps = 0;
  const act = geo.getAttribute('aAct') as THREE.InstancedBufferAttribute;
  const draw = () => {
    const k = openOf(t);
    lid.setMatrixAt(0, m.compose(hinge, q.setFromAxisAngle(z, k * 1.9), one)); lid.instanceMatrix.needsUpdate = true;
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
