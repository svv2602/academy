// @vitest-environment node
// The outside of the rubber boots holds no rust of their inside (tools/hero/wellies_stain.mjs).
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { createIO } from '../assets.mjs';
import { stain, wellyTexels } from './wellies_stain.mjs';

describe('the rubber boots\' outside (tools/hero/wellies_stain.mjs)', () => {
  it('the model in the repository holds no rust there', async () => {
    const doc = await (await createIO()).read('models-src/hero-season/season.glb');
    const { data, info } = await sharp(Buffer.from(doc.getRoot().listTextures()[0].getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const texels = [...wellyTexels(doc.getRoot().listMeshes()[0].listPrimitives()[0], info.width).keys()];
    const rust = texels.filter((i) => stain(data[3 * i], data[3 * i + 1]) > 0.5).length;
    expect(texels.length).toBeGreaterThan(20000);
    expect(rust / texels.length).toBeLessThan(0.08);   // 0.55 as Tripo painted them; 0.05 left is the pink's own shade
  });
});
