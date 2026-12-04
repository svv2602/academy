/**
 * Pastila's sugar figurine (PLAY-62, the Sweet Land's wonder; the plan the lead took on 2026-12-04): its places, its
 * pictures and its shapes - the play is ./figure-play.ts. Once Pastila's chain is done, a little sugar bunny on a pedestal
 * of four sides stands by her on the square; as she comes near it grows, and each side of its pedestal shows the left
 * half of a picture of its own (a star, a heart, a flower, a candy). By it stands Pastila's tablet with the right half of
 * one of them, the picture of the day. The action button turns the figurine a quarter round; the side whose half meets
 * the tablet's makes the picture whole.
 *
 * Both stand on Pastila's sugar table (TABLE_H): over the heroine's head as the camera sees them from behind her at the
 * button (the first pictures, 2026-12-04: on the ground she hid them). The figurine is one mesh coloured by vertex (it
 * turns and grows whole), the table with the tablet another: two draw calls, drawn only near the square (SHOW_R).
 */
import * as THREE from 'three';
import { facets } from '../../core/style';
import { ZONES } from './layout';

/** The world's mark (src/game/marks.ts) and its value: the picture made whole once at least. */
export const FIGURE_MARK = 'figure';
export const FIGURE_MATCHED = 'matched';
/** The pictures of the pedestal's sides, side i facing local angle i·90° (0 - +z, 1 - +x, 2 - -z, 3 - -x). */
export const PICTURES = ['star', 'heart', 'flower', 'candy'] as const;
export type Picture = (typeof PICTURES)[number];
/** Each picture's colour: the same on the figurine's half and the tablet's, the shape and the colour to match. */
export const PICTURE_COLOR: Record<Picture, string> = { star: '#f0b43c', heart: '#e8364f', flower: '#a46cf0', candy: '#2fb8a0' };

/** Pastila's place on the square (./index.ts FRIENDS). */
const PASTILA = { x: ZONES.square.x + 2.5, z: ZONES.square.z - 3 };
/** m: the pedestal's side and height; the tablet as wide and as tall, standing beside it. */
export const SIDE = 0.8;
/** m: the height of the table they stand on. */
export const TABLE_H = 0.85;
/** m: between the pedestal's side and the tablet. */
const GAP = 0.04;
/** m: the tablet's thickness. */
const SLAB = 0.08;
/** m: a half's cut edge from the edge of its side: the halves meet across the gap, a picture whole. */
const EDGE = 0.005;
/**
 * The figurine: its pedestal's middle on the ground, at Pastila's left as she is seen from the way in (the spawn north of
 * her; +x is the right on the screen): figurine, tablet, Pastila. Their fronts face +z, toward the way in.
 */
export const FIGURE_AT = { x: PASTILA.x - 2.4, z: PASTILA.z + 0.6 };
/** The tablet's middle: right of the pedestal, its front in the plane of the pedestal's front. */
export const HALF_AT = { x: FIGURE_AT.x + SIDE / 2 + GAP + SIDE / 2, z: FIGURE_AT.z + SIDE / 2 - SLAB / 2 };
/** Where the two halves meet (between the pedestal and the tablet), at the pictures' height: what the walkthrough looks at. */
export const SEAM = { x: FIGURE_AT.x + SIDE / 2 + GAP / 2, up: TABLE_H + SIDE / 2, z: FIGURE_AT.z + SIDE / 2 };
/** The table under both: its middle under the seam, a little wider and deeper than they stand. */
export const TABLE = { x: SEAM.x, z: FIGURE_AT.z, w: 2 * SIDE + GAP + 0.3, d: SIDE + 0.3 };
/** The action button: before the seam toward the way in, out of the reach of Pastila's talk (3 m round her). */
export const TURN_AT = { x: SEAM.x - 0.2, z: SEAM.z + 2.6, r: 1.2 };
/** m from the figurine: it grows as she comes this near; it is drawn this near (the square, not the town or the market). */
export const GROW_R = 7, SHOW_R = 25;
/** s of game time: its growing; a quarter turn. */
export const GROW_S = 1, TURN_S = 0.5;
/** Its size before it grows. */
export const SMALL = 0.35;
/** Their obstacles: she walks round the table, either half of it. */
export const OBSTACLES = [{ x: FIGURE_AT.x, z: FIGURE_AT.z, r: 0.7 }, { x: HALF_AT.x, z: FIGURE_AT.z, r: 0.7 }] as const;

/** A number of the day (its key 'YYYY-MM-DD'): the same all day, another the next. */
const dayHash = (day: string) => [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** The picture of the tablet on that day. */
export const dayPicture = (day: string): Picture => PICTURES[dayHash(day) % PICTURES.length];
/** The side facing the front (+z) after `turns` quarter turns (each turns the figurine +90° round y). */
export const frontSide = (turns: number): number => (((-turns) % 4) + 4) % 4;
/** The turns the figurine stands at as a visit begins: its picture 1 to 3 presses away, by the day. */
export function startTurns(day: string): number {
  const want = PICTURES.indexOf(dayPicture(day)), need = 1 + (Math.floor(dayHash(day) / 4) % 3);
  // frontSide(turns + need) = want  ->  turns = -want - need (mod 4)
  return (((-want - need) % 4) + 4) % 4;
}

// ---------- the shapes of the pictures: flat outlines of radius R round the origin, symmetric about x = 0 ----------
const R = 0.3;
function outlines(p: Picture): THREE.Vector2[][] {
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  if (p === 'star') return [Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? R * 0.45 : R; return v(Math.cos(a) * k, Math.sin(a) * k); })];
  if (p === 'heart') {
    const s = new THREE.Shape();
    s.moveTo(0, -R * 0.9);
    s.bezierCurveTo(-R * 1.25, -R * 0.05, -R * 0.65, R * 0.95, 0, R * 0.4);
    s.bezierCurveTo(R * 0.65, R * 0.95, R * 1.25, -R * 0.05, 0, -R * 0.9);
    return [s.getPoints(12)];
  }
  if (p === 'flower') return [Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, k = R * (0.6 + 0.4 * Math.abs(Math.cos(3 * a))); return v(Math.cos(a) * k, Math.sin(a) * k); })];
  // the candy: its body and its wrapper's two ends
  return [
    Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return v(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.42); }),
    [v(-R * 0.45, 0), v(-R, -R * 0.38), v(-R, R * 0.38)],
    [v(R * 0.45, 0), v(R, R * 0.38), v(R, -R * 0.38)],
  ];
}
/** A polygon cut to one side of x = 0 (Sutherland-Hodgman against a half-plane): `left` keeps x <= 0. */
export function cutHalf(poly: readonly THREE.Vector2[], left: boolean): THREE.Vector2[] {
  const inside = (p: THREE.Vector2) => (left ? p.x <= 0 : p.x >= 0), out: THREE.Vector2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const cross = () => { const k = a.x / (a.x - b.x); return new THREE.Vector2(0, a.y + (b.y - a.y) * k); };
    if (inside(a)) { out.push(a.clone()); if (!inside(b)) out.push(cross()); } else if (inside(b)) out.push(cross());
  }
  return out;
}
/** Part of a mesh coloured by vertex: unindexed, one colour, no uv (its normals kept). */
function paint(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.getAttribute('position').count;
  if (g !== geo) geo.dispose();
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  g.deleteAttribute('uv');
  return g;
}
/** The parts as one geometry (positions, normals, colours); the parts are disposed. */
function merge(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'color'] as const) {
    out.setAttribute(a, new THREE.Float32BufferAttribute(parts.flatMap((g) => [...(g.getAttribute(a).array as Float32Array)]), 3));
  }
  for (const g of parts) g.dispose();
  return out;
}
/** A half of a picture, flat and a little thick, facing +z from z = 0: its cut edge on x = 0. */
function halfOf(p: Picture, left: boolean): THREE.BufferGeometry[] {
  return outlines(p).map((o) => cutHalf(o, left)).filter((o) => o.length >= 3)
    .map((o) => paint(new THREE.ExtrudeGeometry(new THREE.Shape(o), { depth: 0.02, bevelEnabled: false }), PICTURE_COLOR[p]));
}

/**
 * The figurine, its pedestal's middle at the origin (on the table's top): the pedestal of sugar with its icing rim, on each side
 * the left half of its picture (the cut edge by the side's right edge, where the tablet stands when that side faces the
 * front), a sugar bunny on top facing side 0.
 */
export function figureGeometry(): THREE.BufferGeometry {
  const H = SIDE, sides = PICTURES.flatMap((p, i) => halfOf(p, true).map((g) => g.translate(SIDE / 2 - EDGE, H / 2, SIDE / 2 + 0.002).rotateY((i * Math.PI) / 2)));
  const round = facets(0.4);
  return merge([
    paint(new THREE.BoxGeometry(SIDE, H, SIDE).translate(0, H / 2, 0), '#fff3f8'),
    paint(new THREE.BoxGeometry(SIDE + 0.05, 0.05, SIDE + 0.05).translate(0, H, 0), '#ffb3d1'),
    ...sides,
    // the bunny: its body, its head a little forward, two long ears, a round tail, two eyes
    paint(new THREE.SphereGeometry(0.2, round, round / 2).scale(1, 1.1, 0.9).translate(0, H + 0.21, 0), '#ffe9f2'),
    paint(new THREE.SphereGeometry(0.14, round, round / 2).translate(0, H + 0.48, 0.05), '#ffe9f2'),
    ...[1, -1].map((s) => paint(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 3, 0.6).rotateZ(-s * 0.15).translate(s * 0.06, H + 0.67, 0.02), '#ffc6dc')),
    paint(new THREE.SphereGeometry(0.07, 8, 6).translate(0, H + 0.14, -0.18), '#ffffff'),
    ...[1, -1].map((s) => paint(new THREE.SphereGeometry(0.022, 6, 4).translate(s * 0.05, H + 0.5, 0.18), '#5a3a4a')),
  ]);
}

/**
 * Pastila's table with her tablet, the tablet's middle at the origin on the ground (the table's top at TABLE_H), its front
 * toward +z: the right half of the day's picture. The table: a sugar top on four legs, under the figurine too.
 */
export function halfGeometry(p: Picture): THREE.BufferGeometry {
  const tx = TABLE.x - HALF_AT.x, tz = TABLE.z - HALF_AT.z, legs = facets(0.12);
  return merge([
    paint(new THREE.BoxGeometry(TABLE.w, 0.08, TABLE.d).translate(tx, TABLE_H - 0.04, tz), '#ffd6e7'),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => paint(new THREE.CylinderGeometry(0.05, 0.06, TABLE_H - 0.08, legs)
      .translate(tx + sx * (TABLE.w / 2 - 0.12), (TABLE_H - 0.08) / 2, tz + sz * (TABLE.d / 2 - 0.12)), '#f3a6c6')),
    paint(new THREE.BoxGeometry(SIDE, SIDE, SLAB).translate(0, TABLE_H + SIDE / 2, 0), '#fff0d6'),
    paint(new THREE.BoxGeometry(SIDE + 0.04, 0.04, SLAB + 0.02).translate(0, TABLE_H + SIDE, 0), '#ffb3d1'),
    ...halfOf(p, false).map((g) => g.translate(-SIDE / 2 + EDGE, TABLE_H + SIDE / 2, SLAB / 2 + 0.002)),
  ]);
}
