// Heroine's wardrobe (step 1а): the map of the zones of her texture that the wardrobe re-paints - the dress, the shoes and
// the socks - and, for each of their texels, where on her body it lies, so a dress pattern sits on the cloth and not on
// the pieces of the texture's layout. The game reads it (src/game/hero-zones.json names the file and the numbers).
//
//   node tools/hero/zones.mjs [--check]
//
// In: the mesh of models-src/hero/child.glb (bind pose, bones, UVs) and the texture the game paints,
// public/models/hero/tex/T_Child_BaseColor.webp (written by `npm run assets`; the map has its size, texel for texel).
// Out: public/hero/zones.webp, lossless, one texel per texel of that texture:
//   R - the zone in its low 4 bits (hero-zones.json `zone`): 0 none, 1 the dress, 3 the shoes, 4 the socks, 5 the short
//       sleeves of the model (cloth painted in the colour of her skin), 6 the arms below them to the wrists (a long sleeve
//       paints them), 8 + k the dress within the k-th `ring` of its edge (the hem, the neckline and the armholes: a trim
//       paints them, k < `rings`); in its high 4 bits the whole `period`s of the height of the texel's point of the body
//       (bind pose, model units, y up);
//   G - the rest of that height, the part of a period in 256ths (0.47 mm a step: a pattern's edge stays smooth);
//   B - the way round the body at that point (the angle about the vertical axis times the point's distance from it,
//       the seam at the middle of her back), modulo `period`, in 256ths: every pattern repeats a whole number of times
//       in `period`, so the way round is needed only modulo it.
//   The height is (R >> 4) * period + (G + 0.5) / 256 * period. Only the dress, the sleeves and the arms have a point (a
//   pattern needs it): the shoes and the socks are one colour, their high 4 bits, G and B are 0, as everything outside
//   the zones. The point of a sleeve or an arm is the arm's own (`armBytes`): the "height" is the way along the arm from
//   the shoulder (plus ARM_FROM, so the shoulder's cloth is above 0), the "way round" goes round the arm, its seam under it.
// Which texels:
//   1. triangles of the shoes: driven mostly by the bones of the feet (mean weight of the three corners > 0.5);
//   2. triangles of the socks: driven mostly by the calves and the feet, centre below the knees; of their texels only
//      the white of the sock (`isSock`), not the skin between its ragged teeth nor the back of the knee (made skin by
//      fix_skirt.mjs);
//   3. triangles of the dress: at least half of their texels in DRESS of `region()` in src/game/hero.ts;
//   3a. of the dress, the texels within `rings` rings of its edge: the distance of the texel's point to the hem (the
//       lowest dress vertex in each of HEM_SECTORS sectors round the body, a point well above its neighbours dropped: the
//       skirt of the model has no open edge) or to the edges between the dress and the rest above TOP_Y (the neckline
//       and the armholes); the waist's seam inside the dress is no edge;
//   3a'. texels of no zone yet above TOP_Y of the dress's colour (or its blend into the skin next to it), not driven by
//       the head: the edge's first ring (the
//       thin strip of the neckline and the straps, its triangles mostly skin);
//   3b. texels of no zone yet, light (not the hair), not driven by a hand nor the neck and head: on an arm past
//       SLEEVE_END of its length from the shoulder the arm; nearer, close to its axis and between the heights of the
//       shoulders, the short sleeve (its cuff ends there: the arm is thinnest right after it);
//   4. the gutter around every triangle (texels inside no triangle, at most GUTTER away, which bilinear filtering and
//      the mip levels bleed in) takes the zone and the point of the nearest texel inside a triangle; a gutter texel as
//      near to a texel of another zone stays out of both (as fix_skirt.mjs does).
// The map is a function of those two inputs: a second run writes the same pixels; `--check` fails if the file differs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { ROOT, SRC_DIR, createIO } from '../assets.mjs';
import { GUTTER, hsl, isDress, isSkin, meshOf } from './fix_skirt.mjs';

export const ZONES = JSON.parse(readFileSync(join(ROOT, 'src/game/hero-zones.json'), 'utf8'));
export const OUT = join(ROOT, 'public', ZONES.file);
export const TEXTURE = join(ROOT, 'public/models/hero/tex/T_Child_BaseColor.webp');
/** Bones of the feet: a triangle mostly driven by them is a shoe. */
export const FOOT_BONES = ['foot_l', 'foot_r', 'ball_l', 'ball_r', 'ball_leaf_l', 'ball_leaf_r'];
/** Bones of the lower legs: the socks are chosen on them and the feet. */
export const SHIN_BONES = ['calf_l', 'calf_r', ...FOOT_BONES];
/**
 * The white of the socks: very light whatever its hue (the socks of this texture are a pinkish white, l 0.95-1, whose
 * hue and saturation mean little), or light and greyish; never the peach of the skin (l 0.74-0.84, `isSkin`).
 */
/** The end of the short sleeve, in parts of the arm from the shoulder joint to the wrist (its cuff is just before). */
export const SLEEVE_END = 0.19;
/** The sleeve's cloth: within this distance of the arm's axis, between these heights (model units). */
export const SLEEVE_R = 0.09, SLEEVE_LOW = 0.55, SLEEVE_HIGH = 0.735, SLEEVE_X = 0.065;
/** How far before the shoulder joint the sleeve's cloth begins: the arm's way along starts there. */
export const ARM_FROM = 0.2;
/** The edges of the dress above this height are the neckline and the armholes; the hem is found by sectors. */
export const TOP_Y = 0.6, HEM_SECTORS = 96;
/** Bones of the hands, neck and head: their skin is never a sleeve. */
const HAND = /^(hand|thumb|index|middle|ring|pinky)/, HEAD = /^(neck|head)/i;
/** How near the dress's edge (model units) the texture blends its green into the skin (edgeCloth). */
const BLEND = 0.015;

export function isSock(r, g, b) {
  const [, s, l] = hsl(r, g, b);
  return !isSkin(r, g, b) && (l > 0.88 || (l > 0.8 && s < 0.45));
}

/** Calls fn(x, y, w0, w1, w2) for every texel whose centre lies inside the triangle (u, v in texels). */
function raster(u, v, fn) {
  const area = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]);
  if (area === 0) return;
  const x0 = Math.floor(Math.min(...u)), x1 = Math.ceil(Math.max(...u)), y0 = Math.floor(Math.min(...v)), y1 = Math.ceil(Math.max(...v));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5, py = y + 0.5;
    const w0 = ((u[1] - px) * (v[2] - py) - (u[2] - px) * (v[1] - py)) / area;
    const w1 = ((u[2] - px) * (v[0] - py) - (u[0] - px) * (v[2] - py)) / area;
    if (w0 < 0 || w1 < 0 || w0 + w1 > 1) continue;
    fn(x, y, w0, w1, 1 - w0 - w1);
  }
}

/** A part of a period in 256ths (0..255). */
const part = (v) => Math.min(255, Math.floor((v / ZONES.period - Math.floor(v / ZONES.period)) * 256));
/**
 * The texel's point of the body: [the whole periods of its height (0..15), the rest of it and its way round modulo the
 * period, both in 256ths of the period].
 */
export function bodyBytes(x, y, z) {
  const h = Math.min(ZONES.height, Math.max(0, y)), whole = Math.min(15, Math.floor(h / ZONES.period));
  return [whole, part(h - whole * ZONES.period), part(Math.atan2(x, z) * Math.hypot(x, z))];
}

/**
 * The point of an arm's texel: [whole periods, the rest in 256ths, the way round in 256ths] of `bodyBytes`, but along the
 * arm: `along` is the way from the shoulder joint towards the wrist (model units), `angle` round the arm (0 under it).
 */
export function armBytes(along, angle, radius) {
  const h = Math.max(0, along + ARM_FROM), whole = Math.min(15, Math.floor(h / ZONES.period));
  return [whole, part(h - whole * ZONES.period), part(angle * radius)];
}

/** The bind positions of the joints of a glTF document's skin: { name: [x, y, z] }. */
export function bindPositions(doc) {
  const skin = doc.getRoot().listSkins()[0], ibm = skin.getInverseBindMatrices().getArray(), out = {};
  skin.listJoints().forEach((j, i) => {
    const m = ibm.subarray(16 * i, 16 * i + 16), a = (r, c) => m[4 * c + r];   // column-major [A | b]; the joint is -A^-1 b
    const A = [0, 1, 2].map((r) => [0, 1, 2].map((c) => a(r, c))), b = [m[12], m[13], m[14]];
    const det = A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
    const cof = (r, c) => { const rs = [0, 1, 2].filter((x) => x !== r), cs = [0, 1, 2].filter((x) => x !== c); return ((r + c) % 2 ? -1 : 1) * (A[rs[0]][cs[0]] * A[rs[1]][cs[1]] - A[rs[0]][cs[1]] * A[rs[1]][cs[0]]); };
    out[j.getName()] = [0, 1, 2].map((r) => -[0, 1, 2].reduce((s, c) => s + (cof(c, r) / det) * b[c], 0));
  });
  return out;
}

/** The squared distance from point p to the segment a-b (arrays of 3). */
function segDist2(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2, t = l2 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / l2)) : 0;
  return (ap[0] - t * ab[0]) ** 2 + (ap[1] - t * ab[1]) ** 2 + (ap[2] - t * ab[2]) ** 2;
}

/** The zone's family for the gutter's ties: the edge's rings are the dress. */
const family = (z) => (z >= ZONES.zone.edge ? ZONES.zone.dress : z);

/**
 * The map: { data (RGB bytes, width x width), counts: { dress, shoes, socks, sleeve, arm, edge, gutter } }.
 * mesh: meshOf() (with `bind`, bindPositions() of its document, for the sleeves and the arms); image: { width, height,
 * channels, data } - the texture the game paints.
 */
export function buildZones(mesh, image) {
  const { position: P, uv: UV, joints: J, weights: Wt, index: I, jointNames, kneeY } = mesh;
  const { width: W, height: H, channels: C, data: tex } = image;
  const ids = (names) => new Set(names.map((n) => jointNames.indexOf(n)).filter((i) => i >= 0));
  const foot = ids(FOOT_BONES), shin = ids(SHIN_BONES);
  const Z = ZONES.zone;
  const out = new Uint8Array(W * H * 3);
  const covered = new Uint8Array(W * H);
  const counts = { dress: 0, shoes: 0, socks: 0, sleeve: 0, arm: 0, edge: 0, gutter: 0 };
  const dressPoint = new Map();   // texel -> its point of the body, for the edge's rings
  const triZone = new Uint8Array(I.length / 3);
  const px = (o) => [tex[C * o], tex[C * o + 1], tex[C * o + 2]];
  for (let t = 0; t < I.length / 3; t++) {
    const vs = [I[3 * t], I[3 * t + 1], I[3 * t + 2]];
    const texels = [];
    raster(vs.map((v) => UV[2 * v] * W), vs.map((v) => UV[2 * v + 1] * H), (x, y, a, b, c) => {
      if (x >= 0 && y >= 0 && x < W && y < H) texels.push([y * W + x, a, b, c]);
    });
    for (const [o] of texels) covered[o] = 1;
    let footW = 0, shinW = 0;
    for (const v of vs) for (let k = 0; k < 4; k++) { if (foot.has(J[4 * v + k])) footW += Wt[4 * v + k]; if (shin.has(J[4 * v + k])) shinW += Wt[4 * v + k]; }
    const cy = (P[3 * vs[0] + 1] + P[3 * vs[1] + 1] + P[3 * vs[2] + 1]) / 3;
    let zone = Z.none;
    if (footW / 3 > 0.5) zone = Z.shoes;
    else if (shinW / 3 > 0.5 && cy < kneeY) zone = Z.socks;
    else if (texels.length) {
      let dress = 0; for (const [o] of texels) if (isDress(...px(o))) dress++;
      if (dress * 2 >= texels.length) zone = Z.dress;
    }
    triZone[t] = zone;
    if (zone === Z.none) continue;
    for (const [o, a, b, c] of texels) {
      if (zone === Z.socks && !isSock(...px(o))) continue;
      const at = (k) => a * P[3 * vs[0] + k] + b * P[3 * vs[1] + k] + c * P[3 * vs[2] + k];
      if (zone !== Z.dress) { out[3 * o] = zone; continue; }   // only a pattern needs the point: the shoes and socks are one colour
      const [whole, up, round] = bodyBytes(at(0), at(1), at(2));
      out[3 * o] = zone | (whole << 4); out[3 * o + 1] = up; out[3 * o + 2] = round;
      dressPoint.set(o, [at(0), at(1), at(2)]);
    }
  }
  const segs = edgeRings(mesh, triZone, dressPoint, out);
  if (mesh.bind && segs) edgeCloth(mesh, image, out, segs);
  if (mesh.bind) armZones(mesh, image, out, covered);
  // the gutter: breadth-first from every covered texel over uncovered ones; the nearest covered texel decides, a tie
  // between two zones leaves the texel out
  const from = new Int32Array(W * H).fill(-1), dist = new Uint8Array(W * H);
  let front = [];
  for (let o = 0; o < W * H; o++) if (covered[o]) { from[o] = o; front.push(o); }
  for (let d = 1; d <= GUTTER; d++) {
    const next = [];
    for (const o of front) {
      const x = o % W, y = (o - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (from[n] < 0) { from[n] = from[o]; dist[n] = d; next.push(n); }
        else if (!covered[n] && dist[n] === d && from[n] >= 0 && family(out[3 * from[n]] & 15) !== family(out[3 * from[o]] & 15)) from[n] = -2;   // a tie
      }
    }
    front = next.filter((n) => from[n] >= 0);
  }
  for (let o = 0; o < W * H; o++) {
    if (covered[o] || from[o] < 0) continue;
    const s = from[o];
    if (!(out[3 * s] & 15)) continue;
    out.set(out.subarray(3 * s, 3 * s + 3), 3 * o);
    counts.gutter++;
  }
  for (let o = 0; o < W * H; o++) {
    if (!covered[o]) continue;
    const z = out[3 * o] & 15;
    if (z === Z.dress) counts.dress++; else if (z === Z.shoes) counts.shoes++; else if (z === Z.socks) counts.socks++;
    else if (z === Z.sleeve) counts.sleeve++; else if (z === Z.arm) counts.arm++; else if (z >= Z.edge) { counts.edge++; counts.dress++; }
  }
  return { data: out, counts };
}

/**
 * 3a: the dress's texels near its edge get the zone of their ring. The edge: the hem ring (the lowest dress vertex of
 * each sector round the body) and the dress's edges above TOP_Y. Too few sectors of the hem (a small test mesh): none.
 */
function edgeRings(mesh, triZone, dressPoint, out) {
  const { position: P, index: I } = mesh, Z = ZONES.zone, segs = [];
  const key = (v) => `${Math.round(P[3 * v] * 1e4)},${Math.round(P[3 * v + 1] * 1e4)},${Math.round(P[3 * v + 2] * 1e4)}`;
  const pt = (v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
  // the edges between the dress and the rest (welded by position: the texture's seams split the vertices)
  const edges = new Map();
  for (let t = 0; t < triZone.length; t++) for (let k = 0; k < 3; k++) {
    const a = I[3 * t + k], b = I[3 * t + (k + 1) % 3], ka = key(a), kb = key(b), e = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    const r = edges.get(e) ?? { n: 0, d: 0, a, b }; r.n++; if (triZone[t] === Z.dress) r.d++; edges.set(e, r);
  }
  for (const r of edges.values()) if (r.d && (r.d < r.n || r.n === 1) && P[3 * r.a + 1] > TOP_Y && P[3 * r.b + 1] > TOP_Y) segs.push([pt(r.a), pt(r.b)]);
  // the hem: the lowest vertex of the dress in each sector, a point well above its neighbours dropped
  const ring = new Array(HEM_SECTORS).fill(-1);
  for (let t = 0; t < triZone.length; t++) if (triZone[t] === Z.dress) for (let k = 0; k < 3; k++) {
    const v = I[3 * t + k], [x, y, z] = pt(v);
    if (y > TOP_Y || Math.hypot(x, z) < 0.08) continue;
    const s = Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * HEM_SECTORS) % HEM_SECTORS;
    if (ring[s] < 0 || y < P[3 * ring[s] + 1]) ring[s] = v;
  }
  let hem = ring.filter((v) => v >= 0);
  if (hem.length < HEM_SECTORS / 2) return null;
  hem = hem.filter((v, i) => {
    const nb = [-2, -1, 1, 2].map((d) => P[3 * hem[(i + d + hem.length) % hem.length] + 1]).sort((p, q) => p - q);
    return P[3 * v + 1] < (nb[1] + nb[2]) / 2 + 0.015;
  });
  hem.forEach((v, i) => segs.push([pt(v), pt(hem[(i + 1) % hem.length])]));
  const far = (ZONES.ring * ZONES.rings) ** 2;
  for (const [o, p] of dressPoint) {
    let d2 = far;
    for (const [a, b] of segs) { const q = segDist2(p, a, b); if (q < d2) d2 = q; }
    if (d2 >= far) continue;
    out[3 * o] = (out[3 * o] & 0xf0) | (Z.edge + Math.min(ZONES.rings - 1, Math.floor(Math.sqrt(d2) / ZONES.ring)));
  }
  return segs;
}

/**
 * 3a': the dress's own cloth on the triangles of no zone above TOP_Y (the thin strip of its neckline and straps, whose
 * triangles are mostly skin): texel by texel, not driven by the head, of the dress's colour or, within BLEND of the
 * dress's edge, of the texture's yellowish blend of it into the skin - the edge's first ring; else the model's own green
 * shows through a pattern and a trim.
 */
function edgeCloth(mesh, image, out, segs) {
  const { position: P, uv: UV, joints: J, weights: Wt, index: I, jointNames } = mesh;
  const { width: W, height: H, channels: C, data: tex } = image, Z = ZONES.zone;
  const head = new Set(jointNames.map((n, i) => (HEAD.test(n) && !/^neck/.test(n) ? i : -1)).filter((i) => i >= 0));
  const weight = (v) => { let w = 0; for (let j = 0; j < 4; j++) if (head.has(J[4 * v + j])) w += Wt[4 * v + j]; return w; };
  // the texture's blend of the green into the skin at the cloth's border (yellowish, paler): taken within BLEND of the
  // dress's edge above TOP_Y (the neckline and the straps)
  const top = segs.filter(([a, b]) => a[1] > TOP_Y && b[1] > TOP_Y);
  const cloth = (o, p) => {
    const [r, g, b] = [tex[C * o], tex[C * o + 1], tex[C * o + 2]];
    if (isDress(r, g, b)) return true;
    const [h, sat, l] = hsl(r, g, b);
    return h > 0.09 && h < 0.45 && sat > 0.1 && l > 0.3 && top.some(([a, b]) => segDist2(p, a, b) < BLEND ** 2);
  };
  for (let t = 0; t < I.length / 3; t++) {
    const vs = [I[3 * t], I[3 * t + 1], I[3 * t + 2]];
    if (vs.reduce((y, v) => y + P[3 * v + 1], 0) / 3 < TOP_Y || vs.reduce((w, v) => w + weight(v), 0) / 3 > 0.5) continue;
    raster(vs.map((v) => UV[2 * v] * W), vs.map((v) => UV[2 * v + 1] * H), (x, y, a, b, c) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const o = y * W + x;
      if (out[3 * o] & 15) return;
      const at = (k) => a * P[3 * vs[0] + k] + b * P[3 * vs[1] + k] + c * P[3 * vs[2] + k];
      if (!cloth(o, [at(0), at(1), at(2)])) return;
      const [whole, up, round] = bodyBytes(at(0), at(1), at(2));
      out[3 * o] = Z.edge | (whole << 4); out[3 * o + 1] = up; out[3 * o + 2] = round;
    });
  }
}

/** 3b: the short sleeves and the arms, texel by texel on the triangles of no zone. */
function armZones(mesh, image, out, covered) {
  const { position: P, uv: UV, joints: J, weights: Wt, index: I, jointNames, bind } = mesh;
  const { width: W, height: H, channels: C, data: tex } = image, Z = ZONES.zone;
  const set = (re) => new Set(jointNames.map((n, i) => (re.test(n) ? i : -1)).filter((i) => i >= 0));
  const hand = set(HAND), head = set(HEAD), arm = set(/^(upperarm|lowerarm)/);
  const arms = ['l', 'r'].map((s) => {
    const U = bind[`upperarm_${s}`], Hd = bind[`hand_${s}`], ax = Hd.map((v, i) => v - U[i]), len = Math.hypot(...ax), dir = ax.map((v) => v / len);
    // round the arm: e1 down-ish (perpendicular to the arm), e2 = dir x e1; the angle 0 under the arm
    const down = [0, -1, 0], k = down[0] * dir[0] + down[1] * dir[1] + down[2] * dir[2];
    let e1 = down.map((v, i) => v - k * dir[i]); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1);
    const e2 = [dir[1] * e1[2] - dir[2] * e1[1], dir[2] * e1[0] - dir[0] * e1[2], dir[0] * e1[1] - dir[1] * e1[0]];
    return { U, dir, len, e1, e2 };
  });
  const weight = (v, ids) => { let w = 0; for (let j = 0; j < 4; j++) if (ids.has(J[4 * v + j])) w += Wt[4 * v + j]; return w; };
  for (let t = 0; t < I.length / 3; t++) {
    const vs = [I[3 * t], I[3 * t + 1], I[3 * t + 2]];
    const wh = vs.map((v) => weight(v, hand)), wn = vs.map((v) => weight(v, head)), wa = vs.map((v) => weight(v, arm));
    raster(vs.map((v) => UV[2 * v] * W), vs.map((v) => UV[2 * v + 1] * H), (x, y, a, b, c) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const o = y * W + x;
      if (out[3 * o] & 15) return;
      const mix = (q) => a * q[0] + b * q[1] + c * q[2];
      if (mix(wh) > 0.5 || mix(wn) > 0.3) return;
      if (hsl(tex[C * o], tex[C * o + 1], tex[C * o + 2])[2] < 0.55) return;   // the hair, dark
      const p = [0, 1, 2].map((k) => a * P[3 * vs[0] + k] + b * P[3 * vs[1] + k] + c * P[3 * vs[2] + k]);
      const A = arms[p[0] >= 0 ? 0 : 1], d = p.map((v, i) => v - A.U[i]), al = d[0] * A.dir[0] + d[1] * A.dir[1] + d[2] * A.dir[2];
      const perp = d.map((v, i) => v - al * A.dir[i]), r = Math.hypot(...perp), part = al / A.len;
      let zone = Z.none;
      if (part > SLEEVE_END && mix(wa) > 0.5) zone = Z.arm;
      else if (part <= SLEEVE_END && r < SLEEVE_R && p[1] > SLEEVE_LOW && p[1] < SLEEVE_HIGH && Math.abs(p[0]) > SLEEVE_X) zone = Z.sleeve;
      if (!zone) return;
      const angle = Math.atan2(perp[0] * A.e2[0] + perp[1] * A.e2[1] + perp[2] * A.e2[2], perp[0] * A.e1[0] + perp[1] * A.e1[1] + perp[2] * A.e1[2]) + Math.PI;
      const [whole, up, round] = armBytes(al, angle, r);
      out[3 * o] = zone | (whole << 4); out[3 * o + 1] = up; out[3 * o + 2] = round;
    });
  }
}

/** Decodes an image to raw RGB bytes. */
export async function rgbOf(bytes) {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, channels: info.channels, data };
}

/** The map of the child model as it is in the repository now. */
export async function zonesNow() {
  const doc = await (await createIO()).read(join(ROOT, SRC_DIR, 'hero/child.glb'));
  const mesh = { ...meshOf(doc), bind: bindPositions(doc) };
  const image = await rgbOf(readFileSync(TEXTURE));
  if (image.width !== ZONES.size || image.height !== ZONES.size) throw new Error(`zones: the texture is ${image.width}x${image.height}, hero-zones.json says ${ZONES.size}`);
  return buildZones(mesh, image);
}

export const encode = (data) => sharp(Buffer.from(data), { raw: { width: ZONES.size, height: ZONES.size, channels: 3 } })
  .webp({ lossless: true, effort: 6, exact: true }).toBuffer();

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const { data, counts } = await zonesNow();
  console.log(`zones: dress ${counts.dress} (of it the edge's rings ${counts.edge}), shoes ${counts.shoes}, socks ${counts.socks}, sleeves ${counts.sleeve}, arms ${counts.arm} texels; gutter ${counts.gutter}`);
  const same = existsSync(OUT) && Buffer.from((await rgbOf(readFileSync(OUT))).data).equals(Buffer.from(data));
  if (check) {
    if (!same) { console.error(`${OUT}: out of date - run node tools/hero/zones.mjs`); process.exit(1); }
    console.log(`${OUT}: up to date`);
  } else if (same) console.log(`${OUT}: unchanged`);
  else {
    mkdirSync(dirname(OUT), { recursive: true });
    const bytes = await encode(data);
    writeFileSync(OUT, bytes);
    console.log(`${OUT}: written, ${(bytes.length / 1024).toFixed(0)} KB`);
  }
}
