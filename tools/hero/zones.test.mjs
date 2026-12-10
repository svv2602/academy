// Runs in `npm test`. tools/hero/zones.mjs on a small synthetic mesh (six triangles, a 64² texture), and the guard that
// public/hero/zones.webp is the map of the child model and texture as they are now (a fresh run gives the same pixels).
// Plain .mjs on purpose: the project has no @types/node and tsconfig.json type-checks everything under src/.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSkin } from './fix_skirt.mjs';
import { ARM_FROM, OUT, ZONES, armBytes, bodyBytes, buildZones, encode, isSock, rgbOf, zonesNow } from './zones.mjs';

const N = 64;
const SKIN = [253, 186, 159], SOCK = [252, 244, 244], GREY_SOCK = [215, 215, 222], WHITE = [250, 250, 252], GREEN = [170, 220, 140], BROWN = [80, 40, 20];
const BONES = ['root', 'pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'Head'];
const KNEE = 0.23;
const Z = ZONES.zone;
// [bone, height of the triangle, quadrant x, quadrant y, half, colour]. The lower-left half of a quadrant is (1,1) (1,31)
// (31,31); the upper-right one (3,1) (31,1) (31,29). The rest of the texture is gutter.
const TRIS = [
  ['foot_l', 0.04, 0, 0, 'low', WHITE],   // a shoe: white, all of it the shoes
  ['calf_l', 0.12, 1, 0, 'low', SOCK],    // a sock, with a patch of skin between its teeth (`TEETH`): the sock only
  ['pelvis', 0.6, 0, 1, 'low', GREEN],    // the dress
  ['Head', 1.1, 1, 1, 'low', BROWN],      // hair: no zone
  ['calf_l', 0.3, 1, 0, 'high', WHITE],   // white above the knee: not a sock
  ['ball_l', 0.02, 1, 1, 'high', GREY_SOCK], // the toe of a shoe, greyish: the shoes still
];
const TEETH = (x, y) => x > 40 && x < 50 && y > 20;          // inside the low triangle of quadrant (1, 0)
const inside = (x, y, qx, qy, half) => {
  const lx = x - qx * 32 + 0.5, ly = y - qy * 32 + 0.5;
  return half === 'low' ? lx >= 1 && ly <= 31 && ly >= lx : lx <= 31 && ly >= 1 && ly <= lx - 2;
};
const corners = (qx, qy, half) => (half === 'low' ? [[1, 1], [1, 31], [31, 31]] : [[3, 1], [31, 1], [31, 29]]).map(([u, v]) => [qx * 32 + u, qy * 32 + v]);
const triOf = (x, y) => TRIS.findIndex(([, , qx, qy, half]) => inside(x, y, qx, qy, half));

function mesh() {
  const position = [], uv = [], joints = [], weights = [];
  TRIS.forEach(([bone, h, qx, qy, half]) => {
    for (const [u, v] of corners(qx, qy, half)) {
      // the corners stand round the body's axis, at its height: x across, z towards the front
      position.push((u % 32 - 16) * 0.004, h, 0.1 + (v % 32) * 0.001); uv.push(u / N, v / N);
      joints.push(BONES.indexOf(bone), 0, 0, 0); weights.push(1, 0, 0, 0);
    }
  });
  return {
    position: new Float32Array(position), uv: new Float32Array(uv), joints: new Uint16Array(joints), weights: new Float32Array(weights),
    index: new Uint16Array([...Array(TRIS.length * 3).keys()]), jointNames: BONES, kneeY: KNEE,
  };
}
function image() {
  const data = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = triOf(x, y);
    const c = t < 0 ? [30, 30, 30] : t === 1 && TEETH(x, y) ? SKIN : TRIS[t][5];
    data.set(c, 3 * (y * N + x));
  }
  return { width: N, height: N, channels: 3, data };
}
const zoneAt = (d, x, y) => d[3 * (y * N + x)] & 15;
/** The height of the map's texel back in model units, and its way round in parts of the period. */
const pointAt = (d, x, y) => {
  const o = 3 * (y * N + x);
  return { h: (d[o] >> 4) * ZONES.period + ((d[o + 1] + 0.5) / 256) * ZONES.period, round: (d[o + 2] + 0.5) / 256 };
};

describe('tools/hero/zones.mjs on a synthetic mesh', () => {
  it('the colour tests agree with the synthetic colours', () => {
    for (const c of [SOCK, GREY_SOCK, WHITE]) expect(isSock(...c), String(c)).toBe(true);
    for (const c of [SKIN, GREEN, BROWN]) expect(isSock(...c), String(c)).toBe(false);
    expect(isSkin(...SKIN)).toBe(true);
  });

  it('hero-zones.json: every zone fits the low 4 bits, every height the high 4 bits of a period', () => {
    for (const z of Object.values(ZONES.zone)) expect(z).toBeLessThan(16);
    // the edge's rings are the last zones: 8 + ring, the last ring 15; none of them is another zone
    expect(ZONES.zone.edge + ZONES.rings - 1).toBe(15);
    for (const [k, z] of Object.entries(ZONES.zone)) if (k !== 'edge') expect(z, k).toBeLessThan(ZONES.zone.edge);
    expect(ZONES.height / ZONES.period).toBeLessThanOrEqual(15);
  });

  it('every texel of a triangle gets its zone; skin between the teeth of a sock and white above the knee get none', () => {
    const { data, counts } = buildZones(mesh(), image());
    let checked = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = triOf(x, y);
      if (t < 0) continue;
      const want = [Z.shoes, TEETH(x, y) ? Z.none : Z.socks, Z.dress, Z.none, Z.none, Z.shoes][t];
      expect(zoneAt(data, x, y), `texel ${x},${y} of triangle ${t}`).toBe(want);
      checked++;
    }
    expect(checked).toBeGreaterThan(2000);
    expect(counts.shoes).toBeGreaterThan(0);
    expect(counts.socks).toBeGreaterThan(0);
    expect(counts.dress).toBeGreaterThan(0);
  });

  it('a texel of the dress keeps its point of the body: the height within half a millimetre, the way round with it', () => {
    const { data } = buildZones(mesh(), image());
    for (const [t, x, y] of [[2, 6, 50], [2, 20, 60]]) {
      expect(triOf(x, y)).toBe(t);
      expect(pointAt(data, x, y).h, `height of texel ${x},${y}`).toBeCloseTo(TRIS[t][1], 3);
    }
    // the way round: the bytes of a known point, read back
    const [, , round] = bodyBytes(0.03, 0.6, 0.12), want = Math.atan2(0.03, 0.12) * Math.hypot(0.03, 0.12) / ZONES.period;
    expect(Math.abs((round + 0.5) / 256 - (want - Math.floor(want)))).toBeLessThan(1 / 256);
    // past the whole periods: the high 4 bits count them
    expect(bodyBytes(0, 0.5, 0.1)[0]).toBe(Math.floor(0.5 / ZONES.period));
    expect(bodyBytes(0, 9, 0.1)[0]).toBeLessThanOrEqual(15);
  });

  it('the gutter next to a triangle takes its zone and point; far from every triangle it stays out', () => {
    const { data } = buildZones(mesh(), image());
    // just under the low triangle of quadrant (0,0): a shoe
    expect(triOf(20, 32)).toBe(-1);
    expect(zoneAt(data, 20, 31)).toBe(Z.shoes);
    // the upper-right corner of quadrant (0,0) is a gutter of nothing but the shoe, 1-2 texels from it
    expect(triOf(3, 1)).toBe(-1);
    expect(zoneAt(data, 3, 1)).toBe(Z.shoes);
    // a gutter of the dress keeps the dress's point (the left edge of quadrant (0,1) is a gutter of the dress only)
    expect(triOf(0, 50)).toBe(-1);
    expect(zoneAt(data, 0, 50)).toBe(Z.dress);
    expect(pointAt(data, 0, 50).h).toBeCloseTo(TRIS[2][1], 3);
    // the shoes and the socks are one colour: no point
    expect(data.subarray(3 * (20 * N + 4) + 1, 3 * (20 * N + 4) + 3)).toEqual(new Uint8Array([0, 0]));
    expect(data[3 * (20 * N + 4)]).toBe(Z.shoes);
    // the empty upper-right half of quadrant (0,1), far from the dress: more than GUTTER texels away stays out
    expect(triOf(28, 36)).toBe(-1);
    expect(zoneAt(data, 28, 36)).toBe(Z.none);
  });

  it("an arm's point: the way along it from ARM_FROM before the shoulder, round it in parts of the period", () => {
    const [whole, up, round] = armBytes(0.1, Math.PI, 0.03);
    expect(whole * ZONES.period + ((up + 0.5) / 256) * ZONES.period).toBeCloseTo(0.1 + ARM_FROM, 3);
    const want = (Math.PI * 0.03) / ZONES.period;
    expect(Math.abs((round + 0.5) / 256 - (want - Math.floor(want)))).toBeLessThan(1 / 256);
    expect(armBytes(-1, 0, 0.03)[0]).toBe(0);   // before the cloth begins: 0, never below
  });

  it('a small mesh without the bones of the arms nor a hem gets no sleeves, arms nor edge (the dress stays the dress)', () => {
    const { counts } = buildZones(mesh(), image());
    expect([counts.sleeve, counts.arm, counts.edge]).toEqual([0, 0, 0]);
  });

  it('the file round-trips: lossless WebP gives back the bytes it was given', async () => {
    const data = new Uint8Array(ZONES.size * ZONES.size * 3);
    for (let i = 0; i < data.length; i++) data[i] = (i * 37) % 251;
    expect(Buffer.from((await rgbOf(await encode(data))).data).equals(Buffer.from(data))).toBe(true);
  });
});

describe('public/hero/zones.webp', () => {
  it('is the map of the child model and its texture now (node tools/hero/zones.mjs writes it)', async () => {
    const { data, counts } = await zonesNow();
    const file = await rgbOf(readFileSync(OUT));
    expect([file.width, file.height]).toEqual([ZONES.size, ZONES.size]);
    expect(Buffer.from(file.data).equals(Buffer.from(data)), 'out of date: run node tools/hero/zones.mjs').toBe(true);
    // the zones of the model, as seen on it 2026-12-10: the dress, the shoes and the socks are all there
    expect(counts.dress).toBeGreaterThan(50_000);
    expect(counts.shoes).toBeGreaterThan(50_000);
    expect(counts.socks).toBeGreaterThan(10_000);
    // and the cut's zones of 2026-12-10: the short sleeves, the arms to the wrists, the rings of the dress's edge
    expect(counts.sleeve).toBeGreaterThan(3_000);
    expect(counts.arm).toBeGreaterThan(10_000);
    expect(counts.edge).toBeGreaterThan(10_000);
    expect(counts.edge).toBeLessThan(counts.dress / 2);
  }, 60_000);
});
