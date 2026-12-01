// Runs in `npm test`: the clips of the animated models against the code of the game (tools/clips.mjs). A model of
// TRIMMED ships only the clips the code names; a clip the code names that was cut, or a clip nobody names left in such
// a model, is a failure here - as is a pet or a resident whose model lacks a clip its code plays.
// Plain .mjs on purpose: the project has no @types/node and tsconfig.json type-checks everything under src/.
import { Document } from '@gltf-transform/core';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { OUT_DIR, ROOT, SRC_DIR, createIO, readGlb } from './assets.mjs';
import { OTHER_WORDS, TRIMMED, clipPlan, clipsOf, cutClips, gameName, lostWords, namedInCode } from './clips.mjs';

const dirs = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'clips-'));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) { mkdirSync(join(dir, path, '..'), { recursive: true }); writeFileSync(join(dir, path), text); }
  return dir;
}
const source = (rel) => readGlb(readFileSync(join(ROOT, SRC_DIR, rel))).json;
const games = (json) => clipsOf(json).map(gameName);

describe('namedInCode: the names the code of the game could play', () => {
  it('reads whole string literals of every kind of quote, in every folder, and leaves the tests out', () => {
    const dir = folder({
      'game/a.ts': "actor.play('Idle'); n.actor.once(\"Yes\", `Wave`);\n// the clip Death is never played\nconst s = 'Idle_2';",
      'worlds/sea/b.ts': "const fly = { clip: 'Swim', height: 1 }; const text = 'a Punch in a sentence'; const key = 'Jump_Land';",
      'game/a.test.ts': "expect(actor.playing).toBe('Attack');",
      'types.d.ts': "declare const x: 'Weapon';",
      'game/notes.md': "'Duck'",
    });
    expect([...namedInCode(dir)].sort()).toEqual(['Idle', 'Idle_2', 'Jump_Land', 'Swim', 'Wave', 'Yes']);
  });

  it('the name of a clip is what follows the last "|" in the file, as the game reads it (src/core/assets.ts rig)', () => {
    expect(['AnimalArmature|Gallop_Jump', 'Idle', 'A|B|Walk'].map(gameName)).toEqual(['Gallop_Jump', 'Idle', 'Walk']);
    expect(readFileSync(join(ROOT, 'src/core/assets.ts'), 'utf8')).toContain("clips.set(c.name.split('|').pop()!, c);");
  });
});

describe('clipPlan: what the code says of a model', () => {
  const named = new Set(['Idle', 'Walk', 'Death']);
  it('keeps the clips the code names, drops the rest', () => {
    expect(clipPlan(['Arm|Idle', 'Arm|Attack', 'Arm|Walk', 'Arm|Jump'], undefined, new Set(['Idle', 'Walk']))).toEqual({ keep: ['Arm|Idle', 'Arm|Walk'], drop: ['Arm|Attack', 'Arm|Jump'], lost: [] });
  });
  it('a clip cut earlier that the code names now is lost; a word of the code that is no clip (OTHER_WORDS) is not', () => {
    const note = { kept: ['Arm|Idle'], dropped: ['Arm|Death', 'Arm|Attack'] };
    expect(clipPlan(['Arm|Idle'], note, named).lost).toEqual(['Arm|Death']);
    expect(clipPlan(['Arm|Idle'], note, named, new Set(['Death'])).lost).toEqual([]);
    expect(lostWords('animals/x.glb', ['Arm|Death'])).toMatch(/^animals\/x\.glb: the code names the clip\(s\) Death, cut from this model earlier: take the kit's model again/);
  });
});

describe('cutClips: the cut itself', () => {
  /** A model of the test's own: one triangle, a skin of one joint, the clips `names` (two keys each) on that joint. */
  async function model(io, names) {
    const doc = new Document(), buffer = doc.createBuffer();
    const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])))
      .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array([0, 0, 1, 0, 0, 1]))).setIndices(acc('SCALAR', new Uint16Array([0, 1, 2])));
    const joint = doc.createNode('Bone');
    const skin = doc.createSkin('Arm').addJoint(joint).setInverseBindMatrices(acc('MAT4', new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])));
    doc.createScene().addChild(doc.createNode('Body').setMesh(doc.createMesh('Body').addPrimitive(prim)).setSkin(skin).addChild(joint));
    names.forEach((name, i) => {
      const sampler = doc.createAnimationSampler().setInput(acc('SCALAR', new Float32Array([0, 1]))).setOutput(acc('VEC3', new Float32Array([i, 0, 0, i, 1, 0])));
      doc.createAnimation(name).addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(joint).setTargetPath('translation').setSampler(sampler));
    });
    return io.writeBinary(doc);
  }
  const keys = async (io, bytes) => Object.fromEntries((await io.readBinary(bytes)).getRoot().listAnimations()
    .map((a) => [a.getName(), a.listSamplers().map((s) => [[...s.getInput().getArray()], [...s.getOutput().getArray()]])]));

  it('takes the clips and their keys out, leaves the mesh, the skin and the other clips as they were, and notes the cut', async () => {
    const io = await createIO();
    const bytes = await model(io, ['Arm|Idle', 'Arm|Attack', 'Arm|Walk', 'Arm|Death']);
    const out = await cutClips(io, bytes, ['Arm|Attack', 'Arm|Death']);
    const { json } = readGlb(out);
    expect(clipsOf(json)).toEqual(['Arm|Idle', 'Arm|Walk']);
    expect(json.asset.extras.clips).toEqual({ kept: ['Arm|Idle', 'Arm|Walk'], dropped: ['Arm|Attack', 'Arm|Death'], tool: 'tools/clips.mjs' });
    expect(json.accessors.length).toBe(readGlb(bytes).json.accessors.length - 4);     // two keys' arrays per clip cut
    expect(out.length).toBeLessThan(bytes.length);
    const was = await keys(io, bytes), now = await keys(io, out);
    expect(now).toEqual({ 'Arm|Idle': was['Arm|Idle'], 'Arm|Walk': was['Arm|Walk'] });
    // the attribute no material reads stays: only the keys of the clips cut go
    expect(Object.keys(json.meshes[0].primitives[0].attributes).sort()).toEqual(['POSITION', 'TEXCOORD_0']);
    expect([json.skins.length, json.skins[0].joints.length]).toEqual([1, 1]);
  });

  it('a second cut adds to the note of the first', async () => {
    const io = await createIO();
    const once = await cutClips(io, await model(io, ['Idle', 'Attack', 'Death']), ['Attack']);
    const twice = await cutClips(io, once, ['Death'], readGlb(once).json.asset.extras.clips);
    expect(readGlb(twice).json.asset.extras.clips).toEqual({ kept: ['Idle'], dropped: ['Attack', 'Death'], tool: 'tools/clips.mjs' });
  });
});

describe('the models of the game', () => {
  const named = namedInCode();

  it('the four cut models: the animals of the first world and the mushroom king', () => {
    expect(TRIMMED).toEqual(['animals_pack/Horse_White.glb', 'animals_pack/Fox.glb', 'animals_pack/Deer.glb', 'extra/mushking.glb']);
    expect([...OTHER_WORDS]).toEqual([]);
  });

  it.each(TRIMMED)('%s carries the clips the code names and no other; no clip the code names was cut (a second run of the tool changes nothing)', (rel) => {
    const json = source(rel), note = json.asset?.extras?.clips;
    expect(note?.tool, `${rel} was not cut by tools/clips.mjs: run node tools/clips.mjs, then npm run assets`).toBe('tools/clips.mjs');
    const { drop, lost } = clipPlan(clipsOf(json), note, named, OTHER_WORDS);
    expect(lost, lost.length ? lostWords(rel, lost) : '').toEqual([]);
    expect(drop.map(gameName), `${rel} carries clips the code does not name: run node tools/clips.mjs, then npm run assets`).toEqual([]);
    expect(note.kept).toEqual(clipsOf(json));
    expect(note.dropped.length).toBeGreaterThan(0);
    // the shipped file has the same clips: npm run assets was run after the cut
    expect(clipsOf(readGlb(readFileSync(join(ROOT, OUT_DIR, rel))).json), `${OUT_DIR}/${rel}: run npm run assets`).toEqual(clipsOf(json));
  });

  it('what is left: the residents graze and look about, the fawn walks and gallops, the king nods and waves', () => {
    for (const animal of ['Horse_White', 'Fox', 'Deer']) expect(games(source(`animals_pack/${animal}.glb`)).sort(), animal).toEqual(['Eating', 'Gallop', 'Idle', 'Idle_2', 'Walk']);
    expect(games(source('extra/mushking.glb')).sort()).toEqual(['Idle', 'Jump', 'Jump_Land', 'Run', 'Walk', 'Wave', 'Yes']);
  });

  it('every pet of every world has the clips its code plays: Idle, and Walk with its run, or its flying clip (src/game/pets.ts)', () => {
    const text = readFileSync(join(ROOT, 'src/game/pets.ts'), 'utf8');
    const rows = [...text.matchAll(/^ {2}\{ id: '(\w+)', world: '\w+', model: '([\w/]+)',.*$/gm)].map((m) => ({
      id: m[1], model: m[2], run: /\brun: \{ clip: '(\w+)'/.exec(m[0])?.[1], fly: /\bfly: \{ clip: '(\w+)'/.exec(m[0])?.[1],
    }));
    expect(rows.map((r) => r.id)).toEqual(['fawn', 'owlet', 'bulchik', 'zheleyka', 'pushok']);
    for (const pet of rows) {
      const file = `${pet.model}.glb`;
      expect(existsSync(join(ROOT, SRC_DIR, file)), `${SRC_DIR}/${file}`).toBe(true);
      const has = games(source(file));
      const needs = ['Idle', ...(pet.fly ? [pet.fly] : ['Walk', ...(pet.run ? [pet.run] : [])])];
      expect(needs.filter((c) => !has.includes(c)), `the pet ${pet.id} (${file}, clips ${has.join(', ')})`).toEqual([]);
    }
    // the fawn is the deer of the first world: one of the models cut
    expect(TRIMMED).toContain(`${rows[0].model}.glb`);
  });

  it('every animated resident of the first world stands with Idle; the ones that graze and nod still can (src/worlds/fairy)', () => {
    const load = readFileSync(join(ROOT, 'src/worlds/fairy/load.ts'), 'utf8');
    const rigs = [...load.matchAll(/\brig\('([\w/]+)', [\d.]+, true\)/g)].map((m) => m[1]);
    expect(rigs).toEqual(['animals_pack/Horse_White', 'animals_pack/Fox', 'extra/mushking', 'animals_pack/Deer']);
    for (const model of rigs) expect(games(source(`${model}.glb`)), model).toContain('Idle');
    // the idle of a resident far from her: Eating or Idle_2 when its model has one (./characters.ts)
    const characters = readFileSync(join(ROOT, 'src/worlds/fairy/characters.ts'), 'utf8');
    expect(characters).toContain("n.actor.has('Eating')");
    expect(characters).toContain("n.actor.has('Idle_2')");
    // a character nods when its task is solved, if its model can (src/game/dialogue.ts): the king's does
    expect(readFileSync(join(ROOT, 'src/game/dialogue.ts'), 'utf8')).toContain("if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');");
    expect(games(source('extra/mushking.glb'))).toContain('Yes');
  });
});
