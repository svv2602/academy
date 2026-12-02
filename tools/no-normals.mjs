// node tools/no-normals.mjs [--check] : the models that ship without the normal maps their kit gives (docs/15-tech.md,
// TECH-09: the budget of the first load). The queen of the fairies - the grown-up character of the first world, made
// of the kit's base body and its ranger outfit (src/game/hero.ts `buildAdult`) - carried four normal maps of 1024 px,
// 1.3 MB of the first load for one character; the heroine has none since TECH-14. The customer looked at her with and
// without them and took them out (decision of 2026-12-02): an exception from the rule that a normal map ships lossless
// (tools/assets.mjs) - a map that is not there needs no encoding.
//
// The materials of FLAT lose their `normalTexture` in the sources (models-src/); a texture no material reads any more
// leaves the file with it. Nothing else changes: the meshes, the skins and the other textures are compared before and
// after. The model notes the cut in `asset.extras.noNormals`. A second run changes nothing; npm run assets then ships
// the sources as before and drops the maps' files from public/models/.
//   --check: write nothing; fail if a material of FLAT still has a normal map (the kit's model was put back).
import { prune } from '@gltf-transform/functions';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, SRC_DIR, createIO, readGlb } from './assets.mjs';
import { meshData, skinData } from './clips.mjs';

/** The models (paths under models-src/) and the materials of each that ship without a normal map. */
export const FLAT = {
  'hero/base.glb': ['MI_Hair_2', 'MI_Superhero_Female'],
  'hero/ranger.glb': ['MI_Ranger', 'MI_Regular_Female'],
};
/** Whose word it is, for the note in the model and the words of a failure. */
export const DECISION = 'the customer, 2026-12-02';

/** The materials of a model's JSON that have a normal map, by name. */
export const withNormals = (json) => (json.materials ?? []).filter((m) => m.normalTexture).map((m) => m.name);

/** The bytes of every texture a material reads but its normal map, by the material's name and the slot. */
function otherTextures(doc) {
  const text = (t) => (t ? `${t.getName()}:${Buffer.from(t.getImage()).toString('base64').length}:${Buffer.from(t.getImage()).subarray(0, 64).toString('base64')}` : null);
  return doc.getRoot().listMaterials().map((m) => [m.getName(), text(m.getBaseColorTexture()), text(m.getMetallicRoughnessTexture()), text(m.getOcclusionTexture()), text(m.getEmissiveTexture())]);
}

/**
 * Takes the normal map off the materials `names` of the model `bytes` and the textures nothing reads any more out of
 * the file, and notes it in `asset.extras.noNormals`. The meshes, the skins and every other texture stay as they were:
 * a difference throws. Returns the bytes of the new file.
 */
export async function dropNormals(io, bytes, names) {
  const doc = await io.readBinary(new Uint8Array(bytes));
  doc.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
  const meshes = meshData(doc), skins = skinData(doc), others = otherTextures(doc);
  const gone = [];
  for (const m of doc.getRoot().listMaterials()) {
    if (!names.includes(m.getName()) || !m.getNormalTexture()) continue;
    gone.push(m.getNormalTexture().getName());
    m.setNormalTexture(null);
  }
  // only a texture no material reads goes (a map two materials share stays while one of them keeps it); prune would
  // else also turn a texture of one colour into the material's colour
  await doc.transform(prune({ propertyTypes: ['Texture'], keepAttributes: true, keepSolidTextures: true }));
  const left = doc.getRoot().listTextures().map((t) => t.getName());
  const asset = doc.getRoot().getAsset(), earlier = asset.extras?.noNormals;
  asset.extras = { ...(asset.extras ?? {}), noNormals: { materials: [...new Set([...(earlier?.materials ?? []), ...names])], textures: [...new Set([...(earlier?.textures ?? []), ...gone.filter((t) => !left.includes(t))])], by: DECISION, tool: 'tools/no-normals.mjs' } };
  const out = await io.writeBinary(doc);
  const again = await io.readBinary(out);
  if (JSON.stringify(meshData(again)) !== JSON.stringify(meshes)) throw new Error('the meshes changed with the cut');
  if (JSON.stringify(skinData(again)) !== JSON.stringify(skins)) throw new Error('the skins changed with the cut');
  if (JSON.stringify(otherTextures(again)) !== JSON.stringify(others)) throw new Error('another texture changed with the cut');
  return Buffer.from(out);
}

/** The words of a failure: a material of FLAT has its normal map (again). */
export const backWords = (rel, names) => `${SRC_DIR}/${rel}: the material(s) ${names.join(', ')} carry a normal map, taken out by the word of ${DECISION} (1.3 MB of the first load for one character): run node tools/no-normals.mjs, then npm run assets`;

async function main() {
  const check = process.argv.includes('--check');
  const io = await createIO();
  let bad = 0;
  for (const [rel, names] of Object.entries(FLAT)) {
    const file = join(ROOT, SRC_DIR, rel);
    if (!existsSync(file)) { console.log(`missing: ${SRC_DIR}/${rel}`); bad++; continue; }
    const bytes = readFileSync(file), has = withNormals(readGlb(bytes).json).filter((n) => names.includes(n));
    if (!has.length) { console.log(`${rel}: no normal map on ${names.join(', ')} - kept`); continue; }
    if (check) { console.log(backWords(rel, has)); bad++; continue; }
    const out = await dropNormals(io, bytes, names);
    writeFileSync(file, out);
    console.log(`${rel}: the normal maps of ${has.join(', ')} taken out (${readGlb(out).json.asset.extras.noNormals.textures.join(', ')}); ${bytes.length} -> ${out.length} bytes`);
  }
  if (bad) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
