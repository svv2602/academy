import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { gltf, type Rig } from '../core/assets';
import type { WardrobeSave } from '../core/save';
import ZONES from './hero-zones.json';
import { createFeet, type Feet } from './hero-feet';
import { mainHue, paintPart, partCover, type PartTexels } from './hero-tint';
import { amuletParts, appendWear, boneNames, bootsOn, NO_CUT, wearMaterial, wearParts, type SeasonThing, type WearRow, type WearUniforms } from './hero-season';
import type { Season } from './season';
import { cutOf, heroNew, outfitOf, patternAt, sleeveAt, trimAt, type Outfit, type Paint } from './wardrobe';

/**
 * The look the start screen picks, and the wardrobe (./wardrobe.ts): the pattern of the dress, the shoes. The heroine has
 * the hairstyle of her model (TECH-14); an older save's one is not read.
 */
export interface Look { dress: string; hair: string; wardrobe?: WardrobeSave }

/**
 * The map of the zones of her texture (tools/hero/zones.mjs, public/hero/zones.webp): per texel its zone (the low 4 bits
 * of `zone`) and, for the dress, its point of the body (`point`: the whole periods of the height in the high 4 bits of
 * `zone`, the rest of it and the way round in two bytes). Null when it could not be read: the wardrobe then paints
 * nothing (the plain dress, the shoes as modelled), the game goes on.
 */
interface Zones { zone: Uint8Array; point: Uint8Array }
async function loadZones(size: number): Promise<Zones | null> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}${ZONES.file}`);
    if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    if (bmp.width !== size || bmp.height !== size) { bmp.close(); return null; }
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(bmp, 0, 0); bmp.close();
    const d = g.getImageData(0, 0, size, size).data, n = size * size;
    const zone = new Uint8Array(n), point = new Uint8Array(2 * n);
    for (let i = 0; i < n; i++) { zone[i] = d[4 * i]; point[2 * i] = d[4 * i + 1]; point[2 * i + 1] = d[4 * i + 2]; }
    return { zone, point };
  } catch {
    return null;
  }
}

/** How far the middle of a puffed sleeve stands out of the model's short one (model units: 1.5 cm). */
export const PUFF = 0.015;
/**
 * Puffed sleeves (the wardrobe's cut, ./wardrobe.ts CUTS): the vertices of the model's short sleeves (zone `sleeve` of the
 * map at their texel) pushed out along their normal, most in the middle of the sleeve and nothing at its seam and at its
 * cuff. Vertices at one place (the texture's seams split them) move together, by their mean normal: no crack opens.
 * `set(on)` puts the sleeves' vertices where the puff wants them or back where the model has them.
 */
function puffOf(mesh: THREE.SkinnedMesh, zones: Zones, size: number) {
  const geo = mesh.geometry, P = geo.getAttribute('position') as THREE.BufferAttribute, N = geo.getAttribute('normal') as THREE.BufferAttribute;
  const UV = geo.getAttribute('uv') as THREE.BufferAttribute, sk = mesh.skeleton;
  if (!P || !N || !UV) return null;
  const bind = (name: string) => {
    const i = sk.bones.findIndex((b) => b.name === name);
    return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
  };
  const arms = ['l', 'r'].map((s) => {
    const U = bind(`upperarm_${s}`), H = bind(`hand_${s}`);
    if (!U || !H) return null;
    const dir = H.clone().sub(U), len = dir.length();
    return { U, dir: dir.normalize(), len };
  });
  if (!arms[0] || !arms[1]) return null;
  // the places of the sleeves' vertices, each with its vertices, mean normal and part of the arm from the shoulder
  const at = new Map<string, { vs: number[]; n: THREE.Vector3; p: THREE.Vector3 }>(), v3 = new THREE.Vector3();
  for (let v = 0; v < P.count; v++) {
    const x = Math.min(size - 1, Math.floor(UV.getX(v) * size)), y = Math.min(size - 1, Math.floor(UV.getY(v) * size));
    if ((zones.zone[y * size + x] & 15) !== ZONES.zone.sleeve) continue;
    v3.fromBufferAttribute(P, v);
    const k = `${Math.round(v3.x * 1e4)},${Math.round(v3.y * 1e4)},${Math.round(v3.z * 1e4)}`;
    const e = at.get(k) ?? { vs: [], n: new THREE.Vector3(), p: v3.clone() };
    e.vs.push(v); e.n.add(new THREE.Vector3().fromBufferAttribute(N, v)); at.set(k, e);
  }
  // the vertices of the same places that are not of the sleeve's texels (the other side of a seam) move with them
  for (let v = 0; v < P.count; v++) {
    v3.fromBufferAttribute(P, v);
    const e = at.get(`${Math.round(v3.x * 1e4)},${Math.round(v3.y * 1e4)},${Math.round(v3.z * 1e4)}`);
    if (e && !e.vs.includes(v)) { e.vs.push(v); e.n.add(new THREE.Vector3().fromBufferAttribute(N, v)); }
  }
  const places = [...at.values()].map((e) => {
    const A = arms[e.p.x >= 0 ? 0 : 1]!;
    return { ...e, n: e.n.normalize(), t: e.p.clone().sub(A.U).dot(A.dir) / A.len };
  });
  if (!places.length) return null;
  // her own copy of the geometry: the clones of the model share the loaded one, and its places stay the model's
  mesh.geometry = geo.clone();
  const PA = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const lo = Math.min(...places.map((e) => e.t)), hi = PUFF_CUFF;
  const base = new Float32Array(3 * PA.count);
  for (let v = 0; v < PA.count; v++) { base[3 * v] = PA.getX(v); base[3 * v + 1] = PA.getY(v); base[3 * v + 2] = PA.getZ(v); }
  let on = false;
  return {
    /** How many places of the sleeves move (the walkthrough's measure). */
    places: places.length,
    set(want: boolean) {
      if (want === on) return;
      on = want;
      for (const e of places) {
        const f = Math.max(0, Math.min(1, (e.t - lo) / (hi - lo))), k = want ? PUFF * Math.sin(Math.PI * f) ** 0.7 : 0;
        for (const v of e.vs) PA.setXYZ(v, base[3 * v] + e.n.x * k, base[3 * v + 1] + e.n.y * k, base[3 * v + 2] + e.n.z * k);
      }
      PA.needsUpdate = true;
    },
  };
}
/** Where the puff ends: the cuff of the model's sleeve, in parts of the arm from the shoulder (tools/hero/zones.mjs SLEEVE_END). */
const PUFF_CUFF = 0.17;

/** Game animation names -> clips of the Universal Animation Library. */
const CLIPS: Record<string, string> = {
  Idle: 'Idle_Loop', Walk: 'Walk_Loop', Run: 'Jog_Fwd_Loop', Jump: 'Jump_Loop', Land: 'Jump_Land',
  Interact: 'Interact', Dance: 'Dance_Loop', Talk: 'Idle_Talking_Loop', Wave: 'Spell_Simple_Shoot',
  // sitting on a top up high (src/game/perch.ts)
  SitDown: 'Sitting_Enter', Sit: 'Sitting_Idle_Loop', SitUp: 'Sitting_Exit',
  // the beds (src/game/hero-acts.ts): planting and watering by «Посадити», picking by «Зібрати»
  Plant: 'Farm_PlantSeed', Water: 'Farm_Watering', Harvest: 'Farm_Harvest',
  // a nod (a choice made: the start screen, the shop, «Так!»), drinking a potion, opening a chest
  Nod: 'Yes', Drink: 'Consume', OpenChest: 'Chest_Open',
  // walking with something in her hands (a scene's leaf, sprout, crown: src/game/hero-acts.ts carry)
  Carry: 'Walk_Carry_Loop',
  // bending down: the find of the day picked up, a look into a burrow, kneeling at the easel and at a fence
  PickUp: 'PickUp_Table', Crouch: 'Crouch_Idle_Loop', Kneel: 'Fixing_Kneeling',
};
/**
 * Game names -> clips of the same library that a world may bring for the heroine in a file of its own (her "world
 * clips", `worldClips` below): the swimming of a water world (WorldDef.move). The shared hero/anims.glb has none of them.
 */
const WORLD_CLIPS: Record<string, string> = { Swim: 'Swim_Fwd_Loop', Float: 'Swim_Idle_Loop' };
/**
 * In the water (WorldDef.move, kind 'swim') the heroine's standing, walking and running are played by the swimming clips:
 * src/game/player.ts hands this to the one point every clip of hers goes through (Actor.rename). Talk, Dance and the rest
 * play as they are.
 */
export const SWIM_NAMES: Readonly<Record<string, string>> = { Idle: 'Float', Walk: 'Swim', Run: 'Swim' };
/**
 * While a scene has her carry something (src/game/hero-acts.ts carry): walking and running by the library's carrying
 * walk, standing by Idle with the arms of that walk held still (`carryIdle`: the library has no standing carry).
 */
export const CARRY_NAMES: Readonly<Record<string, string>> = { Idle: 'CarryIdle', Walk: 'Carry', Run: 'Carry' };
/** The bones of a clip that are her arms and hands (the library's skeleton): the shoulders down to the fingertips. */
const ARM = /^(clavicle|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/;
/**
 * Standing with something in her hands: `idle` with the tracks of her arms taken from the first frame of `carry`, held
 * through the whole clip (the legs, the body and the head breathe as in Idle).
 */
export function carryIdle(idle: THREE.AnimationClip, carry: THREE.AnimationClip): THREE.AnimationClip {
  const arms = new Map(carry.tracks.filter((t) => ARM.test(t.name)).map((t) => [t.name, t]));
  const tracks = idle.tracks.map((t) => {
    const c = arms.get(t.name);
    if (!c) return t.clone();
    const n = c.getValueSize(), first = Array.from(c.values.slice(0, n));
    const T = c.constructor as new (name: string, times: number[], values: number[]) => THREE.KeyframeTrack;
    return new T(t.name, [0, idle.duration], [...first, ...first]);
  });
  return new THREE.AnimationClip('CarryIdle', idle.duration, tracks);
}

/**
 * Her clips whose feet the scaled pelvis leaves off the ground: the pelvis is scaled by her legs (`scaledPelvis`), but a
 * child's legs are not the library's in proportion, and with the knees bent deep (a crouch) the feet came 4.5 cm over the
 * ground. `groundClips` puts each down by its lowest foot against Idle's.
 */
const GROUNDED = ['Crouch'];
/**
 * The new heroine (?hero=new): her legs are shorter still against her pelvis (big shoes, a high ankle), so every clip
 * that bends the knees deep put her feet up to 4.7 cm into the ground (the block heroine, 2026-12-11): those go down
 * to Idle's ground the same way.
 */
const GROUNDED_NEW = ['Crouch', 'Jump', 'Land', 'Plant', 'Kneel'];
/** The foot bones a pose stands on (the measure of the block heroine of tools/shot.mjs). */
const FEET = ['foot_l', 'foot_r', 'ball_l', 'ball_r'];
/**
 * Puts the clips `names` down on the ground of Idle: the lowest of her feet over 13 times of each clip, against Idle's,
 * taken off the pelvis's track (in its parent's units: the library's z up).
 */
export function groundClips(model: THREE.Object3D, clips: Map<string, THREE.AnimationClip>, names: readonly string[]) {
  const pelvis = model.getObjectByName('pelvis'), feet = FEET.map((n) => model.getObjectByName(n)).filter((b): b is THREE.Object3D => !!b);
  if (!pelvis?.parent || !feet.length || !clips.has('Idle')) return;
  const mixer = new THREE.AnimationMixer(model), v = new THREE.Vector3();
  const lowest = (clip: THREE.AnimationClip) => {
    const a = mixer.clipAction(clip); a.play();
    let low = Infinity;
    for (let k = 0; k <= 12; k++) {
      mixer.setTime(clip.duration * k / 12); model.updateMatrixWorld(true);
      for (const f of feet) low = Math.min(low, f.getWorldPosition(v).y);
    }
    a.stop(); mixer.uncacheAction(clip);
    return low;
  };
  const ground = lowest(clips.get('Idle')!);
  for (const name of names) {
    const clip = clips.get(name), track = clip?.tracks.find((t) => t.name === 'pelvis.position');
    if (!clip || !track) continue;
    const up = v.setFromMatrixColumn(pelvis.parent.matrixWorld, 2).y;      // world y of one unit of the pelvis's z
    if (Math.abs(up) < 1e-9) continue;
    const by = (lowest(clip) - ground) / up;
    for (let i = 2; i < track.values.length; i += 3) track.values[i] -= by;
  }
  mixer.stopAllAction(); mixer.uncacheRoot(model);
}

/** Crown height of the heroine standing in Idle: the same as the adult-body heroine had before TECH-14 (R17). */
export const HERO_TOP = 1.53;

const skinned = (root: THREE.Object3D) => {
  const out: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) out.push(o as THREE.SkinnedMesh); });
  return out;
};
const boneMap = (root: THREE.Object3D) => {
  const bones: Record<string, THREE.Bone> = {};
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone; });
  return bones;
};
/** Copies of the game's clips that exist in `anims`, each passed through `edit`. */
function gameClips(anims: THREE.AnimationClip[], edit: (clip: THREE.AnimationClip) => void, table = CLIPS) {
  const clips = new Map<string, THREE.AnimationClip>();
  for (const [name, src] of Object.entries(table)) {
    const clip = anims.find((a) => a.name === src)?.clone();
    if (!clip) continue;
    edit(clip);
    clips.set(name, clip);
  }
  return clips;
}

/** Keeps only the triangles driven mostly by the given bones (cuts the head off the full base body). */
function keepBones(mesh: THREE.SkinnedMesh, names: string[]) {
  const ids = new Set<number>();
  mesh.skeleton.bones.forEach((b, i) => { if (names.includes(b.name)) ids.add(i); });
  const g = mesh.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), idx = g.index!.array, out: number[] = [];
  const w = (v: number) => { let s = 0; for (let k = 0; k < 4; k++) if (ids.has(si.getComponent(v, k))) s += sw.getComponent(v, k); return s; };
  for (let i = 0; i < idx.length; i += 3) if (w(idx[i]) + w(idx[i + 1]) + w(idx[i + 2]) > 1.2) out.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(out);
}

/**
 * An adult character of a world, assembled from separately rigged CC0 parts that share one 65-bone skeleton:
 * head of the base body + an outfit + the buns, all re-bound to the base skeleton so a single AnimationMixer drives
 * everything. This was the heroine before TECH-14; adult characters keep it (brief R15).
 */
export async function buildAdult(look: Look & { trim?: string }, height: number, headScale: number): Promise<Rig & { setLook(l: Look & { trim?: string }): void; headBone: THREE.Object3D; bones: Record<string, THREE.Object3D> }> {
  const [baseSrc, outfitSrc, anims, hairSrc] = await Promise.all([gltf('hero/base'), gltf('hero/ranger'), gltf('hero/anims'), gltf('hero/hair_buns')]);
  // Every character gets its own copy of the parts and materials, so several can coexist.
  const mats = new Map<THREE.Material, THREE.Material>();
  const copy = (src: THREE.Object3D) => {
    const c = cloneSkinned(src);
    c.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const orig = m.material as THREE.Material;
      if (!mats.has(orig)) mats.set(orig, orig.clone());
      m.material = mats.get(orig)!;
      if (m.geometry.index) m.geometry = m.geometry.clone();
    });
    return c;
  };
  const model = copy(baseSrc.scene), outfit = copy(outfitSrc.scene), hair = copy(hairSrc.scene);
  const bones = boneMap(model);
  const armature = model.getObjectByName('Armature')!;
  const adopt = (m: THREE.SkinnedMesh) => {
    m.bind(new THREE.Skeleton(m.skeleton.bones.map((b) => bones[b.name]), m.skeleton.boneInverses), m.bindMatrix);
    armature.add(m);
  };

  let skin: THREE.MeshStandardMaterial | null = null;
  for (const m of skinned(model)) if (m.name.startsWith('Superhero')) { keepBones(m, ['Head', 'neck_01']); skin = m.material as THREE.MeshStandardMaterial; }
  skin?.color.setRGB(1.3, 1.2, 1.16); // a touch lighter and rosier than the source texture

  let dressMat: THREE.MeshStandardMaterial | null = null;
  for (const m of skinned(outfit)) {
    adopt(m);
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'MI_Ranger') dressMat = mat; else mat.color.setRGB(1.3, 1.2, 1.16);
  }
  const dressSource = dressMat!.map!.image as CanvasImageSource & { width: number; height: number };
  const dressTexture = dressMat!.map!;

  const hairMats: THREE.MeshStandardMaterial[] = [];
  for (const m of skinned(hair)) { adopt(m); hairMats.push(m.material as THREE.MeshStandardMaterial); }
  for (const m of skinned(model)) if (m.name === 'Eyebrows') hairMats.push(m.material = (m.material as THREE.MeshStandardMaterial).clone());

  for (const m of skinned(model)) { m.castShadow = true; m.frustumCulled = false; (m.material as THREE.MeshStandardMaterial).metalness = 0; }

  /** Re-paints every green texel of the outfit in the chosen dress colour, keeping the painted shading. */
  function paintDress(hex: string, trim?: string) {
    const target = { h: 0, s: 0, l: 0 }; new THREE.Color(hex).getHSL(target, THREE.SRGBColorSpace);
    const leather = { h: 0, s: 0, l: 0 }; if (trim) new THREE.Color(trim).getHSL(leather, THREE.SRGBColorSpace);
    const c = document.createElement('canvas'); c.width = dressSource.width; c.height = dressSource.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(dressSource, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
    for (let i = 0; i < p.length; i += 4) {
      col.setRGB(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
      if (hsl.h > 0.19 && hsl.h < 0.48 && hsl.s > 0.18) {
        col.setHSL(target.h, Math.min(1, hsl.s * 1.05), Math.min(0.86, hsl.l * 2.3 + 0.16), THREE.SRGBColorSpace);
        const o = col.getHex(THREE.SRGBColorSpace);
        p[i] = o >> 16; p[i + 1] = (o >> 8) & 255; p[i + 2] = o & 255;
      } else if (trim && hsl.h < 0.14 && hsl.s > 0.2 && hsl.l < 0.6) {
        // the leather of the outfit (belts, cuffs, boots) in the trim's colour, its shading kept
        col.setHSL(leather.h, Math.max(leather.s, hsl.s), Math.min(0.8, hsl.l * 1.6 + 0.12), THREE.SRGBColorSpace);
        const o = col.getHex(THREE.SRGBColorSpace);
        p[i] = o >> 16; p[i + 1] = (o >> 8) & 255; p[i + 2] = o & 255;
      }
    }
    g.putImageData(d, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = dressTexture.wrapS; tex.wrapT = dressTexture.wrapT; tex.anisotropy = 4;
    if (dressMat!.map !== dressTexture) dressMat!.map!.dispose();
    dressMat!.map = tex;
  }

  let painted = '';
  function setLook(l: Look & { trim?: string }) {
    const key = `${l.dress}/${l.trim ?? ''}`;
    if (key !== painted) { paintDress(l.dress, l.trim); painted = key; }
    for (const m of hairMats) m.color.set(l.hair);
  }
  setLook(look);

  // Normalise height from the bind pose, then make the head a little bigger for storybook proportions.
  model.updateMatrixWorld(true);
  const top = new THREE.Vector3(); bones.Head.getWorldPosition(top);
  model.scale.setScalar(height / (top.y * 1.12));
  const baseHead = bones.Head.scale.clone();
  const root = new THREE.Group(); root.add(model);
  // The head keeps its enlarged scale: animations must not write to it.
  const clips = gameClips(anims.animations, (clip) => { clip.tracks = clip.tracks.filter((t) => !(t.name.startsWith('Head.') && t.name.endsWith('.scale'))); });
  bones.Head.scale.copy(baseHead).multiplyScalar(headScale);
  return { root, model, clips, setLook, headBone: bones.Head, bones };
}

/**
 * The new heroine (step A of her replacement, the customer's word of 2026-12-11): ?hero=new loads her model
 * (hero-new/child, out of the first load: tools/world-files.mjs HERO_NEW) in place of hero/child. Until her own zones and
 * parts are made, her texture is shown as it is: the look's colours, patterns and sleeves do not touch it.
 */
export { heroNew } from './wardrobe';

/**
 * The parts of the new heroine's one mesh (tools/hero/parts.py: the vertex attribute _PART, its table in the mesh's
 * extras): 0 the body, 1 her own hair, 2 her own dress, 3 the scalp under another hairdo, 10+ the dresses, 30+ the
 * hairdos. Until the wardrobe swaps them (step D) she wears her own: the index keeps the triangles of OWN_PARTS only.
 * The whole index stays in userData.allIndex for the swap.
 */
export const OWN_PARTS = [0, 1, 2];
/** Above her ankle bones in her bind pose, metres: the top of her shoes, hidden under boots (./hero-season.ts). */
export const ANKLE_UP = 0.02;
const BODY = 0, OWN_HAIR = 1, OWN_DRESS = 2, SCALP = 3;
/** A row of the table of parts in her mesh's extras (`userData.parts`, a JSON string). */
export interface PartRow { part: number; id: string }

/**
 * The parts she wears in an outfit: the body; her own dress or the dress of `cut` (`cut-<id>`); her own hair or the
 * hairdo of `hairdo` (`hair-<id>`) with the scalp under it. A dress or hairdo her table has not (a model of an older
 * build) is her own.
 */
export function partsOf(table: readonly PartRow[], outfit: Pick<Outfit, 'cut' | 'hairdo'>): number[] {
  const find = (id: string, from: number, to: number) => table.find((r) => r.id === id && r.part >= from && r.part < to)?.part;
  const dress = outfit.cut === 'cut-own' ? undefined : find(outfit.cut.slice(4), 10, 30);
  const hair = outfit.hairdo === 'hair-own' ? undefined : find(outfit.hairdo.slice(5), 30, 100);
  return [BODY, ...(hair === undefined ? [OWN_HAIR] : [SCALP, hair]), dress ?? OWN_DRESS].sort((a, b) => a - b);
}
export function showParts(geometry: THREE.BufferGeometry, parts: readonly number[]): void {
  const part = geometry.getAttribute('_part');
  if (!part) return;
  const all = (geometry.userData.allIndex ??= geometry.index!.array.slice()) as ArrayLike<number>;
  const keep = new Set(parts), out: number[] = [];
  for (let i = 0; i < all.length; i += 3) if (keep.has(Math.round(part.getX(all[i])))) out.push(all[i], all[i + 1], all[i + 2]);
  geometry.setIndex(out);
}

/** A skinned mesh's bounding box (posed, as SkinnedMesh.computeBoundingBox) over the vertices its index draws only. */
export function shownBox(mesh: THREE.SkinnedMesh): void {
  const box = (mesh.boundingBox ??= new THREE.Box3()).makeEmpty(), v = new THREE.Vector3(), seen = new Set<number>();
  for (const i of mesh.geometry.index!.array) if (!seen.has(i)) { seen.add(i); box.expandByPoint(mesh.getVertexPosition(i, v)); }
}

/**
 * The new heroine's re-paint (./hero-tint.ts): nothing until a colour is asked for; then her atlas goes into a canvas
 * once, each part's texels are found once, and a change paints only the parts whose colour changed.
 */
function tintOf(mesh: THREE.SkinnedMesh, mat: THREE.MeshStandardMaterial) {
  let canvas: { g: CanvasRenderingContext2D; data: ImageData; orig: Uint8ClampedArray; tex: THREE.CanvasTexture } | null = null;
  const found = new Map<number, PartTexels>(), now = new Map<number, string | null>();
  const open = () => {
    const source = mat.map!, img = source.image as CanvasImageSource & { width: number; height: number };
    const el = document.createElement('canvas'); el.width = img.width; el.height = img.height;
    const g = el.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, el.width, el.height);
    const tex = new THREE.CanvasTexture(el);
    tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = source.wrapS; tex.wrapT = source.wrapT; tex.anisotropy = 4;
    mat.map = tex; mat.needsUpdate = true;
    return { g, data, orig: data.data.slice(), tex };
  };
  const texelsOf = (part: number) => {
    let t = found.get(part);
    if (!t) {
      const geo = mesh.geometry, { width: w, height: h } = canvas!.data;
      const index = (geo.userData.allIndex ?? geo.index!.array) as ArrayLike<number>;
      const uvA = geo.getAttribute('uv'), partA = geo.getAttribute('_part'), n = uvA.count;
      const uv = new Float32Array(2 * n), of = new Float32Array(n);   // read through the attributes: they may be packed
      for (let i = 0; i < n; i++) { uv[2 * i] = uvA.getX(i); uv[2 * i + 1] = uvA.getY(i); of[i] = partA.getX(i); }
      t = mainHue(canvas!.orig, partCover(uv, of, index, [part], w, h));
      found.set(part, t);
    }
    return t;
  };
  return {
    /** The colour of each part named (null - its own); the others as they are. */
    set(colors: readonly [number, string | null][]) {
      const change = colors.filter(([p, c]) => (now.get(p) ?? null) !== c);
      if (!change.length || (!canvas && change.every(([, c]) => c === null))) return;
      canvas ??= open();
      for (const [p, c] of change) { paintPart(canvas.data.data, canvas.orig, texelsOf(p), c); now.set(p, c); }
      canvas.g.putImageData(canvas.data, 0, 0);
      canvas.tex.needsUpdate = true;
    },
  };
}

/** Texture regions the look re-paints: found by the colour of the texel (thresholds of the TECH-14 probe). */
const DRESS = 1, HAIR = 2;
function region(h: number, s: number, l: number) {
  if (h > 0.17 && h < 0.45 && s > 0.15 && l > 0.3) return DRESS;
  if (l < 0.36 && (h < 0.12 || h > 0.95) && !(l < 0.12 && s < 0.2)) return HAIR;   // hair and brows, not eyes and lashes
  return 0;
}

/**
 * The heroine (TECH-14): one child model with one texture on the 65-bone UAL skeleton of the game, so the clips of
 * hero/anims play on it unchanged except for the pelvis translation, scaled to her shorter legs. The dress and the hair
 * are re-painted in the texture; the hairstyle is the model's own.
 */
export async function buildHero(look: Look): Promise<Rig & {
  setLook(l: Look): void; headBone: THREE.Object3D; shoulder: number;
  /** The shapes on her shoes - the bows, the winged shoes' wings (./hero-feet.ts); ./gear.ts beats the wings. */
  feet: Feet;
  /**
   * The heroine's copies of the clips a world brings in a file of its own (`WORLD_CLIPS`, under their game names), with
   * the pelvis scaled as for the shared clips: the world lends them to her (Actor.lend) and takes them back as it is left.
   */
  worldClips(file: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): Map<string, THREE.AnimationClip>;
  /**
   * The new heroine only (?hero=new): puts on the things of her season wear (./hero-season.ts), none with []. Its model
   * is brought on the first call with things and glued onto her mesh; resolves with whether they are on (false without
   * the model: no network, an old build). Never rejects.
   */
  wearSeason?(things: readonly SeasonThing[]): Promise<boolean>;
  /**
   * The new heroine only: whether her left hand is free (not carrying, swimming or flying: ./player.ts asks each frame).
   * The umbrella of her season wear is held only in a free hand (the lead 2026-12-11).
   */
  handFree?(free: boolean): void;
  /**
   * The new heroine only: the medallion of the Wheel of the Year on her chest (./hero-season.ts amuletParts) - null none,
   * [] its stones dim, else these seasons' stones lit; over a scarf or a coat it hangs in front of them. Brings the wear's
   * model on the first call with a medallion; resolves with whether it is shown. Never rejects.
   */
  wearAmulet?(lit: readonly Season[] | null): Promise<boolean>;
}> {
  const fresh = heroNew();
  const zonesWait = fresh ? Promise.resolve(null) : loadZones(ZONES.size);
  const [src, anims] = await Promise.all([gltf(fresh ? 'hero-new/child' : 'hero/child'), gltf('hero/anims')]);
  const model = cloneSkinned(src.scene);
  const [mesh] = skinned(model);
  if (fresh) showParts(mesh.geometry, OWN_PARTS);
  const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
  mesh.material = mat;
  mat.metalness = 0;
  mesh.castShadow = true; mesh.frustumCulled = false;
  const bones = boneMap(model);

  // anims.glb is shared with the adult characters: the pelvis is scaled on this heroine's own copies of the clips. The ratio comes
  // from the rest poses of the two skeletons, so the clips put her pelvis where her legs reach.
  const restY = (root: THREE.Object3D) => { root.updateMatrixWorld(true); return root.getObjectByName('pelvis')!.getWorldPosition(new THREE.Vector3()).y; };
  const restPelvis = restY(model);
  const scaledPelvis = (by: number) => (clip: THREE.AnimationClip) => {
    for (const t of clip.tracks) if (t.name === 'pelvis.position') t.values = t.values.map((v) => v * by);
  };
  const clips = gameClips(anims.animations, scaledPelvis(restPelvis / restY(anims.scene)));
  groundClips(model, clips, fresh ? GROUNDED_NEW : GROUNDED);
  const carry = clips.get('Carry'), idleClip = clips.get('Idle');
  if (carry && idleClip) clips.set('CarryIdle', carryIdle(idleClip, carry));
  // A world's file of clips has the same UAL skeleton: its pelvis goes through the same scaling, by its own rest pose.
  const worldClips = (file: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }) =>
    gameClips(file.animations, scaledPelvis(restPelvis / restY(file.scene)), WORLD_CLIPS);

  // Height: the crown in the first frame of Idle at HERO_TOP; the wings are hung from the shoulders of that pose.
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(clips.get('Idle')!).play();
  mixer.update(0);
  model.updateMatrixWorld(true);
  mesh.computeBoundingBox();
  if (fresh) shownBox(mesh);   // the box of all her parts would hold the tallest hairdo
  const scale = HERO_TOP / mesh.boundingBox!.max.y;
  const shoulder = bones.upperarm_l.getWorldPosition(new THREE.Vector3()).y * scale;
  mixer.stopAllAction(); mixer.uncacheRoot(model);   // back to the rest pose
  model.scale.setScalar(scale);
  // the shapes on her shoes (./hero-feet.ts): found on the feet of the model in its rest pose, scaled
  model.updateMatrixWorld(true);
  const feet = createFeet(mesh, bones);

  if (fresh) {
    // the new heroine's texture is shown as it is (an atlas of 2048², parts.py): no pass over its texels, only her shoes
    mat.map!.anisotropy = 4;
    const table = JSON.parse(String(mesh.userData.parts ?? '[]')) as PartRow[];
    let shown = OWN_PARTS.join();
    const tint = tintOf(mesh, mat);
    // her season wear (./hero-season.ts): its table once glued, the things on, the shader's uniforms
    let wearTable: WearRow[] = [], things: readonly SeasonThing[] = [], amulet: readonly Season[] | null = null, wearU: WearUniforms | null = null, last = look, free = true;
    const isDress = (p: number) => p === OWN_DRESS || (p >= 10 && p < 30);
    // the height of her ankles in her bind pose: her body (the shoes) below it is not drawn under boots
    const ankle = (() => {
      model.updateMatrixWorld(true);
      const at = (b: THREE.Object3D) => mesh.worldToLocal(b.getWorldPosition(new THREE.Vector3())).y;
      return Math.max(at(bones.foot_l), at(bones.foot_r)) + ANKLE_UP;
    })();
    const setLook = (l: Look) => {
      last = l;
      const held = free ? things : things.filter((t) => t !== 'umbrella');
      const outfit = outfitOf(l), own = partsOf(table, outfit), parts = [...new Set([...wearParts(own, wearTable, held, isDress), ...amuletParts(wearTable, things, amulet)])].sort((a, b) => a - b);
      if (parts.join() !== shown) { showParts(mesh.geometry, parts); shown = parts.join(); }
      if (wearU) wearU.ankle.value = bootsOn(things) ? ankle : NO_CUT;
      // the dress, and the hair with the scalp under a hairdo (it has the texels of her own hair), in their colours
      const dress = own.find(isDress)!;
      const hair = own.find((p) => p === OWN_HAIR || p >= 30);
      tint.set([[dress, outfit.cutColor], ...(hair === undefined || hair === OWN_HAIR ? [[OWN_HAIR, outfit.hairColor]] : [[hair, outfit.hairColor], [OWN_HAIR, outfit.hairColor]]) as [number, string | null][]]);
      feet.set(outfit.shoes, outfit.shoeColor, bootsOn(things));
    };
    setLook(look);
    let glued: Promise<boolean> | null = null;
    const glue = () => (glued ??= (async () => {
      try {
        const src = await gltf('hero-season/season');
        const [wear] = skinned(src.scene);
        const map = (wear.material as THREE.MeshStandardMaterial).map;
        if (!map) return false;
        map.anisotropy = 4;
        mesh.geometry.dispose();   // her buffers go: the glued ones are new
        appendWear(mesh.geometry, boneNames(mesh), wear.geometry, boneNames(wear));
        wearTable = JSON.parse(String(wear.userData.parts ?? '[]')) as WearRow[];
        wearU = wearMaterial(mat, map);
        shown = '';
        return true;
      } catch { glued = null; return false; }
    })());
    const wearSeason = async (next: readonly SeasonThing[]) => {
      if (next.length && !(await glue())) return false;
      things = [...next];
      setLook(last);
      return true;
    };
    const wearAmulet = async (lit: readonly Season[] | null) => {
      if (lit !== null && !(await glue())) return false;
      amulet = lit === null ? null : [...lit];
      setLook(last);
      return lit !== null;
    };
    const handFree = (on: boolean) => {
      if (on === free) return;
      free = on;
      if (things.includes('umbrella')) setLook(last);
    };
    const root = new THREE.Group(); root.add(model);
    return { root, model, clips, setLook, headBone: bones.Head, shoulder, worldClips, feet, wearSeason, handFree, wearAmulet };
  }

  // The look: dress and hair texels are found once in the source texture; a new colour keeps each texel's shading
  // (its lightness against the mean of its region). The wardrobe's zones (shoes, socks, the dress's gutter) come from
  // the map, read while the model loads.
  const source = mat.map!;
  const img = source.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const orig = g.getImageData(0, 0, canvas.width, canvas.height);
  const n = orig.data.length / 4, regions = new Uint8Array(n), light = new Float32Array(n), mean = [0, 0, 0], count = [0, 0, 0];
  const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < n; i++) {
    const p = orig.data;
    col.setRGB(p[4 * i] / 255, p[4 * i + 1] / 255, p[4 * i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    const r = region(hsl.h, hsl.s, hsl.l);
    regions[i] = r; light[i] = hsl.l; mean[r] += hsl.l; count[r]++;
  }
  for (const r of [DRESS, HAIR]) mean[r] /= Math.max(1, count[r]);
  const zones = await zonesWait;
  const zoneMap = zones && img.width === ZONES.size && img.height === ZONES.size ? zones : null;
  // the mean lightness of the shoes, the socks, the sleeves and the arms, for their shading in a new colour
  const zoneMean = new Map<number, number>();
  if (zoneMap) {
    for (const z of [ZONES.zone.shoes, ZONES.zone.socks, ZONES.zone.sleeve, ZONES.zone.arm]) {
      let sum = 0, k = 0;
      for (let i = 0; i < n; i++) if ((zoneMap.zone[i] & 15) === z) { sum += light[i]; k++; }
      zoneMean.set(z, k ? sum / k : 0.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = source.wrapS; tex.wrapT = source.wrapT; tex.anisotropy = 4;
  mat.map = tex;

  const hslOf = new Map<string, { h: number; s: number; l: number }>();
  const target = (hex: string) => {
    let t = hslOf.get(hex);
    if (!t) { t = { h: 0, s: 0, l: 0 }; new THREE.Color(hex).getHSL(t, THREE.SRGBColorSpace); hslOf.set(hex, t); }
    return t;
  };
  const rgb = (t: { h: number; s: number; l: number }, l: number) => {
    col.setHSL(t.h, t.s, Math.min(0.92, Math.max(0.04, l)), THREE.SRGBColorSpace);
    const o = col.getHex(THREE.SRGBColorSpace);
    return [o >> 16, (o >> 8) & 255, o & 255];
  };
  const put = (d: Uint8ClampedArray, i: number, t: { h: number; s: number; l: number }, l: number) => {
    d.set(rgb(t, l), 4 * i);
  };
  const point = { h: 0, round: 0 };
  const Z = ZONES.zone, isDress = (z: number) => z === Z.dress || z >= Z.edge;
  function paint(dress: string, hair: string, outfit: Outfit) {
    const out = g.createImageData(canvas.width, canvas.height), d = out.data;
    d.set(orig.data);
    const pattern = zoneMap && outfit.pattern !== 'plain' ? outfit.pattern : null;
    const cut = pattern ? cutOf(pattern) : {};
    // the zones of the arms the sleeves cover: the model's short sleeves (puffed), down to the wrists (long)
    const sleeves = cut.sleeves === 'long' ? [Z.sleeve, Z.arm] : cut.sleeves ? [Z.sleeve] : [];
    // the hair, and the dress plain or by its pattern (a pattern also takes the dress's gutter in the map: a seam of the
    // texture's layout shows no line of the old colour); the trim over the pattern in the rings of the dress's edge; the
    // sleeves by the pattern at each texel's point of the arm
    const hairT = target(hair), dressT = target(dress);
    for (let i = 0; i < n; i++) {
      const r = regions[i];
      if (r === HAIR) { put(d, i, hairT, hairT.l + (light[i] - mean[HAIR]) * 1.2); continue; }
      const z = zoneMap ? zoneMap.zone[i] & 15 : 0;
      const sleeve = sleeves.includes(z);
      if (r !== DRESS && !(pattern && (isDress(z) || sleeve))) continue;
      let t = dressT, add = 0, m = mean[DRESS];
      if (pattern && (isDress(z) || sleeve)) {
        const pt = zoneMap!.point, P = ZONES.period;
        point.h = (zoneMap!.zone[i] >> 4) * P + ((pt[2 * i] + 0.5) / 256) * P;
        point.round = (pt[2 * i + 1] + 0.5) / 256;
        let at: Paint = sleeve ? sleeveAt(pattern, point, dress) : patternAt(pattern, point, dress);
        const trim = cut.trim && z >= Z.edge ? trimAt(cut.trim, z - Z.edge, point.round) : null;
        if (trim && (trim.cover ?? 1) < 1) {   // a trim's smoothed edge: its colour over the pattern's, by its cover
          const u = target(at.color), v = target(trim.color), k = trim.cover!, s = (light[i] - m) * 1.2;
          const a = rgb(u, u.l + at.light + s), b = rgb(v, v.l + trim.light + s);
          for (let c = 0; c < 3; c++) d[4 * i + c] = Math.round(a[c] + (b[c] - a[c]) * k);
          continue;
        }
        if (trim) at = trim;
        t = target(at.color); add = at.light;
        if (sleeve) m = zoneMean.get(z)!;
      }
      put(d, i, t, t.l + add + (light[i] - m) * 1.2);
    }
    // the shoes in their colour; the boots take the socks too
    if (zoneMap && outfit.shoeColor) {
      const t = target(outfit.shoeColor);
      const zs = outfit.shoes === 'boots' ? [ZONES.zone.shoes, ZONES.zone.socks] : [ZONES.zone.shoes];
      for (let i = 0; i < n; i++) {
        const z = zoneMap.zone[i] & 15;
        if (zs.includes(z)) put(d, i, t, t.l + (light[i] - zoneMean.get(z)!) * 1.2);
      }
    }
    g.putImageData(out, 0, 0);
    tex.needsUpdate = true;
  }
  const puff = zoneMap ? puffOf(mesh, zoneMap, ZONES.size) : null;
  let painted = '';
  function setLook(l: Look) {
    const outfit = outfitOf(l);
    const key = [l.dress, l.hair, outfit.pattern, outfit.shoes, outfit.shoeColor].join('|');
    if (key !== painted) {   // a whole texture pass: only when something changes
      paint(l.dress, l.hair, outfit); painted = key;
      puff?.set(outfit.pattern !== 'plain' && cutOf(outfit.pattern).sleeves === 'puff');
    }
    feet.set(outfit.shoes, outfit.shoeColor);
  }
  setLook(look);

  const root = new THREE.Group(); root.add(model);
  return { root, model, clips, setLook, headBone: bones.Head, shoulder, worldClips, feet };
}
