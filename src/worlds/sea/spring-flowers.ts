/**
 * The flowers of the spring of the sea (WORLD-31): anemone-like blooms on the floor, about the way in and along the
 * ways - the sign of the season seen at a glance. One geometry of simple shapes, one instanced mesh (the scenery puts
 * it), a colour per flower. No collider: she swims over them.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/util';
import { DOLPHIN_KEEP, inDolphinWay } from './dolphin';
import { PATHS, SPAWN, ZONES, nearTreeArch, type Place } from './layout';
import { pathDist } from './terrain';

export const FLOWER_COLOURS = ['#ff4f9a', '#ffd21f', '#b25cff', '#ff7a4d', '#ff8fd0'] as const;

/** A part in one tone (vertex colours): the petals take the flower's own colour, the heart and the stalk shade it. */
function tone(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g.clone();
  p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.dispose();
  return p;
}

/** A flower about 0.6 m wide, its head 0.35 m over the floor. */
export function flowerGeometry(): THREE.BufferGeometry {
  const parts = [tone(new THREE.CylinderGeometry(0.04, 0.07, 0.34, 5).translate(0, 0.17, 0), '#8fd0a0')];
  for (let i = 0; i < 8; i++) {
    const petal = new THREE.OctahedronGeometry(1, 0).scale(0.18, 0.04, 0.1).translate(0.17, 0, 0);
    parts.push(tone(petal.rotateZ(0.35).rotateY((i / 8) * Math.PI * 2).translate(0, 0.36, 0), '#ffffff'));
  }
  parts.push(tone(new THREE.IcosahedronGeometry(0.09, 0).scale(1, 0.8, 1).translate(0, 0.4, 0), '#fff06a'));
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  return g;
}

export interface Bloom { x: number; z: number; s: number; rot: number }

/** Where they bloom, the same every time: thick about the way in and the zones, in little groups along every way. */
export function springFlowers(seed = 29): Bloom[] {
  const rnd = mulberry32(seed), out: Bloom[] = [];
  const put = (x: number, z: number, s: number) => {
    if (pathDist(x, z) < 1.4 || out.some((t) => Math.hypot(t.x - x, t.z - z) < 0.55)) return;
    out.push({ x, z, s, rot: rnd() * 6.28 });
  };
  const patch = (p: Place, n: number, r0: number, r1: number) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0);
      put(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.9 + rnd() * 0.8);
    }
  };
  patch(SPAWN, 70, 2.2, 13);
  // and about every zone: a world is entered again where she left it, the spring is to be seen there too
  for (const zone of [ZONES.reef, ZONES.trench, ZONES.grotto, ZONES.ship, ZONES.garden]) patch(zone, 45, 2.5, 12);
  for (const line of PATHS) {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k], len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 3; d < len; d += 6) {
        const side = rnd() < 0.5 ? -1 : 1, off = 2.2 + rnd() * 1.4;
        patch({ x: a.x + ((b.x - a.x) * d) / len - ((b.z - a.z) / len) * side * off, z: a.z + ((b.z - a.z) * d) / len + ((b.x - a.x) / len) * side * off }, 4, 0, 1.1);
      }
    }
  }
  // the dolphin's way (./dolphin.ts) stays open water: what fell on it is left out after the placing, the rest stays where it was
  return out.filter((b) => !inDolphinWay(b.x, b.z, DOLPHIN_KEEP) && !nearTreeArch(b.x, b.z));   // nor in the Great Tree's arch (./hub-way.ts)
}
