// @vitest-environment node
// Her hairdos after tools/hero/hair_even.py (the customer 2026-12-16: «прическа с двумя косичками спереди светлая сзади
// темный клин»): each is one tone all round, no greenish band, and nothing but the hairdos' own texels was repainted.
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { describe, it, expect, beforeAll } from 'vitest';
import { createIO } from '../assets.mjs';

const HAIRDOS = { 30: 'ponytail', 31: 'braids', 32: 'bob-daisy', 33: 'curls', 34: 'buns', 35: 'chestnut-bob' };
const HUE_SPREAD = { 34: 0.025 }; // the buns are near black: their hue is noise
// the texels of her body and her dresses, as they were before the hairdos were repainted
const OTHERS = '52ddd8eb1a06c237c2bea63ba301ebb42857bf26';

function hls(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, l, 0];
  const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
  const h = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return [((h / 6) % 1 + 1) % 1, l, s];
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

let pos, uv, part, index, img, W, H, chinY, chinZ;

beforeAll(async () => {
  const doc = await (await createIO()).read('models-src/hero-new/child.glb');
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  pos = prim.getAttribute('POSITION'); uv = prim.getAttribute('TEXCOORD_0'); part = prim.getAttribute('_PART');
  index = prim.getIndices().getArray();
  const raw = await sharp(Buffer.from(doc.getRoot().listTextures()[0].getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  img = raw.data; W = raw.info.width; H = raw.info.height;
  const head = doc.getRoot().listNodes().find((n) => n.getName() === 'Head');
  const m = head.getWorldMatrix(); // glTF: y up, she looks along +z, her left is +x
  chinY = m[13]; chinZ = m[14];
});

const texel = (x, y) => [img[3 * (y * W + x)] / 255, img[3 * (y * W + x) + 1] / 255, img[3 * (y * W + x) + 2] / 255];

/** The hair of one hairdo above the chin, a sample a triangle (at its middle), by sector round her head. */
function sectors(p) {
  const out = { front: [], left: [], right: [], back: [] };
  const a = [], b = [], c = [], ua = [], ub = [], uc = [];
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]];
    if (Math.round(part.getScalar(i)) !== p) continue;
    pos.getElement(i, a); pos.getElement(j, b); pos.getElement(k, c);
    const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    if (y <= chinY + 0.04) continue;
    uv.getElement(i, ua); uv.getElement(j, ub); uv.getElement(k, uc);
    const colour = hls(...texel(Math.min(W - 1, Math.floor(((ua[0] + ub[0] + uc[0]) / 3) * W)), Math.min(H - 1, Math.floor(((ua[1] + ub[1] + uc[1]) / 3) * H))));
    const turn = (Math.atan2(x, z - chinZ) * 180) / Math.PI; // 0 her front, + her left
    out[Math.abs(turn) < 50 ? 'front' : Math.abs(turn) > 130 ? 'back' : turn > 0 ? 'left' : 'right'].push(colour);
  }
  return out;
}

describe('her hairdos are one tone all round', () => {
  for (const [p, name] of Object.entries(HAIRDOS)) {
    it(name, () => {
      const by = Object.values(sectors(Number(p)));
      const light = by.map((s) => median(s.map((c) => c[1]))), hue = by.map((s) => median(s.map((c) => c[0])));
      expect(Math.max(...light) - Math.min(...light)).toBeLessThanOrEqual(0.05);
      expect(Math.max(...hue) - Math.min(...hue)).toBeLessThanOrEqual(HUE_SPREAD[p] ?? 0.02);
      // no greenish strands left: a sector's median hid them
      const all = by.flat().filter((c) => c[2] > 0.15), main = median(all.map((c) => c[0]));
      const green = all.filter((c) => c[0] - main > 0.075 && c[0] - main < 0.3);
      expect(green.length / all.length).toBeLessThan(0.005);
    });
  }
});

describe('nothing but the hairdos was repainted', () => {
  it('the texels of her body, her own hair and her dresses are the pixels they were', () => {
    const mask = new Uint8Array(W * H), u = [[], [], []];
    for (let t = 0; t < index.length; t += 3) {
      const p = Math.round(part.getScalar(index[t]));
      if (p >= 30) continue;
      for (let k = 0; k < 3; k++) { uv.getElement(index[t + k], u[k]); u[k][0] *= W; u[k][1] *= H; }
      const [a, b, c] = u, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
          const px = x + 0.5, py = y + 0.5;
          const l1 = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / area;
          const l2 = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
          if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) mask[y * W + x] = 1;
        }
      }
    }
    const hash = createHash('sha1');
    for (let i = 0; i < W * H; i++) if (mask[i]) hash.update(img.subarray(3 * i, 3 * i + 3));
    expect(hash.digest('hex')).toBe(OTHERS);
  });
});
