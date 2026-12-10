// Heroine's wardrobe (step 1а): the map of the zones of her texture that the wardrobe re-paints - the dress, the shoes and
// the socks - and, for each of their texels, where on her body it lies, so a dress pattern sits on the cloth and not on
// the pieces of the texture's layout. The game reads it (src/game/hero-zones.json names the file and the numbers).
//
//   node tools/hero/zones.mjs [--check]
//
// In: the mesh of models-src/hero/child.glb (bind pose, bones, UVs) and the texture the game paints,
// public/models/hero/tex/T_Child_BaseColor.webp (written by `npm run assets`; the map has its size, texel for texel).
// Out: public/hero/zones.webp, lossless, one texel per texel of that texture:
//   R - the zone in its low 4 bits: 0 none, 1 the dress, 3 the shoes, 4 the socks (hero-zones.json `zone`); in its high
//       4 bits the whole `period`s of the height of the texel's point of the body (bind pose, model units, y up);
//   G - the rest of that height, the part of a period in 256ths (0.47 mm a step: a pattern's edge stays smooth);
//   B - the way round the body at that point (the angle about the vertical axis times the point's distance from it,
//       the seam at the middle of her back), modulo `period`, in 256ths: every pattern repeats a whole number of times
//       in `period`, so the way round is needed only modulo it.
//   The height is (R >> 4) * period + (G + 0.5) / 256 * period. Only the dress has a point (a pattern needs it): the
//   shoes and the socks are one colour, their high 4 bits, G and B are 0, as everything outside the zones.
// Which texels:
//   1. triangles of the shoes: driven mostly by the bones of the feet (mean weight of the three corners > 0.5);
//   2. triangles of the socks: driven mostly by the calves and the feet, centre below the knees; of their texels only
//      the white of the sock (`isSock`), not the skin between its ragged teeth nor the back of the knee (made skin by
//      fix_skirt.mjs);
//   3. triangles of the dress: at least half of their texels in DRESS of `region()` in src/game/hero.ts;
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
 * The map: { data (RGB bytes, width x width), counts: { dress, shoes, socks, gutter } }.
 * mesh: meshOf(); image: { width, height, channels, data } - the texture the game paints.
 */
export function buildZones(mesh, image) {
  const { position: P, uv: UV, joints: J, weights: Wt, index: I, jointNames, kneeY } = mesh;
  const { width: W, height: H, channels: C, data: tex } = image;
  const ids = (names) => new Set(names.map((n) => jointNames.indexOf(n)).filter((i) => i >= 0));
  const foot = ids(FOOT_BONES), shin = ids(SHIN_BONES);
  const Z = ZONES.zone;
  const out = new Uint8Array(W * H * 3);
  const covered = new Uint8Array(W * H);
  const counts = { dress: 0, shoes: 0, socks: 0, gutter: 0 };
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
    if (zone === Z.none) continue;
    for (const [o, a, b, c] of texels) {
      if (zone === Z.socks && !isSock(...px(o))) continue;
      const at = (k) => a * P[3 * vs[0] + k] + b * P[3 * vs[1] + k] + c * P[3 * vs[2] + k];
      if (zone !== Z.dress) { out[3 * o] = zone; continue; }   // only a pattern needs the point: the shoes and socks are one colour
      const [whole, up, round] = bodyBytes(at(0), at(1), at(2));
      out[3 * o] = zone | (whole << 4); out[3 * o + 1] = up; out[3 * o + 2] = round;
    }
  }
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
        else if (!covered[n] && dist[n] === d && from[n] >= 0 && (out[3 * from[n]] & 15) !== (out[3 * from[o]] & 15)) from[n] = -2;   // a tie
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
  }
  return { data: out, counts };
}

/** Decodes an image to raw RGB bytes. */
export async function rgbOf(bytes) {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, channels: info.channels, data };
}

/** The map of the child model as it is in the repository now. */
export async function zonesNow() {
  const mesh = meshOf(await (await createIO()).read(join(ROOT, SRC_DIR, 'hero/child.glb')));
  const image = await rgbOf(readFileSync(TEXTURE));
  if (image.width !== ZONES.size || image.height !== ZONES.size) throw new Error(`zones: the texture is ${image.width}x${image.height}, hero-zones.json says ${ZONES.size}`);
  return buildZones(mesh, image);
}

export const encode = (data) => sharp(Buffer.from(data), { raw: { width: ZONES.size, height: ZONES.size, channels: 3 } })
  .webp({ lossless: true, effort: 6, exact: true }).toBuffer();

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const { data, counts } = await zonesNow();
  console.log(`zones: dress ${counts.dress}, shoes ${counts.shoes}, socks ${counts.socks} texels; gutter ${counts.gutter}`);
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
