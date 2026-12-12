/** The tulips of the first world's spring meadow (WORLD-31 part b): in place of two kinds of the kit's flowers (./scenery.ts). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { placeAt as m4, seasonPart as part } from '../../game/season-things';
/** The tulips of the spring meadow: a cup of six petals on a stem between two long leaves, 0.42 m tall, its colours its own. */
/** No red among them: the red flowers of Pip's command are the only red of the meadow (./red-flowers.ts). */
export const TULIPS = { yellow: '#f6c21c', lilac: '#c27ee0' } as const;
const TULIP_STEM = '#4f9e3c', TULIP_LEAF = '#5fb04a';
export function tulipGeo(head: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(part(new THREE.CylinderGeometry(0.008, 0.012, 0.34, 4), TULIP_STEM, m4(0, 0.17, 0)));
  for (const s of [-1, 1]) parts.push(part(new THREE.SphereGeometry(0.05, 5, 4).scale(0.35, 2.6, 1), TULIP_LEAF, m4(s * 0.03, 0.11, 0, s * 0.4, 1, 1, 1, s * 0.25)));
  // the cup: six petals round, each a tall half-ball leaning out a little
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, r = i % 2 ? 0.026 : 0.02;
    parts.push(part(new THREE.SphereGeometry(0.03, 5, 4).scale(0.9, 1.9, 0.5), head, m4(Math.sin(a) * r, 0.385, Math.cos(a) * r, a, 1, 1, 1, 0.18)));
  }
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return geo;
}
