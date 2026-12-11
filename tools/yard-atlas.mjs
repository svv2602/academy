// The pieces of the yard of «Моя галявина» (the stash of decor of 2026-12-11, src/game/build/yard.ts): thirteen models
// made by Tripo, each a mesh with its own texture of 2048², joined into one source model of the place -
// models-src/glade/yard-decor.glb: a node a piece (its id the node's name, ./src/game/build/yard.ts YARD), all of them
// one material over one atlas of 1024² (4 x 4 cells of 256 px, the picture 240 px with 8 px of its own edges around it -
// a mip or the WebP of tools/assets.mjs never takes a neighbour's colour; each picture made smaller by Mitchell and
// softened by 0.8 px: Tripo's textures are speckled to the pixel, and sharper the WebP of quality 90 kept 37 dB of the
// 38 tools/assets.test.mjs holds - a cell on the plot is 31-45 px, the speckle not seen). One material, one texture: the plot draws
// every piece of the yard with one `BatchedMesh` (src/game/build/render.ts), the pipeline's limit of 1024 kept.
// Each piece is laid in metres: its footprint centred on the origin, its base at 0, its front to +z as Tripo gave it,
// scaled to its height in YARD or less, so that it fits its width.
//
//   node tools/yard-atlas.mjs <folder of the models> [--check]
//
// The folder holds model-<nn>-<name>-<id>.glb (outside the repository: the originals of the art, ~/Developer/academy-art-src/
// 2026-12-10/decor9). --check: build in memory, write nothing, fail if models-src/glade/yard-decor.glb differs.
// After it: npm run assets (worlds-data/glade/models/glade/), npm run e2e -- --update-models.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = 'models-src/glade/yard-decor.glb';
/** The atlas: SIDE² px, GRID x GRID cells, PAD px of a picture's own edge around it in its cell. */
export const SIDE = 1024, GRID = 4, PAD = 8;
const CELL = SIDE / GRID, PIC = CELL - 2 * PAD;
/**
 * The pieces: the source's name (model-<nn>-<name>-…), the piece's id, its height in metres and the widest it may be
 * (its footprint's larger side, m: a cell is 1 m; the windmill's sails stand out over its neighbours, high up).
 */
export const PIECES = [
  ['stumphouse', 'stumphouse', 0.9, 1], ['well', 'well', 1.2, 1], ['bridge', 'bridge', 0.4, 1], ['pier', 'pier', 0.4, 1],
  ['eclairbench', 'eclairbench', 0.6, 1], ['cloudswing', 'cloudswing', 1.3, 1], ['beehive', 'beehive', 0.8, 0.9],
  ['scarecrow', 'scarecrow', 1.5, 1], ['wheelbarrow', 'wheelbarrow', 0.6, 1], ['rainbarrel', 'waterbarrel', 0.9, 0.9],
  ['haystack', 'haystack', 0.8, 1], ['coop', 'coop', 0.9, 1], ['windmill', 'windmill', 1.8, 1.4],
];

const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function build(dir) {
  const files = readdirSync(dir).filter((f) => /^model-\d+-.+\.glb$/.test(f)).sort();
  const atlas = sharp({ create: { width: SIDE, height: SIDE, channels: 3, background: { r: 0, g: 0, b: 0 } } });
  const tiles = [];
  const out = new Document();
  const buffer = out.createBuffer();
  const scene = out.createScene('yard');
  const material = out.createMaterial('yard').setRoughnessFactor(0.9).setMetallicFactor(0);
  for (const [i, [name, id, height, widest]] of PIECES.entries()) {
    const file = files.find((f) => f.split('-')[2] === name);
    if (!file) throw new Error(`yard-atlas: no model-…-${name}-….glb in ${dir}`);
    const src = await io().read(join(dir, file));
    const meshes = src.getRoot().listMeshes();
    if (meshes.length !== 1 || meshes[0].listPrimitives().length !== 1) throw new Error(`yard-atlas: ${file} is not one mesh of one primitive`);
    const p = meshes[0].listPrimitives()[0];
    const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), idx = p.getIndices();
    if (!pos || !nor || !uv || !idx) throw new Error(`yard-atlas: ${file} lacks a position, normal, uv or index`);
    const lo = pos.getMin([]), hi = pos.getMax([]);
    const k = Math.min(height / (hi[1] - lo[1]), widest / Math.max(hi[0] - lo[0], hi[2] - lo[2]));
    const cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
    const n = pos.getCount(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2);
    const col = i % GRID, row = Math.floor(i / GRID), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0];
    for (let v = 0; v < n; v++) {
      pos.getElement(v, a); nor.getElement(v, b); uv.getElement(v, c);
      P.set([Math.fround((a[0] - cx) * k), Math.fround((a[1] - lo[1]) * k), Math.fround((a[2] - cz) * k)], v * 3);
      N.set(b, v * 3);
      const u = Math.min(1, Math.max(0, c[0])), w = Math.min(1, Math.max(0, c[1]));
      T.set([(col * CELL + PAD + u * PIC) / SIDE, (row * CELL + PAD + w * PIC) / SIDE], v * 2);
    }
    const prim = out.createPrimitive().setMaterial(material)
      .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(P).setBuffer(buffer))
      .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(N).setBuffer(buffer))
      .setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(T).setBuffer(buffer))
      .setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx.getArray())).setBuffer(buffer));
    scene.addChild(out.createNode(id).setMesh(out.createMesh(id).addPrimitive(prim)));
    // its picture in its cell: 240 px, its own edge pixels repeated 8 px around it
    const img = src.getRoot().listTextures()[0]?.getImage();
    if (!img) throw new Error(`yard-atlas: ${file} has no texture`);
    const tile = await sharp(Buffer.from(img)).removeAlpha().resize(PIC, PIC, { kernel: 'mitchell' }).blur(0.8)
      .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: 'copy' }).png().toBuffer();
    tiles.push({ input: tile, left: col * CELL, top: row * CELL });
  }
  // lossless: tools/assets.mjs makes its WebP of it and holds it within 38 dB (a JPEG's blocks under it took 1.2 dB)
  const png = await atlas.composite(tiles).png({ compressionLevel: 9 }).toBuffer();
  material.setBaseColorTexture(out.createTexture('yard').setMimeType('image/png').setImage(new Uint8Array(png)).setURI('yard.png'));
  return Buffer.from(await io().writeBinary(out));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], check = process.argv.includes('--check');
  if (!dir || !existsSync(dir)) { console.error('usage: node tools/yard-atlas.mjs <folder of the models> [--check]'); process.exit(2); }
  const glb = await build(dir), path = join(ROOT, OUT);
  if (check) {
    const same = existsSync(path) && readFileSync(path).equals(glb);
    console.log(same ? `yard-atlas: ${OUT} is up to date` : `yard-atlas: ${OUT} differs from what the models give`);
    process.exit(same ? 0 : 1);
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, glb);
  console.log(`yard-atlas: ${OUT} - ${PIECES.length} pieces, ${(glb.length / 1024).toFixed(0)} KB`);
}
