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
  polosatik: ['ArmR', 'Body'],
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
