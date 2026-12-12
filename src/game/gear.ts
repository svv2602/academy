import * as THREE from 'three';
import type { Feet } from './hero-feet';
import { gltf, type Rig } from '../core/assets';
import type { Sparks } from './fx';
import { BUILT, SATCHEL_MESH, satchelGeometry } from './gear-shapes';
import type { CollectKind } from './collections';

/** Where an item is worn on the heroine (PLAY-04, PLAY-05). Each slot holds one item or none. */
export type GearSlot = 'head' | 'wand' | 'wings' | 'trail' | 'side';

/** The items of the first shop and of the looks, and the bone that carries each modelled one (shared ids of the shop, the save and the screen). */
export const GEAR = {
  wand_star: { slot: 'wand', bone: 'hand_r' },
  wand_crystal: { slot: 'wand', bone: 'hand_r' },
  wreath: { slot: 'head', bone: 'Head' },
  crown: { slot: 'head', bone: 'Head' },
  wizard_hat: { slot: 'head', bone: 'Head' },
  earrings_star: { slot: 'head', bone: 'Head' },
  // the gifts of the characters for a trade (PLAY-28): never sold
  feather_crown: { slot: 'head', bone: 'Head' },
  acorn_cap: { slot: 'head', bone: 'Head' },
  mushroom_hat: { slot: 'head', bone: 'Head' },
  shell_tiara: { slot: 'head', bone: 'Head' },
  // the gifts of the residents for a fruit of the garden (part C3 of the cauldron, ./garden.ts)
  fairy_flower_clip: { slot: 'head', bone: 'Head' },
  sugar_wreath: { slot: 'head', bone: 'Head' },
  wand_seaberry: { slot: 'wand', bone: 'hand_r' },
  wand_cloudpeach: { slot: 'wand', bone: 'hand_r' },
  // what lies in the niche by the waterfall of the fairies (PLAY-56, src/worlds/fairy/niche.ts): never sold
  key_clip: { slot: 'head', bone: 'Head' },
  // the gift of the fireflies at the tree of the drawing (PLAY-57, src/worlds/fairy/firefly.ts): never sold
  wand_firefly: { slot: 'wand', bone: 'hand_r' },
  // The things of the four looks (PLAY-06, src/game/looks.ts): simple, free versions, never sold.
  tiara: { slot: 'head', bone: 'Head' },
  wizard_cap: { slot: 'head', bone: 'Head' },
  wand_flower: { slot: 'wand', bone: 'hand_r' },
  wand_moon: { slot: 'wand', bone: 'hand_r' },
  wand_leaf: { slot: 'wand', bone: 'hand_r' },
  wings_butterfly: { slot: 'wings', bone: 'spine_03' },
  // the wings of the worlds 2-5 (src/game/world-wings.ts): a resident gives them for its world's potion and stars, never sold
  wings_leaf: { slot: 'wings', bone: 'spine_03' },
  wings_fin: { slot: 'wings', bone: 'spine_03' },
  wings_caramel: { slot: 'wings', bone: 'spine_03' },
  wings_cloud: { slot: 'wings', bone: 'spine_03' },
  /** The procedural petals the heroine always had (src/worlds/fairy/characters.ts): free, worn by default. */
  wings_petals: { slot: 'wings', bone: null },
  /** Sparkles behind the walking heroine, from the shared burst pool: no model, no draw call of its own. */
  trail_sparkle: { slot: 'trail', bone: null },
  /**
   * The satchel on her side, her favourite find on its flap (PLAY-61, src/game/satchel.ts): given, never sold; on the belt
   * at her waist (./gear-shapes.ts SATCHEL), one mesh, no shadow.
   */
  satchel: { slot: 'side', bone: 'spine_01' },
} as const satisfies Record<string, { slot: GearSlot; bone: string | null }>;

export type GearId = keyof typeof GEAR;
/**
 * The items that have a model: public/models/items/<id>.glb, all loaded with the world (tools/models-used.json), or one
 * built by code (./gear-shapes.ts, the gifts of a trade: no file).
 */
export type ModelId = { [K in GearId]: (typeof GEAR)[K]['bone'] extends string ? K : never }[GearId];
export const MODEL_IDS = (Object.keys(GEAR) as GearId[]).filter((id) => GEAR[id].bone !== null) as ModelId[];

/** What the heroine wears when nothing has been chosen: the petals, nothing else (she looks as she always did). */
export const DEFAULT_GEAR: Readonly<Record<GearSlot, GearId | null>> = { head: null, wand: null, wings: 'wings_petals', trail: null, side: null };

/**
 * The items are modelled on the heroine before 2026-12-12 (hero/child.glb, 1.2 m; tools/items/items.py, ./gear-shapes.ts):
 * the rest places of her bones there, in model space. Hers has the same UAL skeleton with the same rest turns, placed
 * and sized otherwise (1.0 m, a smaller head): an item goes from the old bone to hers and is sized about it by FIT.
 */
export const OLD_REST: Readonly<Record<string, readonly [number, number, number]>> = {
  Head: [0.0052, 0.7413, 0.0108], hand_r: [-0.3443, 0.6414, 0.0129], spine_03: [0.0039, 0.6657, 0.0157], spine_01: [0.003, 0.5672, 0.0219],
};
/** Her size by the old heroine's about each bone: the head by its height over the head bone, the rest by her height. */
export const FIT: Readonly<Record<string, number>> = { Head: 0.71, hand_r: 0.83, spine_03: 0.83, spine_01: 0.83 };
/** An item's own correction after FIT, found by its picture on her: m of her model space (y up, she faces +z), and size. */
export const FIT_ITEM: Readonly<Partial<Record<ModelId, { at?: readonly [number, number, number]; size?: number }>>> = {
  // her ears are nearer her head's middle than the old heroine's under her wide bob: the pair drawn in to them
  earrings_star: { size: 0.68, at: [0, 0.045, 0] },
  // the clips on her hair, not beside it
  fairy_flower_clip: { at: [-0.06, 0, -0.02] }, key_clip: { at: [-0.06, 0, -0.02] },
  // what stands on her head, down onto her hair (her crown of hair is lower round its middle than the old bob's); the
  // rings round it narrower (her head is narrower than the old bob)
  crown: { at: [0, -0.02, -0.01] }, wizard_hat: { at: [0, -0.06, 0] }, wizard_cap: { at: [0, -0.05, 0] },
  acorn_cap: { at: [0, -0.02, 0] }, mushroom_hat: { at: [0, -0.02, 0] },
  wreath: { size: 0.9 }, sugar_wreath: { size: 0.9 }, feather_crown: { size: 0.9 }, shell_tiara: { size: 0.9 }, tiara: { size: 0.9 },
  // the satchel out of her wide skirt, at her waist
  satchel: { at: [0.05, 0.03, -0.03] },
};
/**
 * The things on her head that stand on top of it - hats, crowns, wreaths: kept upright as her root stands, not leant
 * with her head (the idle leans her some 25°: a crown fixed to the bone sat over her eyes - ./regalia.ts). Each stands on
 * its point on her head (the middle of its base) that follows the bone. What is on the sides of her head - the ears, the
 * clips, the earrings - turns with it.
 */
export const UPRIGHT: ReadonlySet<ModelId> = new Set<ModelId>(['wreath', 'crown', 'wizard_hat', 'feather_crown', 'acorn_cap', 'mushroom_hat', 'shell_tiara', 'sugar_wreath', 'tiara', 'wizard_cap']);

/**
 * The way a wand points from her hand, in her model's axes (y up, she faces +z, her right is -x): up, some 25° forward
 * and 20° out from her side (the lead 2026-12-12: her arms hang behind her wide skirt in the idle, a wand along
 * her hand stuck out of the skirt sideways; held so its top is at her shoulder or higher, beside her). The grip
 * follows her hand; the wand keeps this way as her root stands.
 */
export const WAND_AIM: readonly [number, number, number] = [-0.35, 0.85, 0.42];

/** A modelled item hung under its bone (hidden until worn), and that bone. */
export interface GearPart { readonly object: THREE.Object3D; readonly bone: THREE.Bone }
export type GearModels = Readonly<Record<ModelId, GearPart>>;

/**
 * Loads every modelled item and hangs it, hidden, under its bone of the heroine's model. tools/items/items.py models an
 * item in the rest-pose space of the unscaled model, so it goes under the bone with the inverse of the bone's rest
 * matrix taken in model space (not world space: the model is scaled to the heroine's height, src/game/hero.ts), and
 * then grows with the model. Call it while the model is in its rest pose: right after buildHero, before any clip plays.
 */
export async function loadGear(rig: Rig): Promise<GearModels> {
  const { model } = rig;
  const bones: Record<string, THREE.Bone> = {};
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone; });
  // a thing built by code (./gear-shapes.ts) has no file: built in the same space as a loaded one
  const loaded = await Promise.all(MODEL_IDS.map((id) => (BUILT[id] ? null : gltf(`items/${id}`))));
  model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert();
  const parts = {} as Record<ModelId, GearPart>;
  MODEL_IDS.forEach((id, i) => {
    const bone = bones[GEAR[id].bone];
    const object = BUILT[id]?.() ?? loaded[i]!.scene.clone();
    object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.transparent) { mat.depthWrite = false; mat.side = THREE.DoubleSide; }
    });
    // from the old heroine's bone to hers, sized about it (OLD_REST, FIT, FIT_ITEM): in her model space
    const rest = toModel.clone().multiply(bone.matrixWorld), at = new THREE.Vector3().setFromMatrixPosition(rest);
    const own = FIT_ITEM[id], k = (FIT[GEAR[id].bone] ?? 1) * (own?.size ?? 1), old = OLD_REST[GEAR[id].bone];
    const fit = new THREE.Matrix4().makeTranslation(at.x + (own?.at?.[0] ?? 0), at.y + (own?.at?.[1] ?? 0), at.z + (own?.at?.[2] ?? 0))
      .multiply(new THREE.Matrix4().makeScale(k, k, k))
      .multiply(old ? new THREE.Matrix4().makeTranslation(-old[0], -old[1], -old[2]) : new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    object.applyMatrix4(fit);
    object.name = id;
    const wand = GEAR[id].slot === 'wand';
    if (UPRIGHT.has(id) || wand) {
      // the point that follows the bone, in her model space - a hat's base's middle, a wand's grip (its lowest end) -;
      // the item hangs from it in her model's axes; a wand turned about its grip to WAND_AIM
      object.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(object);
      let base = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
      if (wand) {
        const pts: THREE.Vector3[] = [];
        object.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.getAttribute('position'); for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)); });
        const grip = pts.reduce((a, b) => (b.y < a.y ? b : a));
        const tip = pts.reduce((a, b) => (b.distanceTo(grip) > a.distanceTo(grip) ? b : a));
        const turn = new THREE.Quaternion().setFromUnitVectors(tip.clone().sub(grip).normalize(), new THREE.Vector3(...WAND_AIM).normalize());
        object.applyMatrix4(new THREE.Matrix4().makeTranslation(-grip.x, -grip.y, -grip.z));
        object.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn));
        object.applyMatrix4(new THREE.Matrix4().makeTranslation(grip.x, grip.y, grip.z));
        base = grip;
      }
      object.position.sub(base);
      const holder = new THREE.Group();
      holder.name = `${id}-upright`;
      holder.position.copy(base).applyMatrix4(rest.clone().invert());
      holder.add(object);
      object.visible = false;   // (the holder stays shown: the item's own visibility is the worn flag)
      bone.add(holder);
      holdUpright(holder, bone, model, object);
    } else {
      object.applyMatrix4(rest.clone().invert());   // inverse rest matrix of the bone in model space
      object.visible = false;
      bone.add(object);
    }
    parts[id] = { object, bone };
  });
  return parts;
}

/**
 * Turns `holder` (under `bone`) every frame before its item is drawn so that the item stands in `model`'s axes: the
 * bone's turn taken off, her root's kept; its scale the model's, not the bone's.
 */
function holdUpright(holder: THREE.Object3D, bone: THREE.Object3D, model: THREE.Object3D, item: THREE.Object3D): void {
  const qBone = new THREE.Quaternion(), qModel = new THREE.Quaternion(), sBone = new THREE.Vector3(), sModel = new THREE.Vector3();
  const hold = () => {
    bone.getWorldQuaternion(qBone).invert(); model.getWorldQuaternion(qModel);
    bone.getWorldScale(sBone); model.getWorldScale(sModel);
    holder.quaternion.copy(qBone.multiply(qModel));
    holder.scale.copy(sModel).divide(sBone);
    holder.updateMatrixWorld(true);
  };
  item.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.onBeforeRender = hold; });
}

export interface Gear {
  /** Wears `id` in `slot` (null takes the slot's item off). An id of another slot throws. */
  set(slot: GearSlot, id: GearId | null): void;
  get(slot: GearSlot): GearId | null;
  /** The colour of her wings (PLAY-05): the petals take it as it is, the butterfly keeps its pattern under a tint of it. */
  tint(color: string): void;
  /** The colour last given to tint (the walkthrough reads it). */
  readonly color: string;
  /** The modelled items as they hang on the heroine (window.__game reads them in the walkthrough). */
  readonly parts: GearModels;
  /** After the heroine has moved: the wings beat (the butterfly's, the worlds'; fast in the air), the trail sparkles while she walks. */
  update(time: number, grounded: boolean): void;
  /** The find on the satchel's flap (PLAY-61): a kind of find, or null - an empty flap. */
  setFind(kind: CollectKind | null): void;
  /** The find on the satchel's flap now. */
  readonly find: CollectKind | null;
}

/**
 * What the water hides while she swims (R86): the wand would go into her face, the petals stand across her body; the
 * satchel would stand out of her swimming pose (PLAY-61, the lead's «в воде прятать — да» of 2026-12-04).
 */
const wetHidden = (id: GearId | null) => id === 'wings_petals' || (id !== null && (GEAR[id].slot === 'wand' || GEAR[id].slot === 'side'));

/**
 * The heroine's items (PLAY-04, PLAY-05): `petals` are her procedural wings, shown while `wings_petals` is worn;
 * the trail bursts a few sparkles at her feet into the shared pool `sparks`. `water` - she swims now (a world that
 * declares it, src/game/player.ts `swimming`): the wand and the petals stay worn but hidden, and show again as she
 * leaves the water. It is read as the gear is made and after every move (`update`).
 */
export function createGear(rig: Rig & { feet?: Pick<Feet, 'update'> }, parts: GearModels, petals: readonly THREE.Object3D[], sparks: Sparks, water: () => boolean = () => false): Gear {
  const worn: Record<GearSlot, GearId | null> = { ...DEFAULT_GEAR };
  let wet = water();
  const show = (id: GearId | null, on: boolean) => {
    const visible = on && !(wet && wetHidden(id));
    if (id === 'wings_petals') for (const p of petals) p.visible = visible;
    else if (id && id in parts) parts[id as ModelId].object.visible = visible;
  };
  for (const id of MODEL_IDS) parts[id].object.visible = false;
  show('wings_petals', true);
  // the satchel: one mesh with no shadow of its own (+1 draw, not 2), its find changed on it
  const satchel = parts.satchel.object.getObjectByName(SATCHEL_MESH) as THREE.Mesh;
  satchel.castShadow = false;
  let find: CollectKind | null = null;

  // the wings that beat: every pair whose halves are `wing_l` and `wing_r` (the butterfly's model, the worlds' built ones)
  const beating = new Map<GearId, { node: THREE.Object3D; side: number }[]>();
  for (const id of MODEL_IDS) {
    if (GEAR[id].slot !== 'wings') continue;
    const halves = ['wing_l', 'wing_r'].map((n, i) => ({ node: parts[id].object.getObjectByName(n), side: i ? -1 : 1 }));
    if (halves.every((h) => h.node)) beating.set(id, halves as { node: THREE.Object3D; side: number }[]);
  }
  const last = new THREE.Vector3().copy(rig.root.position), at = new THREE.Vector3();
  let lastTime = -1, sinceSpark = 0, sparkN = 0;
  // The butterfly's own materials, each with its colour as modelled: a tint mixes the chosen colour into that one.
  const own: { mat: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  parts.wings_butterfly.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    m.material = mat;
    own.push({ mat, base: mat.color.clone() });
  });
  let color = '';

  return {
    parts,
    get find() { return find; },
    setFind(kind) {
      if (kind === find) return;
      const old = satchel.geometry;
      satchel.geometry = satchelGeometry(kind);
      old.dispose();
      find = kind;
    },
    get: (slot) => worn[slot],
    get color() { return color; },
    tint(c) {
      color = c;
      const to = new THREE.Color(c);
      for (const p of petals) ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(to);
      for (const o of own) o.mat.color.copy(o.base).lerp(to, 0.5);
    },
    set(slot, id) {
      if (id !== null && GEAR[id]?.slot !== slot) throw new Error(`gear: ${id} is not worn in the slot "${slot}"`);
      show(worn[slot], false);
      worn[slot] = id;
      show(id, true);
    },
    update(time, grounded) {
      rig.feet?.update(time, grounded);    // the winged shoes' wings beat (./hero-feet.ts)
      if (water() !== wet) { wet = !wet; for (const slot of ['wand', 'wings', 'side'] as const) show(worn[slot], true); }
      const dt = lastTime < 0 ? 0 : Math.min(0.1, time - lastTime);
      lastTime = time;
      const pair = worn.wings ? beating.get(worn.wings) : undefined;
      if (pair) for (const w of pair) w.node.rotation.y = w.side * (0.15 + Math.sin(time * (grounded ? 4 : 18)) * 0.3);
      const pos = rig.root.position, moved = Math.hypot(pos.x - last.x, pos.z - last.z);
      last.copy(pos);
      if (worn.trail !== 'trail_sparkle' || moved < 0.002) return;
      // A couple of sparkles every few hundredths of a second, just behind the feet: the trail lives in the shared pool.
      if ((sinceSpark += dt) < 0.06) return;
      sinceSpark = 0;
      at.set(pos.x + (Math.random() - 0.5) * 0.3, pos.y + 0.15, pos.z + (Math.random() - 0.5) * 0.3);
      sparks.burst(at, sparkN++ % 2 ? '#ffe066' : '#ff9ed2', 2, 0.7);
    },
  };
}
