// node tools/clips.mjs [--check] : the animated models that ship only the clips the game plays (docs/15-tech.md,
// TECH-09: the budget of the first load). A kit's animal carries a dozen clips - attacks, a death, hit reactions -
// and the game plays three to five of them; a clip never played is a third of such a file. The models of TRIMMED lose
// every clip the code of the game does not name; they are written into models-src/ as sources, and npm run assets
// then ships them as it ships every source, losslessly (tools/assets.test.mjs compares the shipped file with this one).
//
// Which clips stay is read from the code, not written here: the game reaches a clip by its name alone - the part of
// the clip's name after the last "|" (src/core/assets.ts `rig`), handed to an Actor or looked up in a Rig's clips - so
// a clip stays when that name stands in the code of src/ as a whole string literal ('Idle', "Walk", `Gallop`), in any
// world's code and anywhere else, tests left out (`namedInCode`). A name nobody writes cannot be played.
//
// A model written here carries `asset.extras.clips` - { kept, dropped, tool } - so the cut can be read back: a second
// run changes nothing, and a dropped clip the code names later is a failure of this tool and of `npm test`
// (tools/clips.test.mjs), which say where the kit's model is to be taken again (CREDITS.md names each kit's page).
//   --check: write nothing; fail if a model still carries a clip the code does not name, or lost one it names.
import { prune } from '@gltf-transform/functions';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, SRC_DIR, createIO, readGlb, writeGlb } from './assets.mjs';

/** The models whose unplayed clips are cut (paths under models-src/). */
export const TRIMMED = ['animals_pack/Horse_White.glb', 'animals_pack/Fox.glb', 'animals_pack/Deer.glb', 'extra/mushking.glb'];

/**
 * Words of the code that equal the name of a cut clip and name no clip (a key of a text, an answer): the cut clip is
 * not asked back for them. Each with its reason; none so far.
 */
export const OTHER_WORDS = new Set([]);

/** The name the game knows a clip by: what follows the last "|" of its name in the file (src/core/assets.ts `rig`). */
export const gameName = (clip) => clip.split('|').pop();

/** Every file of the game's code under `dir`: .ts but the tests, as paths. */
function codeFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') && !e.name.endsWith('.d.ts'))
    .map((e) => join(e.parentPath, e.name));
}

/**
 * Every whole string literal of the game's code under `dir` (src/) that could be the name of a clip: a word of
 * letters, digits and "_" between two quotes of one kind. All of the code is read - every world's, the pets', the
 * heroine's - since a model of the core is played by more than one of them (the deer is a resident and a pet).
 */
export function namedInCode(dir = join(ROOT, 'src')) {
  const out = new Set();
  for (const file of codeFiles(dir)) {
    for (const m of readFileSync(file, 'utf8').matchAll(/(['"`])([A-Za-z_][A-Za-z0-9_]*)\1/g)) out.add(m[2]);
  }
  return out;
}

/** The clips of a model's JSON (`json.animations`), by the names in the file. */
export const clipsOf = (json) => (json.animations ?? []).map((a) => a.name);

/**
 * What the code says of a model with the clips `clips` (names in the file) and the note of an earlier cut `note`
 * (`asset.extras.clips`, or undefined): { keep, drop, lost } - `drop`: clips the code does not name; `lost`: clips cut
 * before that the code names now (but the words of `other`: OTHER_WORDS).
 */
export function clipPlan(clips, note, named, other = OTHER_WORDS) {
  const keep = clips.filter((c) => named.has(gameName(c))), drop = clips.filter((c) => !named.has(gameName(c)));
  const lost = (note?.dropped ?? []).filter((c) => named.has(gameName(c)) && !other.has(gameName(c)));
  return { keep, drop, lost };
}

/** The words of a failure: a clip the code names was cut from `rel`. */
export const lostWords = (rel, lost) => `${rel}: the code names the clip(s) ${lost.map(gameName).join(', ')}, cut from this model earlier: take the kit's model again (CREDITS.md names its page), put it at ${SRC_DIR}/${rel} and run node tools/clips.mjs, then npm run assets (a word that names no clip goes into OTHER_WORDS of tools/clips.mjs)`;

/** The arrays an animation or a mesh is made of, each as the text of its own bytes (to compare before and after). */
const bytesOf = (accessor) => { const a = accessor.getArray(); return `${accessor.getType()}:${a.constructor.name}:${Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64')}`; };
export function animationData(doc) {
  return Object.fromEntries(doc.getRoot().listAnimations().map((a) => [a.getName(), a.listChannels().map((c) => {
    const s = c.getSampler();
    return [c.getTargetNode()?.getName(), c.getTargetPath(), s.getInterpolation(), bytesOf(s.getInput()), bytesOf(s.getOutput())];
  })]));
}
export function meshData(doc) {
  return doc.getRoot().listMeshes().map((m) => m.listPrimitives().map((p) => [
    p.getIndices() ? bytesOf(p.getIndices()) : null, ...p.listSemantics().map((s) => [s, bytesOf(p.getAttribute(s))]),
  ]));
}
/** The skins: the joints by name and the inverse bind matrices. */
export function skinData(doc) {
  return doc.getRoot().listSkins().map((k) => [k.listJoints().map((j) => j.getName()), k.getInverseBindMatrices() ? bytesOf(k.getInverseBindMatrices()) : null]);
}

/**
 * Cuts the clips `drop` (names in the file) from the model `bytes` and notes the cut in `asset.extras.clips`. Nothing
 * else changes: the meshes, the skins and every key of the clips kept are compared with the model read, and a
 * difference throws. Returns the bytes of the new file.
 */
export async function cutClips(io, bytes, drop, earlier = undefined) {
  const doc = await io.readBinary(new Uint8Array(bytes));
  doc.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
  const meshes = meshData(doc), skins = skinData(doc), before = animationData(doc);
  // an animation disposed alone leaves its samplers, and with them their keys, in the file
  for (const a of doc.getRoot().listAnimations()) {
    if (!drop.includes(a.getName())) continue;
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  // the textures stay files beside it, referenced as the model references them (tools/simplify.mjs does the same)
  const uris = doc.getRoot().listTextures().map((t) => { const uri = t.getURI(); t.setImage(null); return uri; });
  // only the keys no clip reads any more go: prune would else take a vertex attribute its material does not use
  await doc.transform(prune({ propertyTypes: ['Accessor'], keepAttributes: true }));
  const kept = doc.getRoot().listAnimations().map((a) => a.getName());
  const asset = doc.getRoot().getAsset();
  asset.extras = { ...(asset.extras ?? {}), clips: { kept, dropped: [...(earlier?.dropped ?? []), ...drop], tool: 'tools/clips.mjs' } };
  const out = await io.writeBinary(doc);
  // what is written, read again: the same meshes, the same keys of every clip kept
  const again = await io.readBinary(out), after = animationData(again);
  if (JSON.stringify(meshData(again)) !== JSON.stringify(meshes)) throw new Error('the meshes changed with the cut');
  if (JSON.stringify(skinData(again)) !== JSON.stringify(skins)) throw new Error('the skins changed with the cut');
  for (const name of kept) if (JSON.stringify(after[name]) !== JSON.stringify(before[name])) throw new Error(`the clip ${name} changed with the cut`);
  if (Object.keys(after).length !== kept.length) throw new Error(`the file written has the clips ${Object.keys(after)}, expected ${kept}`);
  const { json, bin } = readGlb(out);
  (json.images ?? []).forEach((image, i) => { delete image.bufferView; delete image.mimeType; image.uri = uris[i]; });
  return writeGlb(json, bin);
}

async function main() {
  const check = process.argv.includes('--check');
  const named = namedInCode(), io = await createIO();
  let bad = 0;
  for (const rel of TRIMMED) {
    const file = join(ROOT, SRC_DIR, rel);
    if (!existsSync(file)) { console.log(`missing: ${SRC_DIR}/${rel}`); bad++; continue; }
    const bytes = readFileSync(file), { json } = readGlb(bytes), note = json.asset?.extras?.clips;
    const { keep, drop, lost } = clipPlan(clipsOf(json), note, named);
    if (lost.length) { console.log(lostWords(rel, lost)); bad++; continue; }
    if (!drop.length) { console.log(`${rel}: ${keep.length} clips, all named by the code - kept`); continue; }
    if (check) { console.log(`not cut: ${rel} carries the clip(s) ${drop.map(gameName).join(', ')}, which the code does not name`); bad++; continue; }
    const out = await cutClips(io, bytes, drop, note);
    writeFileSync(file, out);
    console.log(`${rel}: ${keep.length} of ${keep.length + drop.length} clips kept (${keep.map(gameName).join(', ')}); cut: ${drop.map(gameName).join(', ')}; ${bytes.length} -> ${out.length} bytes`);
  }
  if (bad) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
