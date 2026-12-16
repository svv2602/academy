// Her season things (models-src/hero-season/season.glb), after season.py: Tripo painted a rust-brown stain on the toe
// and the side of the rubber boots, the colour of their inside (2026-12-16). Every such texel of the wellies' outside -
// below the opening and above the sole - takes the tone about it in 3D; no other texel changes. Free, no Blender; run
// once, then `npm run assets`: node tools/hero/wellies_stain.mjs
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createIO } from '../assets.mjs';

export const WELLIES = 56;
const UNDER_TOP = 0.04, OVER_SOLE = 0.012;   // m: the opening's inside and the sole keep their own colours
const RED = 55;                              // red over green from which a texel is rust (the boots' pink is nearer)
const FULL = 130, NONE = 175;                // green: all rust under the first, none over the second
const CELL = 0.006;                          // m: the grid the unstained colours are gathered in
const SOFT = 0.011;                          // m: the tone about a point is a Gauss of this over those colours
const DOWN = -0.6;                           // a face turned down further than this is the sole

/** How much of the stain a colour is, 0..1. */
export const stain = (r, g) => (r - g < RED ? 0 : Math.max(0, Math.min(1, (NONE - g) / (NONE - FULL))));

/** The texels of the wellies' outside: index in the atlas and the point of the boot it paints. */
export function wellyTexels(prim, size) {
  const part = prim.getAttribute('_PART'), uv = prim.getAttribute('TEXCOORD_0'), pos = prim.getAttribute('POSITION');
  const index = prim.getIndices().getArray(), tris = [];
  let low = Infinity, top = -Infinity;
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]];
    if (Math.round(part.getScalar(v[0])) !== WELLIES) continue;
    const n = v.map((i) => prim.getAttribute('NORMAL').getElement(i, []));
    if ((n[0][1] + n[1][1] + n[2][1]) / 3 < DOWN) continue;
    const p = v.map((i) => pos.getElement(i, [])), u = v.map((i) => uv.getElement(i, []).map((a) => a * size));
    for (const q of p) { low = Math.min(low, q[1]); top = Math.max(top, q[1]); }
    tris.push({ p, u });
  }
  const out = new Map();
  for (const { p, u } of tris) {
    const d = (u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[1][1] - u[0][1]) * (u[2][0] - u[0][0]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.floor(Math.min(...u.map((q) => q[1]))); y <= Math.max(...u.map((q) => q[1])); y++) {
      for (let x = Math.floor(Math.min(...u.map((q) => q[0]))); x <= Math.max(...u.map((q) => q[0])); x++) {
        const l1 = ((x + 0.5 - u[0][0]) * (u[2][1] - u[0][1]) - (y + 0.5 - u[0][1]) * (u[2][0] - u[0][0])) / d;
        const l2 = ((u[1][0] - u[0][0]) * (y + 0.5 - u[0][1]) - (u[1][1] - u[0][1]) * (x + 0.5 - u[0][0])) / d;
        const l0 = 1 - l1 - l2;
        if (l0 < -0.02 || l1 < -0.02 || l2 < -0.02) continue;
        const at = [0, 1, 2].map((k) => l0 * p[0][k] + l1 * p[1][k] + l2 * p[2][k]);
        if (at[1] < low + OVER_SOLE || at[1] > top - UNDER_TOP) continue;
        out.set(y * size + x, at);
      }
    }
  }
  return out;
}

async function main() {
  const file = 'models-src/hero-season/season.glb', io = await createIO(), doc = await io.read(file);
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], texture = doc.getRoot().listTextures()[0];
  const { data, info } = await sharp(Buffer.from(texture.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const texels = wellyTexels(prim, info.width);
  const key = (p) => p.map((v) => Math.floor(v / CELL)).join();
  const tone = new Map();   // cell: the sum of its unstained colours
  for (const [i, p] of texels) {
    const [r, g, b] = [data[3 * i], data[3 * i + 1], data[3 * i + 2]];
    if (stain(r, g) > 0) continue;
    const c = tone.get(key(p)) ?? [0, 0, 0, 0, 0, 0, 0];   // the colours, the points, how many
    tone.set(key(p), [c[0] + r, c[1] + g, c[2] + b, c[3] + p[0], c[4] + p[1], c[5] + p[2], c[6] + 1]);
  }
  const cells = [...tone.values()].map((c) => c.slice(0, 6).map((v) => v / c[6]));
  let painted = 0;
  for (const [i, p] of texels) {
    const w = stain(data[3 * i], data[3 * i + 1]);
    if (!w) continue;
    const sum = [0, 0, 0];
    let all = 0;
    // by the middle of each cell's points, not by the cell: no square edge; every cell, so the middle of a wide stain
    // takes the tone too (a cell counts once, however many texels)
    for (const c of cells) {
      const near = Math.exp(-(((c[3] - p[0]) ** 2 + (c[4] - p[1]) ** 2 + (c[5] - p[2]) ** 2) / (2 * SOFT * SOFT)));
      for (let k = 0; k < 3; k++) sum[k] += c[k] * near;
      all += near;
    }
    for (let k = 0; k < 3; k++) data[3 * i + k] = Math.round(data[3 * i + k] * (1 - w) + (sum[k] / all) * w);
    painted++;
  }
  if (painted) {
    texture.setImage(new Uint8Array(await sharp(data, { raw: info }).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer())).setMimeType('image/jpeg');
    await io.write(file, doc);
  }
  console.log(`${file}: ${painted} texels of the wellies repainted`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
