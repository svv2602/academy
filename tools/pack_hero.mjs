// Packs the queen's body parts (the heroine's before TECH-14) and the clips of both from Quaternius CC0 sources
// into compact GLBs under models-src/hero/ (the sources of
// `npm run assets`, which compresses them into public/models/hero/).
//   node tools/pack_hero.mjs <src_dir> [--anims-only]
// <src_dir> holds the original glTF files: Superhero_Female_FullBody, Female_Ranger, Hair_*, UAL1.glb, UAL2.glb and their
// textures (Universal Base Characters, Modular Character Outfits - Fantasy, Universal Animation Library 1 and 2).
// --anims-only: only the clips (models-src/hero/anims.glb) from UAL1.glb and UAL2.glb - the meshes are left as they are.
// Drops what the game does not use (ORM/roughness maps, hood and pauldrons, 30+ combat animations, the
// mannequin mesh) so the whole character is a few MB instead of 20.
// The child heroine of TECH-14 (one Meshy-generated mesh on the same UAL skeleton) is not built here: see tools/hero/.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample } from '@gltf-transform/functions';

const src = process.argv[2], out = 'models-src/hero', animsOnly = process.argv.includes('--anims-only');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const KEEP_ANIMS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Jump_Loop', 'Jump_Land', 'Interact', 'Dance_Loop', 'Idle_Talking_Loop', 'Spell_Simple_Shoot',
  // sitting on a top up high (src/game/perch.ts; the customer's word of 2026-12-08: the poses of the library, not by code)
  'Sitting_Enter', 'Sitting_Idle_Loop', 'Sitting_Exit',
  // bending down: picking up the find of the day, crouching at a burrow, kneeling at the easel and a fence (src/game/hero-acts.ts)
  'PickUp_Table', 'Crouch_Idle_Loop', 'Fixing_Kneeling',
  // flying in her wings (src/game/player.ts; the customer's choice of 2026-12-14): up and hovering by the treading of
  // the water, the glide by the swimming forward - the same clips the sea brings for swimming in its own file
  'Swim_Idle_Loop', 'Swim_Fwd_Loop'];
/** The clips taken from the second library (UAL2.glb, the same skeleton): merged into the first's by the names of the bones. */
const KEEP_ANIMS_2 = [
  // the beds: «Посадити» plants and waters, «Зібрати» picks (src/game/hero-acts.ts)
  'Farm_PlantSeed', 'Farm_Watering', 'Farm_Harvest',
  // a nod, drinking, a chest (src/game/hero-acts.ts)
  'Yes', 'Consume', 'Chest_Open',
  // carrying a scene's thing in her hands (src/game/hero-acts.ts carry; standing - src/game/hero.ts carryIdle)
  'Walk_Carry_Loop'];

async function mesh(name, outName, drop = /$^/, keepNormal = true) {
  const doc = await io.read(`${src}/${name}.gltf`);
  for (const node of doc.getRoot().listNodes()) if (node.getMesh() && drop.test(node.getName())) node.dispose();
  for (const m of doc.getRoot().listMaterials()) {
    m.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8);
    if (!keepNormal) m.setNormalTexture(null);
  }
  await doc.transform(prune(), dedup());
  await io.write(`${out}/${outName}.glb`, doc);
  console.log(outName, doc.getRoot().listMeshes().length, 'meshes,', doc.getRoot().listTextures().map((t) => t.getURI() || t.getName()).join(' '));
}

if (!animsOnly) {
  await mesh('Superhero_Female_FullBody', 'base');
  await mesh('Female_Ranger', 'ranger', /Hood|Pauldron/);
  // Only the queen's buns: the heroine's hair is part of her model since TECH-14 (the other two styles are in models-unused/hero/).
  for (const h of ['Buns']) await mesh(`Hair_${h}`, `hair_${h.toLowerCase()}`, /$^/, false);
}

const anim = await io.read(`${src}/UAL1.glb`);
for (const a of anim.getRoot().listAnimations()) {
  if (KEEP_ANIMS.includes(a.getName())) continue;
  for (const smp of a.listSamplers()) smp.dispose();
  for (const ch of a.listChannels()) ch.dispose();
  a.dispose();
}
// the clips of the second library: copied into the first's document, each channel onto the node of its bone's name
if (KEEP_ANIMS_2.length) {
  const two = await io.read(`${src}/UAL2.glb`), byName = new Map(anim.getRoot().listNodes().map((n) => [n.getName(), n]));
  const buffer = anim.getRoot().listBuffers()[0];
  const copy = (a) => anim.createAccessor().setArray(a.getArray().slice()).setType(a.getType()).setBuffer(buffer);
  for (const a of two.getRoot().listAnimations()) {
    if (!KEEP_ANIMS_2.includes(a.getName())) continue;
    const to = anim.createAnimation(a.getName());
    for (const ch of a.listChannels()) {
      const node = byName.get(ch.getTargetNode()?.getName() ?? '');
      if (!node) throw new Error(`${a.getName()}: no bone "${ch.getTargetNode()?.getName()}" in UAL1.glb`);
      const smp = ch.getSampler();
      const s2 = anim.createAnimationSampler().setInput(copy(smp.getInput())).setOutput(copy(smp.getOutput())).setInterpolation(smp.getInterpolation());
      to.addSampler(s2).addChannel(anim.createAnimationChannel().setTargetNode(node).setTargetPath(ch.getTargetPath()).setSampler(s2));
    }
  }
}
for (const n of anim.getRoot().listNodes()) { if (n.getMesh()) { n.setMesh(null); n.setSkin(null); } }
for (const s of anim.getRoot().listSkins()) s.dispose();
// Keep rotations only (plus the hip translation that carries the bounce); fingers stay in their rest pose.
for (const a of anim.getRoot().listAnimations()) for (const ch of a.listChannels()) {
  const bone = ch.getTargetNode()?.getName() ?? '', path = ch.getTargetPath();
  const finger = /^(index|middle|ring|pinky|thumb)_/.test(bone);
  if (finger || path === 'scale' || (path === 'translation' && bone !== 'pelvis')) { ch.getSampler()?.dispose(); ch.dispose(); }
}
await anim.transform(resample(), prune({ keepLeaves: true }), dedup());
// Samplers of the removed clips leave their keyframe data behind; drop every accessor nothing points at.
for (const acc of anim.getRoot().listAccessors()) if (acc.listParents().length <= 1) acc.dispose();
await io.write(`${out}/anims.glb`, anim);
console.log('anims', anim.getRoot().listAnimations().map((a) => a.getName()).join(' '));
