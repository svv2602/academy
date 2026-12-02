// Runs in `npm test`: the queen of the fairies ships without her four normal maps, on purpose (tools/no-normals.mjs;
// the customer's decision of 2026-12-02). A kit's model put back into models-src/ brings them back, 1.3 MB of the first
// load: that is a failure here, with the command that takes them out again. Every other normal map is still shipped
// lossless (tools/assets.test.mjs).
// Plain .mjs on purpose: the project has no @types/node and tsconfig.json type-checks everything under src/.
import { Document } from '@gltf-transform/core';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { OUT_DIR, ROOT, SRC_DIR, createIO, readGlb } from './assets.mjs';
import { DECISION, FLAT, backWords, dropNormals, withNormals } from './no-normals.mjs';

const json = (dir, rel) => readGlb(readFileSync(join(ROOT, dir, rel))).json;
/** The names of the images the materials `names` of a model's JSON read as their normal map. */
const images = (j) => (j.images ?? []).map((i) => i.name ?? i.uri);

describe('dropNormals: the cut itself', () => {
  const png = (r, g, b) => sharp({ create: { width: 2, height: 2, channels: 3, background: { r, g, b } } }).png().toBuffer();
  /** A model of the test's own: three materials on three triangles; `Shared_N` is the normal map of two of them. */
  async function model(io) {
    const doc = new Document(), buffer = doc.createBuffer();
    const tex = async (name, colour) => doc.createTexture(name).setMimeType('image/png').setImage(new Uint8Array(await png(...colour)));
    const own = await tex('Dress_N', [128, 128, 255]), shared = await tex('Shared_N', [120, 130, 250]);
    const mats = [
      doc.createMaterial('Dress').setBaseColorTexture(await tex('Dress_C', [200, 80, 80])).setNormalTexture(own),
      doc.createMaterial('Skin').setBaseColorTexture(await tex('Skin_C', [230, 190, 170])).setNormalTexture(shared),
      doc.createMaterial('Eyes').setBaseColorTexture(await tex('Eyes_C', [90, 60, 30])).setNormalTexture(shared),
    ];
    const mesh = doc.createMesh('Body');
    for (const [i, m] of mats.entries()) {
      const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(m).setAttribute('POSITION', acc('VEC3', new Float32Array([i, 0, 0, i + 1, 0, 0, i, 1, 0])))
        .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array([0, 0, 1, 0, 0, 1]))).setIndices(acc('SCALAR', new Uint16Array([0, 1, 2]))));
    }
    doc.createScene().addChild(doc.createNode('Body').setMesh(mesh));
    return Buffer.from(await io.writeBinary(doc));
  }

  it('takes the normal map off the named materials; a texture leaves the file only when nothing reads it any more', async () => {
    const io = await createIO(), bytes = await model(io);
    expect(withNormals(readGlb(bytes).json)).toEqual(['Dress', 'Skin', 'Eyes']);
    const out = await dropNormals(io, bytes, ['Dress', 'Skin']);
    const j = readGlb(out).json;
    expect(withNormals(j)).toEqual(['Eyes']);
    // the dress's own map is gone; the one the eyes share with the skin stays for the eyes
    expect(images(j).sort()).toEqual(['Dress_C', 'Eyes_C', 'Shared_N', 'Skin_C']);
    expect(j.asset.extras.noNormals).toEqual({ materials: ['Dress', 'Skin'], textures: ['Dress_N'], by: DECISION, tool: 'tools/no-normals.mjs' });
    expect(j.materials.map((m) => m.pbrMetallicRoughness.baseColorTexture !== undefined)).toEqual([true, true, true]);
    expect(j.meshes[0].primitives.map((p) => Object.keys(p.attributes).sort())).toEqual(Array(3).fill(['POSITION', 'TEXCOORD_0']));
    expect(out.length).toBeLessThan(bytes.length);
  });

  it('a second cut changes nothing; a later one adds to the note', async () => {
    const io = await createIO(), once = await dropNormals(io, await model(io), ['Dress']);
    expect((await dropNormals(io, once, ['Dress'])).equals(once)).toBe(true);
    const more = readGlb(await dropNormals(io, once, ['Skin', 'Eyes'])).json;
    expect(more.asset.extras.noNormals).toEqual({ materials: ['Dress', 'Skin', 'Eyes'], textures: ['Dress_N', 'Shared_N'], by: DECISION, tool: 'tools/no-normals.mjs' });
    expect(withNormals(more)).toEqual([]);
  });
});

describe('the queen of the fairies ships without her normal maps', () => {
  const MAPS = ['T_Hair_2_Normal', 'T_Superhero_Female_Normal', 'T_Ranger_Normal', 'T_Regular_Female_Normal'];

  it('her two models, four materials: the hair, the head, the outfit and the arms', () => {
    expect(FLAT).toEqual({ 'hero/base.glb': ['MI_Hair_2', 'MI_Superhero_Female'], 'hero/ranger.glb': ['MI_Ranger', 'MI_Regular_Female'] });
    expect(DECISION).toBe('the customer, 2026-12-02');
    // they are the grown-up's alone: the heroine is another model (TECH-14), and only the first world builds a grown-up
    const hero = readFileSync(join(ROOT, 'src/game/hero.ts'), 'utf8');
    expect(hero).toContain("await Promise.all([gltf('hero/base'), gltf('hero/ranger'), gltf('hero/anims'), gltf('hero/hair_buns')]);");
    expect(hero).not.toMatch(/normalMap|normalScale/);      // nothing of her look is read from a normal map
  });

  it.each(Object.entries(FLAT))('%s: the source has no normal map on them, and says why', (rel, names) => {
    const j = json(SRC_DIR, rel), back = withNormals(j).filter((n) => names.includes(n));
    expect(back, back.length ? backWords(rel, back) : '').toEqual([]);
    expect(j.asset?.extras?.noNormals, `${SRC_DIR}/${rel} carries no note of the cut: run node tools/no-normals.mjs`).toMatchObject({ materials: names, by: DECISION, tool: 'tools/no-normals.mjs' });
    for (const name of names) expect(j.materials.map((m) => m.name), rel).toContain(name);
    expect(images(j).filter((i) => MAPS.includes(i)), `${SRC_DIR}/${rel} still carries the maps' pictures`).toEqual([]);
    // every material keeps its colour
    for (const m of j.materials) expect(m.pbrMetallicRoughness?.baseColorTexture, `${rel} ${m.name}`).toBeDefined();
  });

  it.each(Object.entries(FLAT))('%s: the shipped model has none either, and the maps\' files are gone from the build (npm run assets was run)', (rel, names) => {
    const j = json(OUT_DIR, rel);
    expect(withNormals(j).filter((n) => names.includes(n)), `${OUT_DIR}/${rel}: run npm run assets`).toEqual([]);
    expect(images(j).filter((i) => MAPS.some((m) => i.includes(m)))).toEqual([]);
  });

  it('the four files are not shipped; the eyes keep their small map (7 KB), which is still shipped lossless', () => {
    for (const map of MAPS) expect(existsSync(join(ROOT, OUT_DIR, 'hero/tex', `${map}.webp`)), `${OUT_DIR}/hero/tex/${map}.webp is shipped again: 1.3 MB of the first load came back - run node tools/no-normals.mjs, then npm run assets`).toBe(false);
    expect(existsSync(join(ROOT, OUT_DIR, 'hero/tex/T_Eye_Normal.webp'))).toBe(true);
    expect(withNormals(json(SRC_DIR, 'hero/base.glb'))).toEqual(['MI_Eyes']);
    expect(withNormals(json(SRC_DIR, 'hero/ranger.glb'))).toEqual([]);
  });
});
