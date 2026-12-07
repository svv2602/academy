import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { facets } from '../../core/style';
import { mulberry32 } from '../../core/util';

/**
 * The foot of a near tree of the forest (./scenery.ts nearPacks; the customer's word of 2026-12-07, «да, лес и небо»):
 * roots running off the trunk into the ground, a pad of moss round it, and on half of the trees a few small mushrooms.
 * Shapes of our own, flat colours baked into the vertices (one material for all the feet): a pack a variant, the
 * frame draws two calls for every foot near her. At the scale of a tree (1 at a tree 7 m high).
 */

/** The colours of the evening forest: the roots a shade darker than the bark, the moss deeper than the grass, the caps. */
export const FOOT_COLOURS = { root: '#6b4a32', moss: '#4f7f44', mossLight: '#679653', stem: '#f1e4cc', cap: '#d9583a', capLight: '#e9a23b' } as const;
/** How many roots a foot has, how far they run off the axis (m), and the radius of the moss pad. */
export const ROOTS = 5, ROOT_REACH = 1.0, MOSS_R = 0.85;

const paint = (geo: THREE.BufferGeometry, colour: string) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};

/** A foot: `mushrooms` - with a few small mushrooms among the roots. Deterministic. */
export function footGeometry(mushrooms: boolean, seed = 3): THREE.BufferGeometry {
  const rnd = mulberry32(seed), parts: THREE.BufferGeometry[] = [];
  // the roots: tapered, lying off the trunk at a slant, their far ends under the ground
  for (let i = 0; i < ROOTS; i++) {
    const a = (i / ROOTS) * Math.PI * 2 + rnd() * 0.5, len = ROOT_REACH * (0.75 + rnd() * 0.4);
    const root = new THREE.CylinderGeometry(0.05, 0.14, len, 5).translate(0, len / 2, 0)
      .rotateZ(-(Math.PI / 2 - 0.28)).rotateY(-a).translate(Math.cos(a) * 0.18, 0.05, Math.sin(a) * 0.18);
    parts.push(paint(root, FOOT_COLOURS.root));
  }
  // the moss: a low pad round the trunk, and a tuft or two on it
  parts.push(paint(new THREE.CylinderGeometry(MOSS_R * 0.9, MOSS_R, 0.07, facets(2 * MOSS_R)).translate(0, 0.02, 0), FOOT_COLOURS.moss));
  for (let i = 0; i < 2; i++) {
    const a = rnd() * Math.PI * 2, r = 0.45 + rnd() * 0.3;
    parts.push(paint(new THREE.IcosahedronGeometry(0.16, 0).scale(1, 0.45, 1).translate(Math.cos(a) * r, 0.07, Math.sin(a) * r), FOOT_COLOURS.mossLight));
  }
  if (mushrooms) {
    for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2, r = 0.55 + rnd() * 0.35, h = 0.1 + rnd() * 0.08, x = Math.cos(a) * r, z = Math.sin(a) * r;
      parts.push(paint(new THREE.CylinderGeometry(0.022, 0.03, h, 5).translate(x, h / 2, z), FOOT_COLOURS.stem));
      parts.push(paint(new THREE.SphereGeometry(0.065, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, h, z), i === 1 ? FOOT_COLOURS.capLight : FOOT_COLOURS.cap));
    }
  }
  const geo = mergeGeometries(parts, false)!;
  geo.computeBoundingSphere();
  return geo;
}

/** The variant of the foot of the i-th tree: with mushrooms on half of them, mixed. */
export const footVariant = (i: number): 0 | 1 => (((i * 2246822519) >>> 0) % 2) as 0 | 1;
