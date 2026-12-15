// The residents' looks are in their source files (tools/looks/residents.mjs): each thing on its bone, the crab's shell
// no longer red, the star-gazer's robe no longer purple, the fairy's clear wings gone, the sea dragon's dark wings, the
// lamb's slate face and the bear's pale belly too. A source file put back from an older copy would lose them silently.
import { describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { LOOK, LOOKS } from './residents.mjs';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** Each look's things: the bones that carry them, all in one skinned mesh `look_things`. */
const THINGS = {
  gromykhalo: ['Head'],
  kleshnya: ['Body', 'PinchR'],
  mertsal: ['Head', 'ForeR'],
  lazur: ['Head', 'Spine'],
  imbir: ['Spine'],
  bulk: [],
  pantsyr: ['Head', 'Neck'],
  tyanuchka: ['ForeR'],
  kakao: ['ForeR', 'Spine'],
  polosatik: ['ArmR', 'Body', 'Head'],
  pushok: [],
};

describe('the residents\' looks', () => {
  it('names its things as the game knows them (src/core/assets.ts LOOK_PREFIX: out of the height, no shadow)', () => {
    expect(readFileSync(new URL('../../src/core/assets.ts', import.meta.url), 'utf8')).toContain(`export const LOOK_PREFIX = '${LOOK}';`);
  });
  it('names a thing for every look', () => expect(Object.keys(THINGS).sort()).toEqual(Object.keys(LOOKS).sort()));
  for (const [id, bones] of Object.entries(THINGS)) {
    it(`${id}: its things are one mesh on its skin, each vertex wholly on its bone, colour in the vertices`, async () => {
      const doc = await io.read(LOOKS[id].file);
      const nodes = doc.getRoot().listNodes().filter((n) => n.getName().startsWith(LOOK));
      if (!bones.length) { expect(nodes).toEqual([]); return; }   // a look of colours only: no thing, no draw call more
      expect(nodes.map((n) => n.getName())).toEqual([LOOK + 'things']);
      const body = doc.getRoot().listNodes().find((n) => n.getMesh() && !n.getName().startsWith(LOOK));
      expect(nodes[0].getSkin()).toBe(body.getSkin());
      const prims = nodes[0].getMesh().listPrimitives();
      expect(prims).toHaveLength(1);
      expect(prims[0].getAttribute('COLOR_0')).toBeTruthy();
      const joints = body.getSkin().listJoints().map((j) => j.getName()), J = prims[0].getAttribute('JOINTS_0'), W = prims[0].getAttribute('WEIGHTS_0');
      const used = new Set();
      for (let i = 0; i < J.getCount(); i++) { expect(W.getElement(i, [])).toEqual([1, 0, 0, 0]); used.add(joints[J.getElement(i, [])[0]]); }
      expect([...used].sort()).toEqual([...bones].sort());
    });
  }
  /** The share of the texels of a resident's texture that `test(r, g, b)` takes. */
  const share = async (id, test, material = 'Material_0') => {
    const doc = await io.read(LOOKS[id].file);
    const tex = doc.getRoot().listMaterials().find((m) => m.getName() === material).getBaseColorTexture();
    const { data } = await sharp(Buffer.from(tex.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let n = 0;
    for (let i = 0; i < data.length; i += 3) if (test(data[i], data[i + 1], data[i + 2])) n++;
    return n / (data.length / 3);
  };
  // each share was measured on the file before its look and after (2026-12-10): before -> after
  it('kleshnya: the shell is not red (0.89 -> 0)', async () => {
    expect(await share('kleshnya', (r, g, b) => r > 120 && r > g * 1.6 && r > b * 1.6)).toBeLessThan(0.02);
  });
  it('mertsal: his purple is gone (0.44 -> 0)', async () => {
    expect(await share('mertsal', (r, g, b) => r > g * 1.5 && b > g * 1.5 && r > 40)).toBeLessThan(0.02);
  });
  it('bulk: his dark blue wings are fins of light turquoise (0.14 -> 0.016)', async () => {
    expect(await share('bulk', (r, g, b) => b > 60 && b > r * 1.25 && r + g + b < 300)).toBeLessThan(0.04);
  });
  // measured on her file before the specks were mended and after (2026-12-14)
  it('lazur: no white specks left in her chestnut locks (white 0.080 -> 0.065, chestnut 0.218 -> 0.230)', async () => {
    expect(await share('lazur', (r, g, b) => r > 215 && g > 215 && b > 215)).toBeLessThan(0.072);
    expect(await share('lazur', (r, g, b) => r > 90 && r < 160 && g > 40 && g < 90 && b < 60)).toBeGreaterThan(0.225);
  });
  it('pushok: no slate face or legs (0.27 -> 0.03)', async () => {
    expect(await share('pushok', (r, g, b) => r < 140 && b > r + 15, 'pushok')).toBeLessThan(0.06);
  });
  it('tyanuchka: no pale yellow-green belly, his belt not yellow (0.18 -> 0.025)', async () => {
    expect(await share('tyanuchka', (r, g, b) => g > 120 && r > g * 0.6 && r > b * 1.6)).toBeLessThan(0.05);
  });
  it('lazur: her clear wings are gone - no face of hers rides a wing bone (169 + their roots -> 0)', async () => {
    const doc = await io.read(LOOKS.lazur.file);
    const body = doc.getRoot().listNodes().find((n) => n.getMesh() && !n.getName().startsWith(LOOK));
    const joints = body.getSkin().listJoints().map((j) => j.getName()), wings = ['WingL', 'WingR'].map((w) => joints.indexOf(w));
    const prim = body.getMesh().listPrimitives()[0], idx = prim.getIndices(), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
    let on = 0;
    for (let f = 0; f < idx.getCount(); f++) { const i = idx.getScalar(f), js = J.getElement(i, []), ws = W.getElement(i, []); if (js.some((j, k) => wings.includes(j) && ws[k] > 0.5)) on++; }
    expect(wings).not.toContain(-1);
    expect(on).toBe(0);
  });
});

/** The raw positions of a primitive (the mesh's own frame, the same for the body and for its things: one skin). */
const positions = (prim) => prim.getAttribute('POSITION').getArray();
const bodyOfFile = async (id) => {
  const doc = await io.read(LOOKS[id].file), root = doc.getRoot();
  const body = root.listNodes().find((n) => n.getMesh() && !n.getName().startsWith(LOOK));
  const things = root.listNodes().find((n) => n.getName() === LOOK + 'things');
  const joints = things.getSkin().listJoints().map((j) => j.getName()), J = things.getMesh().listPrimitives()[0].getAttribute('JOINTS_0');
  const pts = positions(things.getMesh().listPrimitives()[0]), of = (bone) => {
    const out = [];
    for (let i = 0; i < J.getCount(); i++) if (joints[J.getElement(i, [])[0]] === bone) out.push([pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]]);
    return out;
  };
  return { body, of, bodyPrim: body.getMesh().listPrimitives()[0] };
};

describe('the things sit on the residents (nothing stands off its body)', () => {
  it('polosatik: the model\'s swirl cap is off his head, a cap of ours stands on it, the staff passes through his fist', async () => {
    const { of, bodyPrim } = await bodyOfFile('polosatik');
    // the faces that are left: none stands off the skull's ring or over its brow (the swirl was a plank over his head)
    const pos = positions(bodyPrim), J = bodyPrim.getAttribute('JOINTS_0'), W = bodyPrim.getAttribute('WEIGHTS_0'), idx = bodyPrim.getIndices().getArray();
    const joints = (await io.read(LOOKS.polosatik.file)).getRoot().listNodes().find((n) => n.getSkin()).getSkin().listJoints().map((j) => j.getName());
    const headJ = joints.indexOf('Head');
    const onHead = (i) => J.getElement(i, []).some((x, k) => x === headJ && W.getElement(i, [])[k] > 0.5);
    const used = new Set(idx);
    let worst = 0, top = 0;
    for (const i of used) if (onHead(i)) { top = Math.max(top, pos[i * 3 + 1]); if (pos[i * 3 + 1] > 0.64) worst = Math.max(worst, Math.hypot(pos[i * 3], pos[i * 3 + 2])); }
    expect(worst).toBeLessThanOrEqual(0.165);
    expect(top).toBeLessThanOrEqual(0.8);
    // our cap: its foot is on the skull's cut, its ring is no wider than the head
    const cap = of('Head');
    expect(Math.min(...cap.map((p) => p[1]))).toBeLessThanOrEqual(top + 0.04);
    expect(Math.max(...cap.map((p) => Math.hypot(p[0], p[2])))).toBeLessThanOrEqual(0.2);
    // the staff's shaft and the hand (the arm's end, 0.22 / 0.30) are the same place
    const shaft = of('ArmR').filter((p) => p[1] < 0.9);
    expect(Math.min(...shaft.map((p) => Math.hypot(p[0] + 0.22, p[2] - 0.03)))).toBeLessThanOrEqual(0.04);
  });
  it('mertsal: no clasp hangs on his beard (the gold of his hat\'s star only, high on his head)', async () => {
    const { of } = await bodyOfFile('mertsal');
    expect(of('Head').every((p) => p[1] > 1.4)).toBe(true);
  });
  it('kleshnya: the cook\'s cap stands among the eyes, not over them', async () => {
    const { of, bodyPrim } = await bodyOfFile('kleshnya');
    const pos = positions(bodyPrim);
    let eyeTop = -9;
    for (let i = 0; i < pos.length; i += 3) eyeTop = Math.max(eyeTop, pos[i + 1]);
    const foot = Math.min(...of('Body').filter((p) => p[1] > 1).map((p) => p[1]));
    expect(foot).toBeLessThan(eyeTop - 0.05);
  });
});

describe('nothing hangs by itself on a resident', () => {
  it('polosatik: no piece of the removed swirl is left behind his neck (every small piece of the body is on his face)', async () => {
    const { bodyPrim } = await bodyOfFile('polosatik');
    const P = positions(bodyPrim), idx = bodyPrim.getIndices().getArray(), n = P.length / 3, par = Array.from({ length: n }, (_, i) => i);
    const find = (v) => { while (par[v] !== v) v = par[v] = par[par[v]]; return v; };
    const seen = new Map();
    for (let i = 0; i < n; i++) { const key = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`; if (seen.has(key)) par[find(i)] = find(seen.get(key)); else seen.set(key, i); }
    for (let t = 0; t < idx.length; t += 3) { par[find(idx[t + 1])] = find(idx[t]); par[find(idx[t + 2])] = find(idx[t]); }
    const size = new Map(), front = new Map();
    for (let t = 0; t < idx.length; t += 3) { const r = find(idx[t]); size.set(r, (size.get(r) ?? 0) + 1); for (let k = 0; k < 3; k++) front.set(r, Math.max(front.get(r) ?? -9, P[idx[t + k] * 3 + 2])); }
    const loose = [...size].filter(([r, c]) => c <= 12 && front.get(r) < 0.05);
    expect(loose).toEqual([]);
  });
});
