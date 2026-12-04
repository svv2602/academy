// @vitest-environment happy-dom
// The satchel on her side (PLAY-61, ./satchel.ts): given with the first whole set, chosen in the book, kept in the save
// without a new version; its shape (./gear-shapes.ts) one mesh coloured by vertex, no shadow, on her belt.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, loadSave, type Save } from '../core/save';
import { knowWorlds } from './artifacts';
import { gotFlag, SET_SIZE, type CollectKinds } from './collections';
import type { Gear } from './gear';
import { BUILT, SATCHEL, SATCHEL_MESH, satchelGeometry } from './gear-shapes';
import { SATCHEL as SATCHEL_ID, anySetDone, chooseSatchel, giveSatchel, hasSatchel, onSatchelWear, satchelFindOf, satchelKinds, satchelWorn, wearSatchel, wearSatchelNow } from './satchel';

/** Two worlds of two sets each, as the registry knows them (./artifacts.ts). */
const kinds = (...k: string[]): CollectKinds => ({ items: k.flatMap((kind) => Array.from({ length: SET_SIZE }, () => ({ kind }))) as CollectKinds['items'] });
const FAIRY = kinds('butterfly', 'acorn'), FOREST = kinds('cone', 'berry');
beforeEach(() => knowWorlds([{ id: 'fairy', collect: FAIRY }, { id: 'forest', collect: FOREST }]));
afterEach(() => { knowWorlds([]); onSatchelWear(null); localStorage.clear(); });

/** A save with `found` of each world. */
function saveWith(found: Record<string, number[]>): Save {
  const s = defaultSave();
  for (const [id, f] of Object.entries(found)) s.worlds[id] = { ...defaultWorld(), found: f };
  return s;
}
const whole = (from: number) => Array.from({ length: SET_SIZE }, (_, i) => from + i);
/** A gear that records what is put on. */
function fakeGear() {
  const worn: Record<string, string | null> = {};
  let find: string | null = null;
  const gear = { set: (slot: string, id: string | null) => { worn[slot] = id; }, setFind: (k: string | null) => { find = k; } } as unknown as Gear;
  return { gear, worn, find: () => find };
}

describe('the satchel (./satchel.ts)', () => {
  it('is not hers before a whole set; the first whole set gives it, worn, that kind on its flap; once only', () => {
    const s = saveWith({ fairy: [0, 1, 6] });
    expect(anySetDone(s)).toBe(false);
    expect(hasSatchel(s)).toBe(false);
    expect(satchelKinds(s)).toEqual(['butterfly', 'acorn']);
    s.worlds.fairy.found = whole(6);
    expect(giveSatchel(s, 'acorn')).toBe(true);
    expect([s.owned, s.gear.side, s.satchelFind]).toEqual([[SATCHEL_ID], SATCHEL_ID, 'acorn']);
    expect(satchelWorn(s)).toBe(true);
    // the next set changes nothing
    s.worlds.forest = { ...defaultWorld(), found: whole(0) };
    expect(giveSatchel(s, 'cone')).toBe(false);
    expect([s.owned, s.satchelFind]).toEqual([[SATCHEL_ID], 'acorn']);
  });

  it('a save with a whole set from before the satchel has it, not worn, and no word: the book shows it', () => {
    const s = saveWith({ forest: whole(6) });
    expect(hasSatchel(s)).toBe(true);
    expect(satchelWorn(s)).toBe(false);
    expect(s.owned).toEqual([]);
    expect(satchelKinds(s)).toEqual(['berry']);
  });

  it('chosen in the book: a kind found at least once, or none - taken off, its kind kept; another kind - refused', () => {
    const s = saveWith({ fairy: [...whole(0), 6], forest: [7] });
    s.worlds.forest.flags = { [gotFlag('fernflower')]: true };
    expect(satchelKinds(s)).toEqual(['butterfly', 'acorn', 'berry', 'fernflower']);
    expect(chooseSatchel(s, 'cone')).toBe(false);
    expect(chooseSatchel(s, 'berry')).toBe(true);
    expect([s.gear.side, s.satchelFind, s.owned]).toEqual([SATCHEL_ID, 'berry', [SATCHEL_ID]]);
    expect(chooseSatchel(s, null)).toBe(true);
    expect([s.gear.side, s.satchelFind, satchelWorn(s)]).toEqual([null, 'berry', false]);
    expect(chooseSatchel(saveWith({ fairy: [0] }), 'butterfly')).toBe(false);   // no satchel yet
  });

  it('wears what the save says: worn with its kind, or off; a kind she may not have on its flap is none', () => {
    const s = saveWith({ fairy: whole(0) }), g = fakeGear();
    wearSatchel(s, g.gear);
    expect([g.worn.side, g.find()]).toEqual([null, null]);
    chooseSatchel(s, 'butterfly');
    wearSatchel(s, g.gear);
    expect([g.worn.side, g.find()]).toEqual([SATCHEL_ID, 'butterfly']);
    s.satchelFind = 'balloon';
    expect(satchelFindOf(s)).toBeNull();
    wearSatchel(s, g.gear);
    expect([g.worn.side, g.find()]).toEqual([SATCHEL_ID, null]);
    // the game's way to wear it now: what start.ts gives, nothing before
    expect(() => wearSatchelNow()).not.toThrow();
    let n = 0;
    onSatchelWear(() => { n++; });
    wearSatchelNow();
    expect(n).toBe(1);
  });

  it('is kept by a store and a load without a new version; an old save gets no slot worn; a damaged kind is none', () => {
    const s = saveWith({ fairy: whole(0) });
    chooseSatchel(s, 'butterfly');
    localStorage.setItem('amw-save', JSON.stringify(s));
    const back = loadSave();
    expect([back.v, back.gear.side, back.satchelFind, back.owned]).toEqual([5, SATCHEL_ID, 'butterfly', [SATCHEL_ID]]);
    const old = JSON.parse(JSON.stringify(s)) as Record<string, any>;
    delete old.satchelFind; delete old.gear.side; old.owned = [];
    localStorage.setItem('amw-save', JSON.stringify(old));
    const o = loadSave();
    expect([o.gear.side, 'satchelFind' in o, o.owned]).toEqual([null, false, []]);
    localStorage.setItem('amw-save', JSON.stringify({ ...s, satchelFind: 7 }));
    expect(loadSave().satchelFind).toBeNull();
  });
});

describe('the satchel\'s shape (./gear-shapes.ts)', () => {
  const geoOf = (g: THREE.Group) => (g.getObjectByName(SATCHEL_MESH) as THREE.Mesh).geometry;
  it('one mesh coloured by vertex, its own material made once, no shadow; with a find on its flap, light', () => {
    const a = BUILT.satchel(), b = BUILT.satchel(), meshes = a.children as THREE.Mesh[];
    expect(a.name).toBe('satchel');
    expect(meshes).toHaveLength(1);
    expect(meshes[0].name).toBe(SATCHEL_MESH);
    expect(meshes[0].castShadow).toBe(false);
    const m = meshes[0].material as THREE.MeshStandardMaterial;
    expect(m.vertexColors).toBe(true);
    expect((b.children[0] as THREE.Mesh).material).toBe(m);
    const empty = geoOf(a).attributes.position.count / 3, full = satchelGeometry('acorn');
    expect(Object.keys(full.attributes).sort()).toEqual(['color', 'normal', 'position']);
    expect(full.attributes.position.count / 3).toBeGreaterThan(empty);
    expect(full.attributes.position.count / 3).toBeLessThan(1000);
  });

  it('on her belt behind her left hip, between her waist and the hem of her dress (the 1.2 m model, y up, her left +x)', () => {
    const box = new THREE.Box3().setFromBufferAttribute(satchelGeometry('butterfly').attributes.position as THREE.BufferAttribute);
    expect(box.min.y).toBeGreaterThan(0.46);      // over the flare of her skirt
    expect(box.max.y).toBeLessThan(0.6);
    expect(SATCHEL.x).toBeGreaterThan(0.09);      // out of her waist on her left
    expect(SATCHEL.z).toBeLessThan(-0.044);       // behind her back
  });
});

// CI 47374216233: entering a world (wearSatchel by wearSaved) wrote `found: []` into the first world's save, unvisited
// since; a world's walkthrough holds every other world's save unchanged. The class: no read of the satchel writes a world.
describe('the satchel reads the worlds\' saves and writes none (CI 47374216233)', () => {
  it('in a world, in the book, on its wearing: every world\'s save stays as it was - none without `found` gets one', () => {
    const s = saveWith({ forest: [0, 1] });
    s.worlds.fairy = { ...defaultWorld(), pos: [3.5, 9] } as never;
    delete (s.worlds.fairy as { found?: number[] }).found;
    s.worlds.sky = { ...defaultWorld(), found: 'damaged' as never };
    s.owned = [SATCHEL_ID]; s.gear.side = SATCHEL_ID; s.satchelFind = 'cone';
    const before = JSON.stringify(s.worlds);
    const { gear } = fakeGear();
    expect([anySetDone(s), hasSatchel(s), satchelWorn(s)]).toEqual([false, true, true]);
    satchelKinds(s); satchelFindOf(s); wearSatchel(s, gear);
    expect(JSON.stringify(s.worlds)).toBe(before);
    expect('found' in s.worlds.fairy).toBe(false);
  });
});

