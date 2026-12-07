import * as THREE from 'three';
import { fbm, vnoise } from '../../core/util';
import { grassTufts } from '../../game/meadow/meadow';
import { BOARD } from './board-look';
import { CAULDRON } from './cauldron-look';
import { inPassage, ROOTS_EDGE } from './glade-look';
import { PORTALS, RADIUS, WICKET } from './layout';
import { stumpAt } from './tree-look';

/**
 * The ground of the hub's glade (the customer's word of 2026-12-07, «да, 1-4 делаем после публикации», the second of the
 * four): where the grey build had one flat green, patches of shades - clover darker, sunny lighter, a little warmer to the
 * edge - in the colours of the vertices of the ground itself (no draw call of their own), and grass in tufts over the
 * glade as the first world and «Моя галявина» grow it (../../game/meadow/meadow.ts grassTufts: one pack, one call, no
 * shadow; ten triangles a tuft).
 */

/** m: how far the ground reaches (the ring of the forest stands on it, ./ring-look.ts). */
export const GROUND_R = RADIUS + 14;
/** The shades of the ground: the glade's green, the clover's, the sunny patches', and the edge's warmer one. */
export const GROUND = { base: '#8fcf6a', clover: '#78bb57', sun: '#a9da7c', edge: '#8cbf63' } as const;
/** How the patches lie: the noise's scale (1/m) and where it turns to clover and to sun. */
const PATCH = { freq: 0.11, clover: 0.4, sun: 0.62 } as const;

/** The colour of the ground at (x, z) into `out`. Pure. */
export function groundColour(x: number, z: number, out: THREE.Color): THREE.Color {
  const n = fbm(x * PATCH.freq + 7, z * PATCH.freq + 3, 3), c = new THREE.Color();
  out.set(GROUND.base);
  if (n < PATCH.clover) out.lerp(c.set(GROUND.clover), Math.min(1, (PATCH.clover - n) / 0.08));
  else if (n > PATCH.sun) out.lerp(c.set(GROUND.sun), Math.min(1, (n - PATCH.sun) / 0.08));
  const r = Math.hypot(x, z);
  if (r > RADIUS) out.lerp(c.set(GROUND.edge), Math.min(1, (r - RADIUS) / 8));
  return out.offsetHSL(0, 0, (vnoise(x * 0.6, z * 0.6) - 0.5) * 0.03);
}

/** The ground: rings round the middle (a circle has one ring: no patches), colours in the vertices. */
export function groundMesh(): THREE.Mesh {
  const geo = new THREE.RingGeometry(0.01, GROUND_R, 72, 24);
  const p = geo.getAttribute('position'), col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    groundColour(p.getX(i), -p.getY(i), c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  mesh.receiveShadow = true; mesh.name = 'hub-ground';
  return mesh;
}

/** How many tufts: the phone fewer (as the glade). */
export const TUFTS = { touch: 1200, desk: 1700 } as const;
/** m: what the tufts keep clear of - the roots (they have their own grass), the cauldron, the board, the stump, the wicket. */
const CLEAR = 1.2;
/** Where no tuft grows: under the roots, in an arch's passage, at the cauldron, the board, the stump and the wicket. */
export function noTuft(x: number, z: number): boolean {
  if (Math.hypot(x, z) < ROOTS_EDGE - 1) return true;
  if (PORTALS.some((a) => inPassage(a, x, z, 0.2))) return true;
  const spots = [CAULDRON, BOARD, { ...stumpAt(), r: 1.2 }, { x: WICKET.x, z: WICKET.z, r: 1.5 }];
  return spots.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + CLEAR);
}

/** The ground and the grass of the glade into the scene. */
export function buildGroundLook(scene: THREE.Scene, touch: boolean): THREE.Mesh {
  const ground = groundMesh();
  scene.add(ground);
  grassTufts(scene, touch ? TUFTS.touch : TUFTS.desk, { ground: () => 0, radius: RADIUS + 1, skip: noTuft, seed: 41, range: 'one' });
  return ground;
}
