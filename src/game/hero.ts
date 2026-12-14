import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { gltf, type Rig } from '../core/assets';
import type { WardrobeSave } from '../core/save';
import { createFeet, type Feet } from './hero-feet';
import { hairBothSides, hatClip, mainHue, paintPart, partCover, type PartTexels } from './hero-tint';
import { facePainted, faceTexels, paintFace, type FaceTexels } from './hero-face';
import { amuletParts, appendWear, boneNames, bootsOn, CUT_FROM, NO_CUT, shownThings, WEAR_FROM, wearMaterial, wearParts, type SeasonThing, type WearRow, type WearUniforms } from './hero-season';
import type { Season } from './season';
import { faceOf, outfitOf, type Face, type FaceSlot, type Outfit } from './wardrobe';

/**
 * The look the start screen picks, and the wardrobe (./wardrobe.ts): her dress and hairdo, their colours, the shoes.
 */
export interface Look { dress: string; hair: string; wardrobe?: WardrobeSave }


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
  // flying in her wings (src/game/player.ts): up and hovering, then the glide once the button is let go (the customer's
  // choice of 2026-12-14: «Swim_Idle + Swim_Fwd»); named apart from the sea's Float and Swim (WORLD_CLIPS), which that
  // world lends from its own file
  Hover: 'Swim_Idle_Loop', Glide: 'Swim_Fwd_Loop',
};
/**
 * Game names -> clips of the same library that a world may bring for the heroine in a file of its own (her "world
 * clips", `worldClips` below): the swimming of a water world (WorldDef.move). The shared hero/anims.glb holds the same two
 * clips under the names of flight (Hover, Glide), not these.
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
 * child's legs are not the library's in proportion (big shoes, a high ankle), so every clip that bends the knees deep put
 * her feet up to 4.7 cm into the ground (the block heroine, 2026-12-11). `groundClips` puts each down by its lowest foot
 * against Idle's.
 */
// (the flight's too: she lands from them - a foot of the treading or of the swimming forward under her standing feet would
// go into the ground in the fade to Idle)
const GROUNDED = ['Crouch', 'Jump', 'Land', 'Plant', 'Kneel', 'Hover', 'Glide'];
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
 * The parts of the new heroine's one mesh (tools/hero/parts.py: the vertex attribute _PART, its table in the mesh's
 * extras): 0 the body, 1 her own hair, 2 her own dress, 3 the scalp under another hairdo, 10+ the dresses, 30+ the
 * hairdos. Until the wardrobe swaps them (step D) she wears her own: the index keeps the triangles of OWN_PARTS only.
 * The whole index stays in userData.allIndex for the swap.
 */
export const OWN_PARTS = [0, 1, 2];
/** Above her ankle bones in her bind pose, metres: the top of her shoes, hidden under boots (./hero-season.ts). */
export const ANKLE_UP = 0.02;
const BODY = 0, OWN_HAIR = 1, OWN_DRESS = 2, SCALP = 3;
/** A part's colour in her re-paint: `#rrggbb`, null - its own, `{ like }` - the own colour of the part `like`. */
export type TintColor = string | null | { like: number };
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
/**
 * The colours of the parts she wears (`own`, from partsOf): the dress, and the hair with the scalp under a hairdo (it
 * has the texels of her own hair). Under a hairdo in its own colour the scalp takes that colour: her own chestnut showed
 * at the brow and behind the ear under a fair hairdo (the customer 2026-12-14: «под новой прической видна старая»).
 */
export function tintsOf(own: readonly number[], outfit: Pick<Outfit, 'cutColor' | 'hairColor'>, isDress: (p: number) => boolean): [number, TintColor][] {
  const dress = own.find(isDress)!;
  const hair = own.find((p) => p === OWN_HAIR || p >= 30);
  return [[dress, outfit.cutColor], ...(hair === undefined || hair === OWN_HAIR
    ? [[OWN_HAIR, outfit.hairColor]] : [[hair, outfit.hairColor], [OWN_HAIR, outfit.hairColor ?? { like: hair }]]) as [number, TintColor][]];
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
function tintOf(mesh: THREE.SkinnedMesh, mat: THREE.MeshStandardMaterial, rest: () => Float32Array) {
  let canvas: { g: CanvasRenderingContext2D; data: ImageData; orig: Uint8ClampedArray; tex: THREE.CanvasTexture } | null = null;
  const found = new Map<number, PartTexels>(), now = new Map<number, string | null>(), places = new Map<FaceSlot, FaceTexels>();
  let faceNow = '';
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
      const cover = partCover(uv, of, index, [part], w, h);
      // the cap under the helmet was cut from her hair with its brows: their texels are her face's now (parts.py), not painted
      if (part === CUT_FROM) { const face = partCover(uv, of, index, [BODY], w, h); for (let i = 0; i < cover.length; i++) if (face[i]) cover[i] = 0; }
      t = mainHue(canvas!.orig, cover, part === OWN_HAIR || part === SCALP || (part >= 30 && part < WEAR_FROM) || part === CUT_FROM);
      if (t.texels.length) found.set(part, t);   // a part glued on later (the season wear) is not cached as empty
    }
    return t;
  };
  const placeOf = (slot: FaceSlot) => {
    let t = places.get(slot);
    if (!t) {
      const geo = mesh.geometry, { width: w, height: h } = canvas!.data;
      const uvA = geo.getAttribute('uv'), partA = geo.getAttribute('_part'), n = uvA.count;
      const uv = new Float32Array(2 * n), of = new Float32Array(n);
      for (let i = 0; i < n; i++) { uv[2 * i] = uvA.getX(i); uv[2 * i + 1] = uvA.getY(i); of[i] = partA.getX(i); }
      t = faceTexels(uv, rest(), of, (geo.userData.allIndex ?? geo.index!.array) as ArrayLike<number>, slot, w, h);
      places.set(slot, t);
    }
    return t;
  };
  return {
    /** Her make-up (./hero-face.ts): the places of the face as `on` says, the others bare. */
    face(on: Face) {
      const painted = facePainted(on), key = painted.join();
      if (key === faceNow) return;
      faceNow = key;
      canvas ??= open();
      for (const place of places.values()) for (const i of place.texels) for (let c = 0; c < 3; c++) canvas.data.data[4 * i + c] = canvas.orig[4 * i + c];
      for (const [slot, hex] of painted) paintFace(canvas.data.data, canvas.orig, placeOf(slot), slot, hex);
      canvas.g.putImageData(canvas.data, 0, 0);
      canvas.tex.needsUpdate = true;
    },
    /** The colour of each part named (null - its own, `{ like }` - the own colour of that part); the others as they are. */
    set(colors: readonly [number, TintColor][]) {
      const key = (c: TintColor) => (c !== null && typeof c === 'object' ? `like:${c.like}` : c);
      const change = colors.filter(([p, c]) => (now.get(p) ?? null) !== key(c));
      if (!change.length || (!canvas && change.every(([, c]) => c === null))) return;
      canvas ??= open();
      for (const [p, c] of change) { paintPart(canvas.data.data, canvas.orig, texelsOf(p), c !== null && typeof c === 'object' ? texelsOf(c.like).hex : c); now.set(p, key(c)); }
      canvas.g.putImageData(canvas.data, 0, 0);
      canvas.tex.needsUpdate = true;
    },
    /** The colour a part shows now: the mean of its main-hue texels as painted (the walkthrough's check, ?debug). */
    shown(part: number): string {
      canvas ??= open();
      const { texels } = texelsOf(part), d = canvas.data.data, sum = [0, 0, 0];
      for (const i of texels) for (let c = 0; c < 3; c++) sum[c] += d[4 * i + c];
      const n = Math.max(1, texels.length);
      return `#${sum.map((x) => Math.round(x / n).toString(16).padStart(2, '0')).join('')}`;
    },
  };
}

/**
 * How far each coat of the season wear (./hero-season.ts COATS) stands out of her back where the wings hang (spine_03 in
 * her bind pose): her backmost own dress or body there less the coat's backmost, in the mesh's space (she faces +z). The
 * wings on the coat sank their roots in it (the customer 2026-12-14: «куртку на крыльях ... делаем»).
 */
export function coatsOut(mesh: THREE.SkinnedMesh, table: readonly WearRow[]): Map<SeasonThing, number> {
  const out = new Map<SeasonThing, number>();
  const i = mesh.skeleton.bones.findIndex((b) => b.name === 'spine_03');
  if (i < 0) return out;
  const at = new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());
  const pos = mesh.geometry.getAttribute('position'), part = mesh.geometry.getAttribute('_part');
  const back = new Map<number, number>();
  for (let v = 0; v < pos.count; v++) {
    if (Math.abs(pos.getY(v) - at.y) > 0.04 || Math.abs(pos.getX(v) - at.x) > 0.08) continue;
    const p = Math.round(part.getX(v)), z = pos.getZ(v);
    if (z < (back.get(p) ?? Infinity)) back.set(p, z);
  }
  // her back as the wings were fitted on it (./gear.ts FIT): her body and her own dress
  const under = Math.min(...[...back].filter(([p]) => p === 0 || p === 2).map(([, z]) => z));
  for (const t of ['jacket', 'raincoat'] as const) {
    const p = table.find((r) => r.id === t && r.part >= WEAR_FROM && r.part < CUT_FROM)?.part;
    const z = p === undefined ? undefined : back.get(p);
    if (z !== undefined && Number.isFinite(under)) out.set(t, Math.max(0, under - z));
  }
  return out;
}

/**
 * The heroine (hero-new/child; the only one since 2026-12-12, the customer: the game begins anew with her): one mesh with
 * one atlas on the 65-bone UAL skeleton of the game, so the clips of hero/anims play on it unchanged except for the
 * pelvis translation, scaled to her shorter legs. Her dresses and hairdos are parts of the mesh (`partsOf`), their
 * colours painted in their own parts of the atlas (./hero-tint.ts).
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
   * Puts on the things of her season wear (./hero-season.ts), none with []. Its model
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
   * The new heroine only (the walkthrough's check, ?debug): the colours her hairdo and the scalp under it show now (the
   * mean of their texels as painted); null with her own hair.
   */
  hairShades?(): { hair: string; scalp: string; cap: string } | null;
  /** The new heroine only: the part of the hair she wears now - 1 her own, 30+ a hairdo (./gear.ts sits her hats on it). */
  hairOn?(): number;
  /** The new heroine only: the closed hat on her head (its base's space), the radius her hair is cut in under it, the
   * height over its base the cut begins within `inner` of its middle (lower outside); null none. */
  hatOn?(node: THREE.Object3D | null, r: number, floor: number, inner: number): void;
  /** The new heroine only: how far (m of her model) the coat she wears stands out of her back at her wings; 0 without one. */
  backOut?(): number;
  /**
   * The new heroine only: the medallion of the Wheel of the Year on her chest (./hero-season.ts amuletParts) - null none,
   * [] its stones dim, else these seasons' stones lit; over a scarf or a coat it hangs in front of them. Brings the wear's
   * model on the first call with a medallion; resolves with whether it is shown. Never rejects.
   */
  wearAmulet?(lit: readonly Season[] | null): Promise<boolean>;
}> {
  const [src, anims] = await Promise.all([gltf('hero-new/child'), gltf('hero/anims')]);
  const model = cloneSkinned(src.scene);
  const [mesh] = skinned(model);
  showParts(mesh.geometry, OWN_PARTS);
  const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
  mesh.material = mat;
  mat.metalness = 0;
  // her hair is cut under a closed hat (./gear.ts): the hat's space taken each time she is drawn
  const hatU = hatClip();
  let hatNode: THREE.Object3D | null = null;
  hairBothSides(mat, hatU);
  mesh.onBeforeRender = () => { if (hatNode) hatU.inv.value.copy(hatNode.matrixWorld).invert(); };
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
  groundClips(model, clips, GROUNDED);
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
  shownBox(mesh);   // the box of all her parts would hold the tallest hairdo
  const scale = HERO_TOP / mesh.boundingBox!.max.y;
  const shoulder = bones.upperarm_l.getWorldPosition(new THREE.Vector3()).y * scale;
  mixer.stopAllAction(); mixer.uncacheRoot(model);   // back to the rest pose
  model.scale.setScalar(scale);
  // the shapes on her shoes (./hero-feet.ts): found on the feet of the model in its rest pose, scaled
  model.updateMatrixWorld(true);
  const feet = createFeet(mesh, bones);

  // the new heroine's texture is shown as it is (an atlas of 2048², parts.py): no pass over its texels, only her shoes
  mat.map!.anisotropy = 4;
  const table = JSON.parse(String(mesh.userData.parts ?? '[]')) as PartRow[];
  let shown = OWN_PARTS.join();
  // how far each coat stands out of her back where the wings are (./gear.ts moves them back by it)
  let coatBack = new Map<SeasonThing, number>();
  let hair = OWN_HAIR;
  // where each vertex of her body stands in the rest pose, in the model's metres: the make-up's places (./hero-face.ts)
  // are measured there; read now, while she is in that pose
  const restAt = (() => {
    const partA = mesh.geometry.getAttribute('_part'), n = mesh.geometry.getAttribute('position').count;
    const out = new Float32Array(3 * n), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) if (partA && Math.round(partA.getX(i)) === 0) model.worldToLocal(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)).toArray(out, 3 * i);
    return out;
  })();
  const tint = tintOf(mesh, mat, () => restAt);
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
    hair = own.find((p) => p === OWN_HAIR || (p >= 30 && p < 50)) ?? OWN_HAIR;
    if (parts.join() !== shown) { showParts(mesh.geometry, parts); shown = parts.join(); }
    if (wearU) wearU.ankle.value = bootsOn(things) ? ankle : NO_CUT;
    tint.set(tintsOf(own, outfit, isDress));
    tint.face(faceOf(l));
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
      coatBack = coatsOut(mesh, wearTable);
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
  const hairShades = () => {
    const hair = partsOf(table, outfitOf(last)).find((p) => p >= 30);
    return hair === undefined ? null : { hair: tint.shown(hair), scalp: tint.shown(OWN_HAIR), cap: tint.shown(CUT_FROM) };
  };
  return { root, model, clips, setLook, headBone: bones.Head, shoulder, worldClips, feet, wearSeason, handFree, wearAmulet, hairShades, hairOn: () => hair,
    hatOn: (node, r, floor, inner) => { hatNode = node; hatU.r.value = node ? r : 0; hatU.floor.value = floor; hatU.inner.value = inner; },
    backOut: () => Math.max(0, ...shownThings(things).map((t) => coatBack.get(t) ?? 0)) };
}
