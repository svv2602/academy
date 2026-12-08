import * as THREE from 'three';
import { cloudShade } from '../../game/cloud-shade';
import { fbm, vnoise } from '../../core/util';
import { cloudPack, grassTufts } from '../../game/meadow/meadow';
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
 * shadow; ten triangles a tuft). Behind the ring of the forest the same ground rises into hills in the haze (the third),
 * and clouds drift over (cloudPack: one call).
 */

/**
 * m: where the ground starts rising into the hills behind the ring of the forest (the third of the four: the edge of the
 * hub never seen, the hills in the haze, as round «Моя галявина»), and how far it reaches - past the end of the fog.
 */
export const HILLS_FROM = RADIUS + 13, GROUND_R = 95;
/** The ground: flat on the glade and under the ring, the hills round it up to some 20 m, in the haze. Pure. */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= HILLS_FROM) return 0;
  const k = Math.min(1, (r - HILLS_FROM) / 26);
  return k * k * (9 + 12 * fbm(x * 0.035 + 11, z * 0.035 + 3, 3));
}
/** The shades of the ground: the glade's green, the clover's, the sunny patches', the edge's warmer one and the hills'. */
export const GROUND = { base: '#8fcf6a', clover: '#78bb57', sun: '#a9da7c', edge: '#8cbf63', hill: '#7bb05e' } as const;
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
  if (r > HILLS_FROM) out.lerp(c.set(GROUND.hill), Math.min(1, heightAt(x, z) / 8));
  return out.offsetHSL(0, 0, (vnoise(x * 0.6, z * 0.6) - 0.5) * 0.03);
}

/** The ground: rings round the middle (a circle has one ring: no patches), colours in the vertices. */
export function groundMesh(): THREE.Mesh {
  const geo = new THREE.RingGeometry(0.01, GROUND_R, 72, 40);
  const p = geo.getAttribute('position'), col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i);
    p.setZ(i, heightAt(x, z));
    groundColour(x, z, c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, cloudShade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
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

/** The clouds over the hub (one pack, one call; as «Моя галявина» has them). */
export const CLOUDS = { count: 12, radius: [50, 150] as [number, number], height: [36, 60] as [number, number] } as const;

/** The ground, the hills, the grass and the clouds of the hub into the scene; `update(dt)` drifts the clouds. */
export function buildGroundLook(scene: THREE.Scene, touch: boolean) {
  const ground = groundMesh();
  scene.add(ground);
  grassTufts(scene, touch ? TUFTS.touch : TUFTS.desk, { ground: () => 0, radius: RADIUS + 1, skip: noTuft, seed: 41, range: 'one' });
  const clouds = cloudPack(scene, { ...CLOUDS, glowLevel: { base: 0.6, full: 0.6 } });
  return { ground, update: clouds.update };
}
