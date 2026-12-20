/**
 * The things of the errands of the day (./errand-rule.ts, ./errand-play.ts): our own figures of simple shapes in
 * colours baked into their vertices (the style of src/core/style.ts: faceted, few segments, the palette's warm colours),
 * each standing on y = 0, about a third of a metre - a little bigger than life, to be seen from the game's camera and
 * held in her two hands. One geometry of the shared `position`, `normal`, `color`: the world's errand draws its things
 * as one mesh of one material (no texture), so the things on the ground cost one call and the one in her hands one.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE, facets } from '../core/style';

/** A part painted one colour (its colours in its vertices), no uv, not indexed: parts of any shape merge. */
function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  if (geo !== g) geo.dispose();
  return g;
}
const ball = (r: number, c: string) => paint(new THREE.SphereGeometry(r, facets(r * 2), Math.max(4, Math.round(facets(r * 2) / 2))), c);
const box = (w: number, h: number, d: number, c: string) => paint(new THREE.BoxGeometry(w, h, d), c);
const cyl = (r0: number, r1: number, h: number, c: string, n = facets(Math.max(r0, r1) * 2)) => paint(new THREE.CylinderGeometry(r0, r1, h, n), c);
const cone = (r: number, h: number, c: string, n = facets(r * 2)) => paint(new THREE.ConeGeometry(r, h, n), c);
const ring = (r: number, tube: number, c: string, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(r, tube, 5, facets(r * 2) + 4, arc), c);

/** A bucket with a handle: the colour of its pail and of what is in it. */
function bucket(pail: string, inside: string): THREE.BufferGeometry[] {
  return [
    cyl(0.15, 0.12, 0.26, pail).translate(0, 0.13, 0),
    cyl(0.135, 0.135, 0.02, inside).translate(0, 0.25, 0),
    ring(0.15, 0.012, '#6b6b72', Math.PI).translate(0, 0.27, 0),
  ];
}

/** The figures by name: what each part is and where; y = 0 at its foot. */
const RECIPES: Readonly<Record<string, () => THREE.BufferGeometry[]>> = {
  // a wreath of green with pink and yellow flowers, standing up so it is seen
  wreath: () => [ring(0.16, 0.04, PALETTE.leaf).translate(0, 0.2, 0),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return ball(0.045, i % 2 ? PALETTE.rose : PALETTE.gold).translate(Math.cos(a) * 0.16, 0.2 + Math.sin(a) * 0.16, 0.03); })],
  berry: () => [ball(0.11, '#e0344a').translate(0, 0.11, 0), cone(0.05, 0.05, PALETTE.leaf, 5).translate(0, 0.23, 0)],
  basket: () => [cyl(0.17, 0.13, 0.16, PALETTE.wood).translate(0, 0.08, 0), ring(0.17, 0.014, PALETTE.woodDark, Math.PI).translate(0, 0.16, 0),
    cyl(0.07, 0.08, 0.04, '#d8443a').translate(-0.05, 0.2, 0), cyl(0.06, 0.07, 0.04, '#d8443a').translate(0.07, 0.19, 0.03), ball(0.03, PALETTE.white).translate(-0.05, 0.23, 0.04)],
  bell: () => [cone(0.12, 0.2, PALETTE.gold).translate(0, 0.14, 0), ball(0.035, PALETTE.goldGlow).translate(0, 0.03, 0), ring(0.03, 0.01, PALETTE.woodDark).translate(0, 0.27, 0)],
  cone: () => [paint(new THREE.SphereGeometry(0.09, 7, 6).scale(1, 1.6, 1), '#8f5f3e').translate(0, 0.15, 0), cone(0.07, 0.1, '#6b4426', 7).rotateX(Math.PI).translate(0, 0.06, 0)],
  book: () => [box(0.28, 0.07, 0.22, '#3c7fd0').translate(0, 0.035, 0), box(0.26, 0.05, 0.21, PALETTE.plaster).translate(0.012, 0.035, 0), box(0.04, 0.072, 0.22, '#2a5a9a').translate(-0.13, 0.036, 0)],
  water: () => bucket('#8a9aa8', '#5fb4ea'),
  acorn: () => [paint(new THREE.SphereGeometry(0.08, 8, 6).scale(1, 1.3, 1), '#c08a4a').translate(0, 0.1, 0), paint(new THREE.SphereGeometry(0.085, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#7a5236').translate(0, 0.14, 0), cyl(0.012, 0.012, 0.05, '#5a3a24', 5).translate(0, 0.24, 0)],
  shell: () => [paint(new THREE.SphereGeometry(0.13, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), '#ffd8c8').translate(0, 0.01, 0),
    ...[-0.06, 0, 0.06].map((x) => box(0.012, 0.03, 0.2, '#f0a890').translate(x, 0.05, 0))],
  comb: () => [box(0.3, 0.06, 0.03, PALETTE.lilac).translate(0, 0.21, 0), ...Array.from({ length: 7 }, (_, i) => box(0.018, 0.1, 0.02, PALETTE.lilac).translate(-0.135 + i * 0.045, 0.13, 0)), ball(0.03, PALETTE.white).translate(0, 0.25, 0.02)],
  coral: () => [cyl(0.025, 0.035, 0.22, '#ff7a6a', 6).translate(0, 0.11, 0), cyl(0.018, 0.024, 0.14, '#ff8f6a', 6).rotateZ(0.7).translate(0.06, 0.2, 0), cyl(0.018, 0.024, 0.12, '#ff7a6a', 6).rotateZ(-0.7).translate(-0.05, 0.18, 0),
    ball(0.03, '#ffb08a').translate(0, 0.23, 0), ball(0.025, '#ffb08a').translate(0.1, 0.25, 0), ball(0.025, '#ffb08a').translate(-0.09, 0.22, 0)],
  seaweed: () => Array.from({ length: 4 }, (_, i) => paint(new THREE.BoxGeometry(0.05, 0.34, 0.015).translate(0, 0.17, 0), i % 2 ? '#3f9a5a' : '#5fbf6a').rotateZ((i - 1.5) * 0.18).translate((i - 1.5) * 0.04, 0, 0)),
  cupcake: () => [cyl(0.11, 0.08, 0.12, PALETTE.wood).translate(0, 0.06, 0), ball(0.12, PALETTE.rose).scale(1, 0.75, 1).translate(0, 0.15, 0), ball(0.035, '#e0344a').translate(0, 0.25, 0)],
  lollipop: () => [cyl(0.012, 0.012, 0.22, PALETTE.white, 5).translate(0, 0.11, 0), cyl(0.1, 0.1, 0.03, '#e8364f').rotateX(Math.PI / 2).translate(0, 0.28, 0), ring(0.06, 0.016, PALETTE.white).translate(0, 0.28, 0.02)],
  icing: () => bucket('#d9a066', '#fffaf2'),
  jelly: () => [paint(new THREE.CylinderGeometry(0.08, 0.12, 0.14, 7), '#6fd06a').translate(0, 0.07, 0), ball(0.05, '#ffd84a').translate(0, 0.17, 0)],
  starmap: () => [cyl(0.05, 0.05, 0.34, '#efe2c0').rotateZ(Math.PI / 2).translate(0, 0.05, 0), box(0.3, 0.003, 0.2, '#2f3f8a').translate(0, 0.05, 0.1),
    ...[[-0.08, 0.06], [0.04, 0.12], [0.1, 0.05]].map(([x, z]) => ball(0.018, PALETTE.gold).translate(x, 0.055, z))],
  fluff: () => [ball(0.11, PALETTE.white).translate(0, 0.12, 0), ball(0.08, '#f4f8ff').translate(0.1, 0.09, 0), ball(0.075, '#f4f8ff').translate(-0.09, 0.08, 0.02)],
  shipbell: () => [cone(0.14, 0.24, '#e0a844').translate(0, 0.16, 0), ball(0.04, '#c08a2a').translate(0, 0.03, 0), box(0.3, 0.03, 0.03, PALETTE.woodDark).translate(0, 0.3, 0)],
  kite: () => [paint(new THREE.CylinderGeometry(0, 0.2, 0.3, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.12), '#e8483c').translate(0, 0.36, 0),
    paint(new THREE.CylinderGeometry(0.2, 0, 0.16, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.12), '#ffd166').translate(0, 0.13, 0),
    box(0.01, 0.1, 0.01, PALETTE.ink).translate(0, 0.05, 0)],
  nut: () => [ball(0.09, '#b07a3a').scale(1, 0.9, 1).translate(0, 0.09, 0), paint(new THREE.SphereGeometry(0.095, 8, 3, 0, Math.PI * 2, 0, Math.PI / 3), '#6b4a2e').translate(0, 0.11, 0)],
  ice: () => [paint(new THREE.OctahedronGeometry(0.15, 0).scale(0.8, 1.2, 0.8), '#bfe8ff').translate(0, 0.18, 0), paint(new THREE.OctahedronGeometry(0.08, 0), '#e8f8ff').translate(0.12, 0.08, 0)],
  twig: () => [cyl(0.018, 0.024, 0.42, PALETTE.woodDark, 5).rotateZ(Math.PI / 2 - 0.1).translate(0, 0.04, 0), cyl(0.012, 0.016, 0.14, PALETTE.woodDark, 5).rotateZ(0.8).translate(0.08, 0.08, 0), ball(0.03, PALETTE.leaf).translate(0.13, 0.12, 0)],
  honey: () => [ball(0.13, '#d98a2a').scale(1, 0.9, 1).translate(0, 0.12, 0), cyl(0.08, 0.09, 0.05, '#c0782a').translate(0, 0.24, 0), cyl(0.1, 0.1, 0.02, PALETTE.plaster).translate(0, 0.27, 0), box(0.12, 0.06, 0.005, PALETTE.plaster).translate(0, 0.12, 0.13)],
};

/** The names of the figures: each errand's `thing` is one of these (the worlds' tests check it). */
export const THINGS = Object.keys(RECIPES);
export const isThing = (id: string): boolean => id in RECIPES;

/** The figure `id` as one geometry (position, normal, colour; not indexed), its foot at y = 0; null - no such figure. */
export function thingGeometry(id: string): THREE.BufferGeometry | null {
  const make = RECIPES[id];
  if (!make) return null;
  const parts = make();
  const geo = mergeGeometries(parts.map((p) => { const o = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) o.setAttribute(a, p.getAttribute(a)); return o; }), false)!;
  parts.forEach((p) => p.dispose());
  geo.computeBoundingSphere();
  return geo;
}

/** Copies of the figure `id` standing at `at` (their feet on `y`), turned `yaw`: the things on the ground as one geometry. */
export function thingsGeometry(id: string, at: readonly { x: number; y: number; z: number; yaw?: number }[]): THREE.BufferGeometry {
  const one = thingGeometry(id);
  if (!one || at.length === 0) { one?.dispose(); return new THREE.BufferGeometry(); }
  const copies = at.map((p) => one.clone().rotateY(p.yaw ?? 0).translate(p.x, p.y, p.z));
  one.dispose();
  const geo = mergeGeometries(copies, false)!;
  copies.forEach((c) => c.dispose());
  geo.computeBoundingSphere();
  return geo;
}
