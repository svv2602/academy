import * as THREE from 'three';
import type { PartRow } from './hero';
import type { Season } from './season';

/**
 * The new heroine's season wear (?hero=new; the customer's word of 2026-12-11 "да, зима и осень сейчас"): one model of
 * its own (public/models/hero-season/season.glb, tools/hero/season.py), lazy, glued onto her one mesh when it comes -
 * no second mesh, material or draw call (the lead, 2026-12-11).
 *
 * - Its vertices are appended to her geometry (the same 65 bones of UAL, in the same order and bind pose - its skin
 *   indices are still mapped by the bones' names); its triangles join `userData.allIndex`, and showing a thing is the
 *   same swap of the index as a dress or a hairdo (hero.ts showParts).
 * - Its texture is a second sampler of her material: the parts 50-69 (the things) read `seasonMap`, the rest hers -
 *   among them part 70, the smooth cap of hair under the hat (her own hair's texels, so her hair's colour paints it).
 * - Her body below the ankles (the shoes, part 0) is not drawn while boots are on: the shoes are part of her body and
 *   would poke through (the lead, 2026-12-11: "да, делай его в шаге 2").
 */

/** The first part of the things (season.json `part`) and the first part under the hat (the cap of hair, 70). */
export const WEAR_FROM = 50, CUT_FROM = 70;
/** The things she can wear, by their ids in the model's table (season.json `id`). */
export const SEASON_THINGS = ['hat', 'scarf', 'mittens', 'boots', 'jacket', 'raincoat', 'wellies', 'umbrella'] as const;
export type SeasonThing = typeof SEASON_THINGS[number];
const BOOTS: readonly SeasonThing[] = ['boots', 'wellies'];
const COATS: readonly SeasonThing[] = ['jacket', 'raincoat'];

/** A row of the wear model's table: a thing, or what she shows under the hat with the parts of hers it stands for (`of`). */
export interface WearRow extends PartRow { of?: number[] }

/**
 * The things of `things` she shows: with the helmet on, not the scarf (the customer 2026-12-11: «2. Со шлемом без
 * шарфа» - the helmet's foot covers her neck down to her shoulders, and the scarf would poke through it).
 */
export function shownThings(things: readonly SeasonThing[]): SeasonThing[] {
  return things.includes('hat') ? things.filter((t) => t !== 'scarf') : [...things];
}

/**
 * The parts she shows with the season's `things` on, from the parts of her outfit (hero.ts partsOf): each thing's part
 * (the shown ones, shownThings);
 * under the hat her hair (her own or a hairdo) gives way to its cut copy; under a coat her dress is hidden (the lead,
 * 2026-12-11: "платье под курткой скрыто"). A thing the table lacks is not shown.
 */
export function wearParts(parts: readonly number[], table: readonly WearRow[], worn0: readonly SeasonThing[], dresses: (p: number) => boolean): number[] {
  const part = (id: string) => table.find((r) => r.id === id && r.part >= WEAR_FROM && r.part < CUT_FROM)?.part;
  const things = part('hat') !== undefined ? shownThings(worn0) : [...worn0];
  const worn = things.map(part).filter((p): p is number => p !== undefined);
  if (!worn.length) return [...parts];
  const on = (t: SeasonThing) => things.includes(t) && part(t) !== undefined;
  let out = parts.slice();
  if (COATS.some(on)) out = out.filter((p) => !dresses(p));
  if (on('hat')) {
    out = out.map((p) => table.find((r) => r.part >= CUT_FROM && r.of?.includes(p))?.part ?? p);
  }
  return [...new Set([...out, ...worn])].sort((a, b) => a - b);
}

/**
 * The medallion of the Wheel of the Year (WORLD-31, the seasons' code holds which stones are lit and calls
 * hero.ts wearAmulet): its parts in the wear's table - the rim, cord, middle and four dim stones (`amulet`) and each
 * season's lit stone over its dim one (`amulet-<season>`). Over a scarf (a shown one) or a coat she wears its copy hung in
 * front of them (`amulet-over…`) with its cord round them (`amulet-over-cord`) - or, with the helmet on, round her neck
 * inside it (`amulet-over-cord-helmet`). None with `lit` null, the dim stones only with []. Parts the table lacks are left out.
 */
export function amuletParts(table: readonly WearRow[], things: readonly SeasonThing[], lit: readonly Season[] | null): number[] {
  if (lit === null) return [];
  const part = (id: string) => table.find((r) => r.id === id && r.part >= WEAR_FROM && r.part < CUT_FROM)?.part;
  const shown = part('hat') !== undefined ? shownThings(things) : things;
  const over = shown.some((t) => t === 'scarf' || COATS.includes(t)) ? 'amulet-over' : 'amulet';
  const base = part(over);
  if (base === undefined) return [];
  // the copy over a scarf or a coat has its cord apart: round them, or round her neck inside the helmet while it is on
  const cord = over === 'amulet-over' ? part(shown.includes('hat') ? 'amulet-over-cord-helmet' : 'amulet-over-cord') : undefined;
  return [base, ...[...new Set(lit)].map((s) => part(`${over}-${s}`)), cord].filter((p): p is number => p !== undefined).sort((a, b) => a - b);
}

/**
 * How far the umbrella leans away from her head under a closed hat (./gear.ts HAT_CLIP), radians: held upright, its stick
 * went through the brim and the cone of the wizard's hat and through the mushroom and acorn caps.
 */
export const UMBRELLA_TILT = 0.35;

/**
 * Turns the part `part` of her geometry about `pivot` around `axis` (both in her mesh's space, the rest pose) by the angle
 * asked for, 0 - as modelled; its vertices are kept as they were glued. Nothing without such a part.
 */
export function partTilt(geo: THREE.BufferGeometry, part: number, pivot: THREE.Vector3, axis: THREE.Vector3): (angle: number) => void {
  const of = geo.getAttribute('_part'), position = geo.getAttribute('position') as THREE.BufferAttribute, normal = geo.getAttribute('normal') as THREE.BufferAttribute;
  const at: number[] = [];
  for (let i = 0; i < of.count; i++) if (Math.round(of.getX(i)) === part) at.push(i);
  const was = at.map((i) => ({ p: new THREE.Vector3().fromBufferAttribute(position, i), n: new THREE.Vector3().fromBufferAttribute(normal, i) }));
  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  let now = 0;
  return (angle) => {
    if (angle === now || !at.length) return;
    now = angle;
    q.setFromAxisAngle(axis, angle);
    at.forEach((i, k) => {
      v.copy(was[k].p).sub(pivot).applyQuaternion(q).add(pivot);
      position.setXYZ(i, v.x, v.y, v.z);
      v.copy(was[k].n).applyQuaternion(q);
      normal.setXYZ(i, v.x, v.y, v.z);
    });
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
}

/** Whether boots are among the `things`: her body below the ankles is not drawn then. */
export const bootsOn = (things: readonly SeasonThing[]) => things.some((t) => BOOTS.includes(t));

/** The names of a skinned mesh's bones, in the order of its skin indices. */
export const boneNames = (mesh: THREE.SkinnedMesh) => mesh.skeleton.bones.map((b) => b.name);

/**
 * Appends the wear's geometry `wear` (skinned on bones named `wearBones`) to hers (`her`, on `herBones`): position,
 * normal, uv, skin indices (mapped by name) and weights, `_part`; its triangles go after hers in `userData.allIndex`.
 * Her index is left as it is (the caller shows the parts again). Throws if a bone of the wear is not hers.
 */
export function appendWear(her: THREE.BufferGeometry, herBones: readonly string[], wear: THREE.BufferGeometry, wearBones: readonly string[]): void {
  const at = new Map(herBones.map((n, i) => [n, i]));
  const map = wearBones.map((n) => {
    const i = at.get(n);
    if (i === undefined) throw new Error(`hero-season: the bone ${n} is not hers`);
    return i;
  });
  const n0 = her.getAttribute('position').count, n1 = wear.getAttribute('position').count;
  const join = (name: string, size: number, kind: 'float' | 'index') => {
    const a = her.getAttribute(name), b = wear.getAttribute(name);
    if (!a || !b) throw new Error(`hero-season: no attribute ${name}`);
    const out = kind === 'index' ? new Uint16Array((n0 + n1) * size) : new Float32Array((n0 + n1) * size);
    for (let i = 0; i < n0; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
    for (let i = 0; i < n1; i++) for (let k = 0; k < size; k++) {
      const v = b.getComponent(i, k);
      out[(n0 + i) * size + k] = kind === 'index' ? map[v] : v;
    }
    her.setAttribute(name, new THREE.BufferAttribute(out, size));
  };
  join('position', 3, 'float');
  join('normal', 3, 'float');
  join('uv', 2, 'float');
  join('skinIndex', 4, 'index');
  join('skinWeight', 4, 'float');
  join('_part', 1, 'float');
  // the shapes' colours on her shoes (./hero-feet.ts feetTint): none on the wear's vertices. Left short, the draw found
  // its buffer too small and drew nothing of her (her material keeps their tint since it is chained, wearMaterial)
  const tint = her.getAttribute('feetTint') as THREE.BufferAttribute | undefined;
  if (tint) {
    const out = new (tint.array.constructor as Uint8ArrayConstructor)((n0 + n1) * tint.itemSize);
    out.set(tint.array as ArrayLike<number>);
    her.setAttribute('feetTint', new THREE.BufferAttribute(out, tint.itemSize, tint.normalized));
  }
  const all = (her.userData.allIndex ?? her.index!.array) as ArrayLike<number>;
  const add = wear.index!.array;
  const index = new Uint32Array(all.length + add.length);
  index.set(all as ArrayLike<number>);
  for (let i = 0; i < add.length; i++) index[all.length + i] = add[i] + n0;
  her.userData.allIndex = index;
}

/** The shader's uniforms of the wear: its atlas, and the height in her bind pose below which her body is not drawn. */
export interface WearUniforms { seasonMap: { value: THREE.Texture | null }; ankle: { value: number } }

/** No cut: every vertex of her body is above it. */
export const NO_CUT = -1e3;

/**
 * Her material learns the second sampler and the cut below the ankles (once; the shader is built again once). The
 * parts 50-69 read `seasonMap`; part 0 (her body) below `ankle` (the height in her bind pose) is not drawn.
 */
export function wearMaterial(mat: THREE.MeshStandardMaterial, map: THREE.Texture): WearUniforms {
  const u: WearUniforms = { seasonMap: { value: map }, ankle: { value: NO_CUT } };
  const own = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, renderer) => {
    own(sh, renderer);   // the shapes' tint on her shoes (./hero-feet.ts) and her hair from both sides (./hero-tint.ts) stay
    Object.assign(sh.uniforms, u);
    const part = sh.vertexShader.includes('attribute float _part;') ? '' : '\nattribute float _part;';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${part}\nvarying float vWear;\nvarying float vCut;\nuniform float ankle;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = step(50.0, _part) * (1.0 - step(70.0, _part));\nvCut = (1.0 - step(0.5, _part)) * step(position.y, ankle);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D seasonMap;\nvarying float vWear;\nvarying float vCut;')
      .replace('#include <map_fragment>', [
        'if (vCut > 0.5) discard;',
        '#ifdef USE_MAP',
        'vec4 sampledDiffuseColor = vWear > 0.5 ? texture2D(seasonMap, vMapUv) : texture2D(map, vMapUv);',
        'diffuseColor *= sampledDiffuseColor;',
        '#endif',
      ].join('\n'));
  };
  mat.customProgramCacheKey = () => `${key()}|hero-season`;
  mat.needsUpdate = true;
  return u;
}
