import * as THREE from 'three';
import type { Feet } from './hero-feet';
import { gltf, type Rig } from '../core/assets';
import type { Sparks } from './fx';
import { BUILT } from './gear-shapes';
import { HAT_FLOOR } from './hero-tint';

/** Where an item is worn on the heroine (PLAY-04, PLAY-05). Each slot holds one item or none. */
export type GearSlot = 'head' | 'wand' | 'wings' | 'trail';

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
} as const satisfies Record<string, { slot: GearSlot; bone: string | null }>;

export type GearId = keyof typeof GEAR;
/**
 * The items that have a model: public/models/items/<id>.glb, all loaded with the world (tools/models-used.json), or one
 * built by code (./gear-shapes.ts, the gifts of a trade: no file).
 */
export type ModelId = { [K in GearId]: (typeof GEAR)[K]['bone'] extends string ? K : never }[GearId];
export const MODEL_IDS = (Object.keys(GEAR) as GearId[]).filter((id) => GEAR[id].bone !== null) as ModelId[];

/** What the heroine wears when nothing has been chosen: the petals, nothing else (she looks as she always did). */
export const DEFAULT_GEAR: Readonly<Record<GearSlot, GearId | null>> = { head: null, wand: null, wings: 'wings_petals', trail: null };

/**
 * The items are modelled on the heroine before 2026-12-12 (hero/child.glb, 1.2 m; tools/items/items.py, ./gear-shapes.ts):
 * the rest places of her bones there, in model space. Hers has the same UAL skeleton with the same rest turns, placed
 * and sized otherwise (1.0 m, a smaller head): an item goes from the old bone to hers and is sized about it by FIT.
 */
export const OLD_REST: Readonly<Record<string, readonly [number, number, number]>> = {
  Head: [0.0052, 0.7413, 0.0108], hand_r: [-0.3443, 0.6414, 0.0129], spine_03: [0.0039, 0.6657, 0.0157],
};
/** Her size by the old heroine's about each bone: the head by its height over the head bone, the rest by her height. */
export const FIT: Readonly<Record<string, number>> = { Head: 0.71, hand_r: 0.83, spine_03: 0.83 };
/** An item's own correction after FIT, found by its picture on her: m of her model space (y up, she faces +z), and size. */
export const FIT_ITEM: Readonly<Partial<Record<ModelId, { at?: readonly [number, number, number]; size?: number; shown?: number }>>> = {
  // her ears are nearer her head's middle than the old heroine's under her wide bob: the pair drawn in to them
  earrings_star: { size: 0.68, at: [0, 0.045, 0] },
  // the clips on her hair, not beside it
  fairy_flower_clip: { at: [-0.06, 0, -0.02] }, key_clip: { at: [-0.06, 0, -0.02] },
  // what stands on her head, down onto her hair (her crown of hair is lower round its middle than the old bob's); the
  // rings round it narrower (her head is narrower than the old bob)
  // the crowns stand on her crown of hair, their bands low in it: more of them shown on a hairdo than HAIR_SHOWN
  crown: { at: [0, -0.02, -0.01], shown: 0.9 }, wizard_hat: { at: [0, -0.06, 0] }, wizard_cap: { at: [0, -0.05, 0] },
  acorn_cap: { at: [0, -0.02, 0] }, mushroom_hat: { at: [0, -0.02, 0] },
  wreath: { size: 0.9 }, sugar_wreath: { size: 0.9 }, feather_crown: { size: 0.9, shown: 0.9 }, shell_tiara: { size: 0.9 }, tiara: { size: 0.9 },
  // the wings on her back, not a hand's breadth behind it (the fitting room 2026-12-15: seen from the side they did not touch it)
  wings_butterfly: { at: [0, 0, 0.05] }, wings_leaf: { at: [0, 0, 0.04] }, wings_fin: { at: [0, 0, 0.04] }, wings_caramel: { at: [0, 0, 0.04] }, wings_cloud: { at: [0, 0, 0.04] },
};
/**
 * The things on her head that stand on top of it - hats, crowns, wreaths: kept upright as her root stands, not leant
 * with her head (the idle leans her some 25°: a crown fixed to the bone sat over her eyes - ./regalia.ts). Each stands on
 * its point on her head (the middle of its base) that follows the bone. What is on the sides of her head - the ears, the
 * clips, the earrings - turns with it.
 */
/**
 * The closed hats: her hair is not drawn in an upright cylinder over the hat's lowest point as wide as the hat
 * (./hero-tint.ts hairBothSides) - locks of the bob and the curls came through the wizard hat's cone and brim, the buns
 * through its side and through the acorn's and the mushroom's top, the curls out of the cap's rim behind (the lead
 * 2026-12-14). Not the open ones (crowns, tiaras, wreaths): her hair shows inside them.
 */
/** The petal wings' opacity over a coat, a share of their own (the customer 2026-12-14: «крылья прозрачнее над курткой»). */
export const PETALS_OVER_COAT = 0.55;
/** The share of a coat's thickness the wings are moved back by: its back is quilted, and measured at its thickest the wings stood off it (2026-12-15). */
export const COAT_SHARE = 0.6;
export const HAT_CLIP: ReadonlySet<ModelId> = new Set<ModelId>(['wizard_hat', 'wizard_cap', 'acorn_cap', 'mushroom_hat']);
/** The low closed hats, their hair cut from LOW_CUT of their height up (the others from their rim, HAT_FLOOR). */
export const LOW_HATS: ReadonlySet<ModelId> = new Set<ModelId>(['acorn_cap', 'mushroom_hat']);
export const LOW_CUT = 0.45;
/** ... and a little wider than the cap: the buns' sides stood out of its rim over it. */
export const LOW_WIDE = 1.3;
/** ... lower outside this share of their radius (./hero-tint.ts RIM_SHARE): a bun stood out of the cap's bulging side. */
export const LOW_IN = 0.7;
export const UPRIGHT: ReadonlySet<ModelId> = new Set<ModelId>(['wreath', 'crown', 'wizard_hat', 'feather_crown', 'acorn_cap', 'mushroom_hat', 'shell_tiara', 'sugar_wreath', 'tiara', 'wizard_cap']);

/**
 * The way a wand points from her hand, in her model's axes (y up, she faces +z, her right is -x): up, some 25° forward
 * and 20° out from her side (the lead 2026-12-12: her arms hang behind her wide skirt in the idle, a wand along
 * her hand stuck out of the skirt sideways; held so its top is at her shoulder or higher, beside her). The grip
 * follows her hand; the wand keeps this way as her root stands.
 */
export const WAND_AIM: readonly [number, number, number] = [-0.35, 0.85, 0.42];

/** A modelled item hung under its bone (hidden until worn), and that bone; an item on top of her head also its fit to each hairdo, wings their way back out of a coat. */
export interface GearPart { readonly object: THREE.Object3D; readonly bone: THREE.Bone; readonly onHair?: { node: THREE.Object3D; by: ReadonlyMap<number, HairFit> }; readonly clip?: { node: THREE.Object3D; r: number; floor: number; inner: number };
  /** Wings: their place on her back, and a metre back of her model in the bone's space (moved out of a coat by it). */
  readonly onCoat?: { at: THREE.Vector3; back: THREE.Vector3 } }

/** The clips on her hair: they go with the head, and stand on the hair of each hairdo (clipFits). */
export const CLIPS: ReadonlySet<string> = new Set(['fairy_flower_clip', 'key_clip']);
/** The least and most a clip is moved out of (m) or into the hair from where it is fitted on her own hair. */
const CLIP_OUT = { min: -0.012, max: 0.06 }, CLIP_ARC = 0.45, CLIP_H = 0.035;
/**
 * Where a clip stands on each hair part: the hair there reaches out (from the head's middle, over the turn of the clip +-CLIP_ARC
 * rad and its height +-CLIP_H) farther or less than her own - the clip is moved that much along its way out, so it sits ON the hair
 * and not in it (the fitting room 2026-12-15: «заколки тонут в волосах»). `hair` in the head's own frame, `head` its middle, `at` the clip's.
 */
export function clipFits(hair: ArrayLike<number>, part: ArrayLike<number>, head: THREE.Vector3, at: THREE.Vector3): Map<number, HairFit> {
  const turn = Math.atan2(at.z - head.z, at.x - head.x), reach = new Map<number, number>();
  for (let i = 0; i < part.length; i++) {
    const p = Math.round(part[i]);
    if (!isHairPart(p)) continue;
    const x = hair[i * 3] - head.x, y = hair[i * 3 + 1], z = hair[i * 3 + 2] - head.z;
    if (Math.abs(y - at.y) > CLIP_H) continue;
    let d = Math.atan2(z, x) - turn; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > CLIP_ARC) continue;
    reach.set(p, Math.max(reach.get(p) ?? 0, Math.hypot(x, z)));
  }
  const own = reach.get(OWN_HAIR_PART) ?? 0, out = new Map<number, HairFit>();
  for (const [p, r] of reach) {
    const o = p === OWN_HAIR_PART ? 0 : Math.min(CLIP_OUT.max, Math.max(CLIP_OUT.min, r - own));
    out.set(p, { dy: 0, s: 1, dx: Math.cos(turn) * o, dz: Math.sin(turn) * o });
  }
  return out;
}

/** How an item on her head sits on a hairdo: lifted by `dy` (m of her model space) and grown by `s` about its base. */
export interface HairFit { dy: number; s: number; /** A ring is tilted by these (rad, about x and z) to lie as the hair does. */ rx?: number; rz?: number; /** A clip stands out of the hair by this much more (dx, dz: its bone's own axes). */ dx?: number; dz?: number; /** A ring is grown sideways and front to back by its own: the hair is oval. */ sx?: number; sz?: number }
/** Her own hair's part (tools/hero/parts.py): the items are fitted on it (FIT_ITEM). */
export const OWN_HAIR_PART = 1;
/** The hair parts: her own and the hairdos. */
export const isHairPart = (p: number) => p === OWN_HAIR_PART || (p >= 30 && p < 50);
/** The most an item is lifted and grown on a hairdo: the buns' tops would throw a wreath off her head. */
export const HAIR_FIT_MAX: HairFit = { dy: 0.08, s: 1.6 };

/**
 * 400 points of an item's surface in her model space (before it is hung: it has no parent) for hairFits, spread by area:
 * by its vertices a crown was its pearls (round, many vertices) and not its band, hidden in a hairdo.
 */
function itemPoints(object: THREE.Object3D): number[] {
  object.updateMatrixWorld(true);
  const tris: number[] = [], area: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const p = m.geometry.getAttribute('position'), idx = m.geometry.index, n = idx ? idx.count : p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const [i0, i1, i2] = idx ? [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)] : [i, i + 1, i + 2];
      a.fromBufferAttribute(p, i0).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(p, i2).applyMatrix4(m.matrixWorld);
      tris.push((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
      area.push(b.clone().sub(a).cross(c.clone().sub(a)).length() / 2 + (area.at(-1) ?? 0));
    }
  });
  const total = area.at(-1) ?? 0, out: number[] = [];
  if (!total) return out;
  for (let j = 0, t = 0; j < 400; j++) {
    const at = (j + 0.5) / 400 * total;
    while (area[t] < at) t++;
    out.push(tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]);
  }
  return out;
}

/** The lowest RING_SHARE of an item's points by height: its band. */
function bandOf(item: ArrayLike<number>): number[] {
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < item.length; i += 3) { lo = Math.min(lo, item[i]); hi = Math.max(hi, item[i]); }
  const out: number[] = [];
  for (let i = 0; i < item.length; i += 3) if (item[i + 1] <= lo + (hi - lo) * RING_SHARE) out.push(item[i], item[i + 1], item[i + 2]);
  return out;
}

/** The cell of the hair's height map under a band, m; and the least and most a band is lifted or sunk by a hairdo, m. */
const CELL = 0.02, BAND_DY = { min: -0.03, max: 0.08 }, BAND_RAISE = 0.018, WREATH_RAISE = 0.03;
/** The most a ring is tilted to the hair, rad. */
const TILT_MAX = 0.14;

/**
 * The fit of an open thing's band (crown, tiara, wreath) to each hair part: by the height of the hair under the band itself
 * (the highest hair of a cell of CELL m and the cells next to it), not by the hair's reach at the band's height - a bun or
 * a ponytail standing up beside the band had thrown a crown over itself. How the band sits on her own hair is as it was
 * fitted by eye (FIT_ITEM); on another it is lifted or sunk by the difference of the middle gap between the band and the
 * hair under it, the points with no hair under them left out. The size is not changed.
 */
export function bandFits(pos: ArrayLike<number>, part: ArrayLike<number>, band: ArrayLike<number>, raise = BAND_RAISE): Map<number, HairFit> {
  const key = (x: number, z: number) => `${Math.round(x / CELL)},${Math.round(z / CELL)}`;
  const tops = new Map<number, Map<string, number>>();
  for (let i = 0; i < part.length; i++) {
    const p = Math.round(part[i]);
    if (!isHairPart(p)) continue;
    let m = tops.get(p);
    if (!m) tops.set(p, (m = new Map()));
    const k = key(pos[i * 3], pos[i * 3 + 2]), y = pos[i * 3 + 1];
    if (y > (m.get(k) ?? -Infinity)) m.set(k, y);
  }
  const gap = (m: Map<string, number>) => {
    const out: number[] = [];
    for (let i = 0; i < band.length; i += 3) {
      const cx = Math.round(band[i] / CELL), cz = Math.round(band[i + 2] / CELL);
      let top = -Infinity;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) top = Math.max(top, m.get(`${cx + dx},${cz + dz}`) ?? -Infinity);
      if (top > -Infinity) out.push(band[i + 1] - top);
    }
    return out.sort((a, b) => a - b)[Math.floor(out.length * 0.75)] ?? 0;   // the best-seated quarter: a bun or a tail through the band must not decide
  };
  const own = tops.get(OWN_HAIR_PART), standard = own ? gap(own) : 0;
  const out = new Map<number, HairFit>();
  for (const [p, m] of tops) out.set(p, { dy: p === OWN_HAIR_PART ? 0 : Math.min(BAND_DY.max, Math.max(BAND_DY.min, standard - gap(m) + raise)), s: 1 });
  // the ring lying as the hair does: the slope of its gap to the hair front to back and side to side (a least-squares plane,
  // the points far off it dropped once: a bun or a tail through the band), the difference to her own hair as the tilt
  let cx = 0, cz = 0;
  const n = band.length / 3;
  for (let i = 0; i < band.length; i += 3) { cx += band[i]; cz += band[i + 2]; }
  cx /= n; cz /= n;
  const slope = (m: Map<string, number>): { x: number; z: number } => {
    let pts: number[][] = [];
    for (let i = 0; i < band.length; i += 3) {
      const kx = Math.round(band[i] / CELL), kz = Math.round(band[i + 2] / CELL);
      let top = -Infinity;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) top = Math.max(top, m.get(`${kx + dx},${kz + dz}`) ?? -Infinity);
      if (top > -Infinity) pts.push([band[i] - cx, band[i + 2] - cz, band[i + 1] - top]);
    }
    let fit = { x: 0, z: 0, c: 0 };
    for (let pass = 0; pass < 2 && pts.length > 6; pass++) {
      // normal equations of g = c + a x + b z
      let sx = 0, sz = 0, sg = 0, sxx = 0, szz = 0, sxz = 0, sxg = 0, szg = 0;
      for (const [x, z, g] of pts) { sx += x; sz += z; sg += g; sxx += x * x; szz += z * z; sxz += x * z; sxg += x * g; szg += z * g; }
      const N = pts.length, A = [[N, sx, sz], [sx, sxx, sxz], [sz, sxz, szz]], B = [sg, sxg, szg];
      const det = (M: number[][]) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
      const D = det(A);
      if (Math.abs(D) < 1e-12) break;
      const col = (k: number) => det(A.map((r, i) => r.map((v, j) => (j === k ? B[i] : v))));
      fit = { c: col(0) / D, x: col(1) / D, z: col(2) / D };
      if (pass === 0) {
        const res = pts.map(([x, z, g]) => Math.abs(g - fit.c - fit.x * x - fit.z * z)), med = [...res].sort((a, b) => a - b)[Math.floor(res.length / 2)];
        pts = pts.filter((_, i) => res[i] <= Math.max(med * 2, 0.005));
      }
    }
    return { x: fit.x, z: fit.z };
  };
  const sl = new Map([...tops].map(([p, m]) => [p, slope(m)]));
  const home = sl.get(OWN_HAIR_PART);
  if (home) for (const [p, f] of out) {
    const q = sl.get(p)!;
    if (p !== OWN_HAIR_PART) out.set(p, { ...f, rx: Math.max(-TILT_MAX, Math.min(TILT_MAX, Math.atan(home.z - q.z))), rz: Math.max(-TILT_MAX, Math.min(TILT_MAX, Math.atan(q.x - home.x))) });
  }
  return out;
}

/**
 * A wreath is a ring round the head: after its seat (the lift of bandFits) it is grown or left as it is so that its radius is
 * the hair's, at the height it stands on - the median over the turn of the farthest hair of each bin of a turn within WREATH_H
 * of its height - and a little more (WREATH_OVER), no smaller than it was drawn and no more than WREATH_MAX times.
 */
const WREATH_H = 0.012, WREATH_OVER = 1.03, WREATH_MAX = 1.35;
function wreathSize(pos: ArrayLike<number>, part: ArrayLike<number>, base: THREE.Vector3, band: ArrayLike<number>, seat: ReadonlyMap<number, HairFit>): Map<number, HairFit> {
  let sy = 0;
  const rs: number[] = [];
  for (let i = 0; i < band.length; i += 3) { sy += band[i + 1]; rs.push(Math.hypot(band[i] - base.x, band[i + 2] - base.z)); }
  const y = sy / (band.length / 3), ring = rs.sort((a, b) => a - b)[Math.floor(rs.length / 2)] || 1;
  const out = new Map<number, HairFit>();
  for (const [p, f] of seat) {
    const at = y + f.dy, far = new Array<number>(TURN_BINS).fill(0);
    for (let i = 0; i < part.length; i++) {
      if (Math.round(part[i]) !== p || Math.abs(pos[i * 3 + 1] - at) > WREATH_H) continue;
      const a = Math.floor(((Math.atan2(pos[i * 3 + 2] - base.z, pos[i * 3] - base.x) / (2 * Math.PI)) + 1) % 1 * TURN_BINS) % TURN_BINS;
      far[a] = Math.max(far[a], Math.hypot(pos[i * 3] - base.x, pos[i * 3 + 2] - base.z));
    }
    // the reach to the sides (turns about 0 and a half turn: x) and to the front and back (a quarter and three quarters: z)
    const med = (bins: number[]) => { const v = bins.map((k) => far[k]).filter((x) => x > 0).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? 0; };
    const q = TURN_BINS / 4, around = (c: number) => [-1, 0, 1].map((d) => (c + d + TURN_BINS) % TURN_BINS);
    const rx = Math.max(med([...around(0), ...around(2 * q)]), 0), rz = Math.max(med([...around(q), ...around(3 * q)]), 0);
    const grow = (r: number) => (p === OWN_HAIR_PART || !r ? 1 : Math.min(WREATH_MAX, Math.max(1, (r * WREATH_OVER) / ring)));
    out.set(p, { ...f, sx: grow(rx), sz: grow(rz) });
  }
  return out;
}

/** The hair's reach for hairFits: bins of a turn about the item's middle by height, the farthest hair from it in each. */
const TURN_BINS = 32, Y_BIN = 0.006;
/** The least of an item on her head a hairdo leaves seen (its points outside the hair). */
export const HAIR_SHOWN = 0.8;
/**
 * The open things on her head (crowns, tiaras, wreaths) sit by their band: the share of them seen on a hairdo is counted
 * on the lowest RING_SHARE of their height, the band, not on the spikes, the feathers and the pearls above it (a bun or a
 * ponytail stands up to those and had thrown the whole crown over itself - 2026-12-15, the fitting room's sheets).
 */
export const RING_THINGS: ReadonlyMap<string, 'band' | 'wreath'> = new Map([['crown', 'band'], ['feather_crown', 'band'], ['tiara', 'band'], ['shell_tiara', 'band'], ['wreath', 'wreath'], ['sugar_wreath', 'wreath']]);
export const RING_SHARE = 0.35;
/** The least of an open thing's band a hairdo leaves seen. */
export const RING_SHOWN = 0.9;

/**
 * The fit of an item standing on her head to each hair part (the customer 2026-12-14: «по головным уборам - дорабатываем»:
 * on a fuller hairdo they sank into it, the wizard hat's brim had the hair through it). `pos` are the vertices of her
 * mesh in her model space in the rest pose, `part` their parts; `base` the middle of the item's base, `item` points of
 * the item (x, y, z) in the same space. A point of it is hidden in a hair when that hair reaches farther from the
 * item's middle at its turn and height. On her own hair it sits as fitted; on another it is lifted (dy) and grown about
 * its base (s) the least that shows as much of it as her own hair does, and `least` of it (HAIR_SHOWN, FIT_ITEM's `shown`) at least.
 */
export function hairFits(pos: ArrayLike<number>, part: ArrayLike<number>, base: THREE.Vector3, itemAll: ArrayLike<number>, least = HAIR_SHOWN, ring: 'band' | 'wreath' | false = false): Map<number, HairFit> {
  if (ring) {
    const band = bandOf(itemAll), seat = bandFits(pos, part, band, ring === 'wreath' ? WREATH_RAISE : BAND_RAISE);
    return ring === 'wreath' ? wreathSize(pos, part, base, band, seat) : seat;
  }
  const item = itemAll;
  const bin = (x: number, z: number) => Math.floor(((Math.atan2(z - base.z, x - base.x) / (2 * Math.PI)) + 1) % 1 * TURN_BINS) % TURN_BINS;
  const y0 = base.y - 0.15;
  const reachOf = new Map<number, Map<number, number>>();
  for (let i = 0; i < part.length; i++) {
    const p = Math.round(part[i]);
    if (!isHairPart(p)) continue;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (y < y0) continue;
    let m = reachOf.get(p);
    if (!m) reachOf.set(p, (m = new Map()));
    const k = Math.floor((y - y0) / Y_BIN) * TURN_BINS + bin(x, z), r = Math.hypot(x - base.x, z - base.z);
    if (r > (m.get(k) ?? 0)) m.set(k, r);
  }
  const shown = (m: Map<number, number>, dy: number, s: number) => {
    let n = 0;
    for (let i = 0; i < item.length; i += 3) {
      const x = base.x + (item[i] - base.x) * s, y = base.y + (item[i + 1] - base.y) * s + dy, z = base.z + (item[i + 2] - base.z) * s;
      const k = Math.floor((y - y0) / Y_BIN) * TURN_BINS + bin(x, z);
      if (y < y0 || Math.hypot(x - base.x, z - base.z) > (m.get(k) ?? 0)) n++;
    }
    return n / (item.length / 3);
  };
  const own = reachOf.get(OWN_HAIR_PART);
  // as much as on her own hair, and at least `least` (on her own a wreath showed half of it: hidden on a fuller one)
  const want = Math.max(least, own ? shown(own, 0, 1) : 1);
  const out = new Map<number, HairFit>();
  for (const [p, m] of reachOf) {
    let best: HairFit = { dy: 0, s: 1 }, cost = Infinity;
    if (p !== OWN_HAIR_PART && shown(m, 0, 1) < want - 0.02) {
      for (let dy = 0; dy <= HAIR_FIT_MAX.dy + 1e-6; dy += 0.005) {
        for (let s = 1; s <= HAIR_FIT_MAX.s + 1e-6; s += 0.05) {
          const c = dy / HAIR_FIT_MAX.dy + (s - 1) / (HAIR_FIT_MAX.s - 1);
          if (c >= cost) break;
          if (shown(m, dy, s) >= want - 0.02) { best = { dy, s }; cost = c; break; }
        }
      }
      // none shows as much: the most
      if (cost === Infinity) best = { ...HAIR_FIT_MAX };
    }
    out.set(p, best);
  }
  return out;
}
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
  // her hair in her model space in the first frame of the idle, as the items are seen on her (the idle leans her head
  // some 25°, the items stand upright on it); then her bones back in the rest pose
  let hairPos: Float32Array | null = null, hairPart: ArrayLike<number> | null = null;
  const headTurn = new THREE.Matrix4();   // her head bone's move from the rest pose to the idle's, in model space
  const idle = rig.clips.get('Idle');
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh, pa = m.isSkinnedMesh ? m.geometry.getAttribute('_part') : undefined;
    if (!pa || hairPos) return;
    const all: THREE.Object3D[] = [];
    model.traverse((b) => { if ((b as THREE.Bone).isBone) all.push(b); });
    const kept = all.map((b) => [b.position.clone(), b.quaternion.clone(), b.scale.clone()] as const);
    const head = bones.Head, restHead = toModel.clone().multiply(head.matrixWorld);
    let mixer: THREE.AnimationMixer | null = null;
    if (idle) { mixer = new THREE.AnimationMixer(model); mixer.clipAction(idle).play(); mixer.update(0); model.updateMatrixWorld(true); }
    if (head) headTurn.copy(toModel.clone().multiply(head.matrixWorld)).multiply(restHead.invert());
    const p = m.geometry.getAttribute('position'), to = toModel.clone().multiply(m.matrixWorld), v = new THREE.Vector3();
    hairPos = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      if (!isHairPart(Math.round(pa.getX(i)))) continue;
      m.getVertexPosition(i, v).applyMatrix4(to).toArray(hairPos, i * 3);
    }
    hairPart = pa.array as ArrayLike<number>;
    if (mixer) { mixer.stopAllAction(); mixer.uncacheRoot(model); }
    all.forEach((b, i) => { b.position.copy(kept[i][0]); b.quaternion.copy(kept[i][1]); b.scale.copy(kept[i][2]); });
    model.updateMatrixWorld(true);
  });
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
    let onHair: GearPart['onHair'], onCoat: GearPart['onCoat'], clip: GearPart['clip'];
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
      const pts = wand ? null : itemPoints(object);
      object.position.sub(base);
      const holder = new THREE.Group();
      holder.name = `${id}-upright`;
      holder.position.copy(base).applyMatrix4(rest.clone().invert());
      // on her head: lifted and grown about its base for the hairdo she wears (hairFits)
      const node = new THREE.Group();
      node.name = `${id}-on-hair`;
      holder.add(node);
      node.add(object);
      if (pts && hairPos && hairPart) {
        // the item where the idle carries it: its base moved with the head bone, upright
        const shift = base.clone().applyMatrix4(headTurn).sub(base);
        for (let k = 0; k < pts.length; k += 3) { pts[k] += shift.x; pts[k + 1] += shift.y; pts[k + 2] += shift.z; }
        const ring = RING_THINGS.get(id) ?? false, by = hairFits(hairPos, hairPart, base.clone().add(shift), pts, FIT_ITEM[id]?.shown ?? (ring ? RING_SHOWN : undefined), ring);
        // the wizard hat's brim is wider than any hairdo and cuts the hair under it (HAT_CLIP): it sits as on her own
        // hair, not lifted over a hairdo it hides (the smaller closed hats stay lifted: lower, a fuller hairdo hid their sides)
        const own = by.get(OWN_HAIR_PART);
        if (own) for (const [k, f] of by) {
          if (id === 'wizard_hat') by.set(k, own);
          else if (HAT_CLIP.has(id)) by.set(k, { dy: own.dy, s: f.s });
        }
        onHair = { node, by };
      }
      if (pts && HAT_CLIP.has(id)) {
        let r = 0, top = 0;
        for (let k = 0; k < pts.length; k += 3) { r = Math.max(r, Math.hypot(pts[k] - base.x, pts[k + 2] - base.z)); top = Math.max(top, pts[k + 1] - base.y); }
        // under a low cap the hair is cut only from its middle up in its middle (lower, the open underside showed an
        // empty bowl), lower nearer the rim, and a little wider than the cap (LOW_IN, LOW_WIDE)
        clip = LOW_HATS.has(id) ? { node, r: LOW_WIDE * r, floor: LOW_CUT * top, inner: LOW_IN * r } : { node, r, floor: HAT_FLOOR, inner: 0 };
      }
      object.visible = false;   // (the holder stays shown: the item's own visibility is the worn flag)
      bone.add(holder);
      holdUpright(holder, bone, model, object);
    } else {
      // a clip on her hair stands out of each hairdo as far as that hair does (clipFits): its node moves it, in the bone's axes
      let clipNode: THREE.Object3D | null = null;
      if (CLIPS.has(id) && hairPos && hairPart) {
        object.updateMatrixWorld(true);
        const c = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
        const inv = headTurn.clone().invert(), at = new THREE.Vector3(), restHair = new Float32Array(hairPos.length);
        for (let i = 0; i < hairPos.length; i += 3) at.set(hairPos[i], hairPos[i + 1], hairPos[i + 2]).applyMatrix4(inv).toArray(restHair, i);
        const fits = clipFits(restHair, hairPart, new THREE.Vector3(...bones.Head.getWorldPosition(new THREE.Vector3()).applyMatrix4(toModel).toArray()), c);
        const back = rest.clone().invert(), o = new THREE.Vector3().applyMatrix4(back), by = new Map<number, HairFit>();
        for (const [k, f] of fits) {
          const d = new THREE.Vector3(f.dx ?? 0, 0, f.dz ?? 0).applyMatrix4(back).sub(o);
          by.set(k, { dy: d.y, s: 1, dx: d.x, dz: d.z });
        }
        clipNode = new THREE.Group(); clipNode.name = `${id}-on-hair`;
        onHair = { node: clipNode, by };
      }
      object.applyMatrix4(rest.clone().invert());   // inverse rest matrix of the bone in model space
      object.visible = false;
      if (clipNode) { clipNode.add(object); bone.add(clipNode); } else bone.add(object);
      // wings: moved back out of a coat by its thickness (hero.ts backOut) along her model's -z, in the bone's space
      if (GEAR[id].slot === 'wings') {
        const inv = rest.clone().invert(), o = new THREE.Vector3().applyMatrix4(inv);
        onCoat = { at: object.position.clone(), back: new THREE.Vector3(0, 0, -1).applyMatrix4(inv).sub(o) };
      }
    }
    parts[id] = { object, bone, ...(onHair ? { onHair } : {}), ...(onCoat ? { onCoat } : {}), ...(clip ? { clip } : {}) };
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
}

/**
 * What the water hides while she swims (R86): the wand would go into her face, the petals stand across her body.
 */
const wetHidden = (id: GearId | null) => id === 'wings_petals' || (id !== null && GEAR[id].slot === 'wand');

/**
 * The heroine's items (PLAY-04, PLAY-05): `petals` are her procedural wings, shown while `wings_petals` is worn;
 * the trail bursts a few sparkles at her feet into the shared pool `sparks`. `water` - she swims now (a world that
 * declares it, src/game/player.ts `swimming`): the wand and the petals stay worn but hidden, and show again as she
 * leaves the water. It is read as the gear is made and after every move (`update`).
 */
export function createGear(rig: Rig & { feet?: Pick<Feet, 'update'>; hairOn?(): number; backOut?(): number; hatOn?(node: THREE.Object3D | null, r: number, floor: number, inner: number): void }, parts: GearModels, petals: readonly THREE.Object3D[], sparks: Sparks, water: () => boolean = () => false): Gear {
  const worn: Record<GearSlot, GearId | null> = { ...DEFAULT_GEAR };
  let wet = water();
  const show = (id: GearId | null, on: boolean) => {
    const visible = on && !(wet && wetHidden(id));
    if (id === 'wings_petals') for (const p of petals) p.visible = visible;
    else if (id && id in parts) parts[id as ModelId].object.visible = visible;
  };
  for (const id of MODEL_IDS) parts[id].object.visible = false;
  show('wings_petals', true);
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
  // the items on her head sit on the hairdo she wears (hairFits): set again when it changes
  let hair = -1;
  const fitHair = () => {
    const h = rig.hairOn?.() ?? OWN_HAIR_PART;
    if (h === hair) return;
    hair = h;
    for (const id of MODEL_IDS) {
      const on = parts[id].onHair;
      if (!on) continue;
      const f = on.by.get(h) ?? { dy: 0, s: 1 };
      on.node.position.set(f.dx ?? 0, f.dy, f.dz ?? 0);
      on.node.rotation.set(f.rx ?? 0, 0, f.rz ?? 0);
      on.node.scale.set(f.sx ?? f.s, f.s, f.sz ?? f.s);
    }
  };
  fitHair();
  // the wings out of the coat she wears (hero.ts backOut), set again when it changes; the petals fainter over it
  let coat = -1;
  const petalMat = petals.map((p) => (p as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined);
  const petalAlpha = petalMat.map((m) => m?.opacity ?? 1);
  const fitCoat = () => {
    const d = rig.backOut?.() ?? 0;
    if (d === coat) return;
    coat = d;
    petalMat.forEach((m, i) => { if (m) m.opacity = petalAlpha[i] * (d > 0 ? PETALS_OVER_COAT : 1); });
    for (const id of MODEL_IDS) {
      const on = parts[id].onCoat;
      if (on) parts[id].object.position.copy(on.at).addScaledVector(on.back, d * COAT_SHARE);
    }
  };
  fitCoat();
  // her hair cut under the closed hat she wears (HAT_CLIP)
  const clipHair = () => { const c = worn.head && worn.head in parts ? parts[worn.head as ModelId].clip : undefined; rig.hatOn?.(c?.node ?? null, c?.r ?? 0, c?.floor ?? 0, c?.inner ?? 0); };
  clipHair();

  return {
    parts,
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
      fitHair();
      fitCoat();
      clipHair();
    },
    update(time, grounded) {
      rig.feet?.update(time, grounded);    // the winged shoes' wings beat (./hero-feet.ts)
      fitHair();
      fitCoat();
      if (water() !== wet) { wet = !wet; for (const slot of ['wand', 'wings'] as const) show(worn[slot], true); }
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
