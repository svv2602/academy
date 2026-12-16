// @vitest-environment node
// The boots and the wellies have no triangle stretched over their whole cell of the atlas (tools/hero/uv_seam.mjs).
import { describe, expect, it } from 'vitest';
import { createIO } from '../assets.mjs';
import { mendSeams } from './uv_seam.mjs';

describe('the season boots\' texture points (tools/hero/uv_seam.mjs)', () => {
  it('the model in the repository holds none stretched over its cell', async () => {
    const doc = await (await createIO()).read('models-src/hero-season/season.glb');
    expect(mendSeams(doc)).toBe(0);
  });
});
