// The new heroine's shipped model is made of parts (tools/hero/parts.py): one mesh, one primitive, one material and one
// texture, a part number per vertex (_PART) and the table of parts in the mesh's extras, as tools/hero/parts.json names
// them; the game shows the parts by its index (src/game/hero.ts showParts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_HERO_NEW_TEXTURE, OUT_DIR, ROOT, readGlb, webpSize } from '../assets.mjs';

const CONF = JSON.parse(readFileSync(join(ROOT, 'tools/hero/parts.json'), 'utf8'));
const { json } = readGlb(readFileSync(join(ROOT, OUT_DIR, 'hero-new/child.glb')));

describe('the new heroine is one mesh of parts (tools/hero/parts.py)', () => {
  it('has one mesh with one primitive, one material and one image', () => {
    expect([json.meshes.length, json.meshes[0].primitives.length, json.materials.length, json.images.length]).toEqual([1, 1, 1, 1]);
    expect(Object.keys(json.meshes[0].primitives[0].attributes)).toContain('_PART');
  });

  it('names every part of parts.json in its table: the body, her own hair and dress, the scalp, the dresses and the hairdos', () => {
    const table = JSON.parse(json.meshes[0].extras.parts);
    const ids = (from, list) => list.map((x, i) => [from + i, x.id]);
    expect(table.map((p) => [p.part, p.id])).toEqual([
      [0, 'body'], [1, 'own-hair'], [2, 'own-dress'], [3, 'scalp'], ...ids(10, CONF.dresses), ...ids(30, CONF.hair),
    ]);
    expect([CONF.dresses.length, CONF.hair.length]).toEqual([7, 6]);   // the customer, 2026-12-11: 7 dresses + 6 hairdos
  });

  it(`ships its atlas at ${MAX_HERO_NEW_TEXTURE}²`, () => {
    const uri = json.images[0].uri;
    expect(webpSize(readFileSync(join(ROOT, OUT_DIR, 'hero-new', uri)))).toEqual([MAX_HERO_NEW_TEXTURE, MAX_HERO_NEW_TEXTURE]);
  });
});
