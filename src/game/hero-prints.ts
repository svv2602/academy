/**
 * The heroine's footprints (the customer's «ок, делаем», 2026-12-07 23:08, point 2 of the ideas of cold-smoke: prints
 * in the sand, the snow and on a wet path, melting away). A world tells what lies under a foot (`WorldGround.print`):
 * snow, sand, mud - or nothing (grass, stone, a bridge, a cloud), and then no print is laid.
 *
 * A print is laid where a foot stands: the bone of each foot (`foot_l`, `foot_r` - the old heroine and the new one,
 * ?hero=new, have the same, tools/hero/rig_names.py) is followed; at each step of the way she goes on the ground
 * (`stepFoot`: a step's length, then the foot that stands lowest, the other one than the last print's) it leaves one,
 * turned as she goes. None in a jump, in flight, while she stands or turns on the spot, on a support.
 *
 * The cat's paws too (the customer, 2026-12-12: «и добавить следы кота»): a pad and four toes, by the way it goes.
 *
 * All the prints, hers and the cat's, are one InstancedMesh of a pool of POOL: one draw call while any is seen, none when the pool is empty
 * (the mesh is hidden) and none in a world without such ground. Only the live ones are drawn, packed to the front of the
 * instances in the pool's order (each with its place, colour, kind and fade together), and in one pass, both faces at once
 * (all 128 drawn twice were 55 thousand triangles with any one print alive). Each fades by itself (`aFade`, an attribute of the
 * instance, its shader's own) after FULL of its life - the snow keeps them longest.
 * A new print takes the place of the oldest. A change of world empties the pool.
 */
import * as THREE from 'three';
import { mat } from '../core/style';
import type { Game } from './context';

/** What a foot can leave a print in. */
export type PrintGround = 'snow' | 'sand' | 'mud';
/** Seconds a print lasts on each ground (the customer's «тают»): the snow keeps it, a wet path dries soon. */
export const LIFE: Readonly<Record<PrintGround, number>> = { snow: 40, sand: 25, mud: 15 };
/** The part of its life a print is whole; then it fades to nothing. */
export const FULL = 0.6;
/** How many prints at most: hers (a step of ~1 m) and the cat's (a paw every CAT_STRIDE) some 10 m behind them. */
export const POOL = 128;
/**
 * Each ground's print: its colour (a shade of the ground pressed down) and how much of it shows at its middle (its rim
 * fades to nothing, `aEdge`). The customer's «следы - поправить» (2026-12-12, on dark patches): the snow's a light
 * blue-grey dent, the sand's a warm brown, lighter, the wet path's a darker brown.
 */
export const SHADE: Readonly<Record<PrintGround, { color: string; alpha: number }>> = {
  snow: { color: '#5a72a8', alpha: 0.58 },   // lit white snow: a lighter shade at 0.42 was hardly seen (2026-12-12)
  sand: { color: '#9a6a3c', alpha: 0.5 },
  mud: { color: '#4a3020', alpha: 0.55 },
};
/**
 * m: the print of her shoe, heel to toe and across, at her size 1 - larger than the shoe, as a picture book draws it: from
 * the camera behind her on a phone a print of the real size was a few pixels of a ground seen at a slant.
 */
export const SOLE = { length: 0.5, width: 0.24 } as const;
/** m from the bone of the foot (the ankle) forward to the middle of the sole, at her size 1. */
const SOLE_AHEAD = 0.07;
/**
 * m over the ground function: the ground's mesh is a grid that lies up to some 4-8 cm over the relief between its
 * points (tools: the walkthrough's measure, the phone's coarser grid the most); with the material's polygon offset the
 * prints stay over it and do not flicker on a slope.
 */
export const LIFT = 0.04;
/** The bones of the feet, left then right. */
export const FEET = ['foot_l', 'foot_r'] as const;

/** How much of a print shows at `age` s of a `life` of so many: whole for FULL of it, then down to 0. */
export function fadeOf(age: number, life: number): number {
  if (age >= life) return 0;
  const t = age / life;
  if (t <= FULL) return 1;
  const k = (t - FULL) / (1 - FULL);
  return 1 - k * k * (3 - 2 * k);
}

/** Her steps followed over the ground: the foot of the last print (-1 - none yet) and the metres gone since it. */
export interface Gait { side: -1 | 0 | 1; since: number }
/** The least way between two prints: a short step of a walk (a run's is about twice as long). */
export const STRIDE = 0.45;
/**
 * Which foot leaves its print now (null - none): once she has gone a step (`STRIDE`) since the last print, the foot
 * that stands lowest (`y` of the two, the planted one bears her) - only the other foot than the last print's, so the
 * prints go left, right, left, as a gait does, at the length of her own step. Counted in the way gone, not in the
 * speed of a bone (uneven frames of the walkthrough saw a print every other step, 2026-12-12). `moved`:
 * the metres she went on the ground since the last frame (0 - in the air, swimming, standing).
 */
export function stepFoot(g: Gait, moved: number, y: readonly [number, number]): 0 | 1 | null {
  g.since += moved;
  if (g.since < STRIDE) return null;
  const low: 0 | 1 = y[0] <= y[1] ? 0 : 1;
  if (low === g.side) return null;
  g.side = low; g.since = 0;
  return low;
}

/**
 * m of the cat's way between two of its paws' prints, its paws in turn left and right (the customer's «и добавить следы
 * кота», 2026-12-12): a paw by the way it goes, as its legs swing too fast to follow on a phone.
 */
export const CAT_STRIDE = 0.24;
/** m: a paw's print from the middle of its way, to its side. */
export const CAT_SIDE = 0.07;
/** Which of the cat's paws leaves its print now (null - none): every CAT_STRIDE of its way, left and right in turn. */
export function catPaw(g: Gait, moved: number): 0 | 1 | null {
  g.since += moved;
  if (g.since < CAT_STRIDE) return null;
  g.since = 0;
  g.side = g.side === 0 ? 1 : 0;
  return g.side;
}

/** One print of the pool. */
/** Who left a print: she (a sole and a heel) or the cat (a paw). */
export type PrintWho = 'hero' | 'cat';
export interface Print { x: number; y: number; z: number; yaw: number; side: 0 | 1; who: PrintWho; ground: PrintGround; life: number; age: number }

/** The pool of prints: a new one takes the place of the oldest. */
export class PrintPool {
  readonly items: (Print | null)[];
  private next = 0;
  constructor(readonly size = POOL) { this.items = Array.from({ length: size }, () => null); }
  /** Lays a print; returns its slot. */
  add(p: Omit<Print, 'age'>): number {
    const i = this.next;
    this.items[i] = { ...p, age: 0 };
    this.next = (this.next + 1) % this.size;
    return i;
  }
  /** Ages every print by `dt` s; a print gone frees its slot. */
  tick(dt: number) {
    for (let i = 0; i < this.size; i++) {
      const p = this.items[i];
      if (!p) continue;
      p.age += dt;
      if (p.age >= p.life) this.items[i] = null;
    }
  }
  get count() { return this.items.reduce((n, p) => n + (p ? 1 : 0), 0); }
  clear() { this.items.fill(null); this.next = 0; }
}

/** Points round each oval of the sole: smooth at the size it is seen. */
const ROUND = 16;
/** An oval fan: its middle and an inner ring full (`aEdge` 1), its rim nothing (0), `[middle x, middle z, half x, half z]`. */
function ovals(list: readonly (readonly [number, number, number, number])[], round: number, part: number) {
  const pos: number[] = [], edge: number[] = [], index: number[] = [];
  for (const [mx, mz, hw, hl] of list) {
    const c = pos.length / 3;
    pos.push(mx, 0, mz); edge.push(1);
    for (const [k, e] of [[0.7, 1], [1, 0]] as const) {
      for (let i = 0; i < round; i++) {
        const a = (i / round) * Math.PI * 2;
        pos.push(mx + Math.sin(a) * hw * k, 0, mz + Math.cos(a) * hl * k); edge.push(e);
      }
    }
    for (let i = 0; i < round; i++) {
      const n = (i + 1) % round, in0 = c + 1 + i, in1 = c + 1 + n, out0 = c + 1 + round + i, out1 = c + 1 + round + n;
      index.push(c, in0, in1, in0, out0, out1, in0, out1, in1);
    }
  }
  return { pos, edge, index, part: pos.map(() => part).slice(0, pos.length / 3) };
}

/**
 * The sole: an oval of the forefoot and a smaller one of the heel behind it, a gap between (a shoe's print), flat on
 * the ground (y up), the toe to +z, the middle at the origin - a dent with a soft edge, not a patch cut out.
 */
function soleOvals() {
  const L = SOLE.length, W = SOLE.width / 2;
  return ovals([[0, L * 0.17, W, L * 0.33], [0, -L * 0.33, W * 0.78, L * 0.17]], ROUND, 0);
}
/** The cat's paw: a pad and four toes in an arc before it, the toes to +z (m at the cat's size). */
export const PAW = { pad: 0.05, toe: 0.02, reach: 0.075 } as const;
function pawOvals() {
  const toes = [-0.62, -0.21, 0.21, 0.62].map((a) => [Math.sin(a) * PAW.reach, Math.cos(a) * PAW.reach * 0.9, PAW.toe, PAW.toe * 1.15] as const);
  return ovals([[0, -0.01, PAW.pad, PAW.pad * 0.85], ...toes], 8, 1);
}
/**
 * The geometry of every print: her sole (`aPart` 0) and the cat's paw (1) in one, so both are one draw call; an
 * instance shows the part of its `aKind` only (the other is drawn to a point, src: printMaterial).
 */
export function printsGeometry(): THREE.BufferGeometry {
  const parts = [soleOvals(), pawOvals()];
  const pos: number[] = [], edge: number[] = [], part: number[] = [], index: number[] = [];
  for (const o of parts) {
    const base = pos.length / 3;
    pos.push(...o.pos); edge.push(...o.edge); part.push(...o.part); index.push(...o.index.map((k) => k + base));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  return g;
}

/** The material of the prints: their own (they fade), coloured by the instance, faded by `aFade`. */
export function printMaterial(): THREE.MeshStandardMaterial {
  const m = mat.own('stone', 'white');
  m.color.set('#ffffff'); m.roughness = 1; m.metalness = 0; m.flatShading = false;
  // both sides: a right foot's print is the left one mirrored (a scale of -1 across), its faces turned the other way
  m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide;
  // one pass: a flat print has no back face over its front one, the two passes of a see-through thing drew it twice
  m.forceSinglePass = true;
  m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
  m.userData.noSnow = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFade;\nattribute float aEdge;\nattribute float aPart;\nattribute float aKind;\nvarying float vFade;')
      // the part of the other kind of print (a paw under her sole, a sole under its paw) drawn to a point
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade * aEdge;\nif (abs(aPart - aKind) > 0.5) transformed = vec3(0.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;');
  };
  m.customProgramCacheKey = () => 'prints';
  return m;
}

/** What `state()` shows the walkthrough: the prints alive, by side and ground, where they lie, the mesh shown. */
export interface PrintsState {
  count: number; shown: boolean; inScene: boolean;
  prints: { x: number; z: number; side: 0 | 1; who: PrintWho; ground: PrintGround; age: number; fade: number }[];
}

export interface Prints {
  /** One frame: the feet followed, a print laid where one comes to rest on such ground (`grounded`: she stands on it, no jump or flight), every print aged. */
  update(dt: number, grounded: boolean): void;
  state(): PrintsState;
  /** ?debug: every print aged by `s` seconds at once (the walkthrough's lever of melting). */
  age(s: number): void;
  readonly mesh: THREE.InstancedMesh;
}

const installed = new WeakMap<Game, Prints>();
export const heroPrintsOf = (g: Game): Prints | undefined => installed.get(g);

export function installHeroPrints(g: Game): Prints {
  const pool = new PrintPool();
  const geo = printsGeometry(), material = printMaterial();
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(POOL), 1);
  fade.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aFade', fade);
  const kind = new THREE.InstancedBufferAttribute(new Float32Array(POOL), 1);
  kind.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aKind', kind);
  const mesh = new THREE.InstancedMesh(geo, material, POOL);
  mesh.name = 'hero-prints';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // after the see-through things of the ground - the grass of the quality (it lay over them, the pictures of 2026-12-12)
  // and the water's sheets (renderOrder up to 4): a print never lies under water (WorldGround.print gives none there)
  mesh.renderOrder = 5;
  mesh.receiveShadow = true; mesh.castShadow = false;
  // dents in the ground, flat on it: they hide nothing and are tapped by no one - no ray of the checks or of a tap meets
  // them (the gate of 2026-12-12: «stands between the camera and the task» of the glades, the prints' bounds the scene's)
  mesh.raycast = () => {};
  mesh.visible = false;
  const white = new THREE.Color('#ffffff');
  for (let i = 0; i < POOL; i++) mesh.setColorAt(i, white);
  mesh.count = 0;
  g.scene.add(mesh);
  // the place of each slot of the pool, made when its print is laid; `refresh` copies the live ones to the instances
  const placed = Array.from({ length: POOL }, () => new THREE.Matrix4());
  let laid = false;   // a print laid since the instances were packed: their bounds are out of date

  const gait: Gait = { side: -1, since: 0 }, paws: Gait = { side: -1, since: 0 };
  let catAt: THREE.Vector3 | null = null;
  const feet = [new THREE.Vector3(), new THREE.Vector3()] as const;
  let bones: (THREE.Object3D | null)[] = [null, null];
  let bodyAt: THREE.Vector3 | null = null;
  const q = new THREE.Quaternion(), qy = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), sc = new THREE.Vector3(), at = new THREE.Vector3();
  const colour = new THREE.Color();

  const underRoot = (b: THREE.Object3D | null) => { for (let o = b; o; o = o.parent) if (o === g.hero.root) return true; return false; };
  const findBones = () => {
    if (bones.every((b) => underRoot(b))) return;
    bones = FEET.map((name) => g.hero.root.getObjectByName(name) ?? null);
  };

  const reset = () => {
    pool.clear(); gait.side = -1; gait.since = 0; bodyAt = null; paws.side = -1; paws.since = 0; catAt = null;
    mesh.count = 0; mesh.visible = false;
  };
  g.onWorld(() => reset());

  const normalAt = (x: number, z: number) => {
    const e = 0.25, h = (a: number, b: number) => g.ground.height(a, b);
    return n.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
  };
  const place = (i: number, p: Print) => {
    const s = p.who === 'hero' ? g.hero.root.scale.y || 1 : 1;
    q.setFromUnitVectors(up, normalAt(p.x, p.z)).multiply(qy.setFromAxisAngle(up, p.yaw));
    placed[i].compose(at.set(p.x, p.y + LIFT, p.z), q, sc.set(p.side && p.who === 'hero' ? -s : s, 1, s));
  };
  const put = (p: Omit<Print, 'age'>) => {
    const i = pool.add(p);
    place(i, pool.items[i]!);
    laid = true;
  };

  const lay = (side: 0 | 1, foot: THREE.Vector3) => {
    const print = g.ground.print?.(foot.x, foot.z) ?? null;
    if (!print) return;
    const s = g.hero.root.scale.y || 1, yaw = g.hero.heading;
    const x = foot.x + Math.sin(yaw) * SOLE_AHEAD * s, z = foot.z + Math.cos(yaw) * SOLE_AHEAD * s;
    if (g.ground.support?.(x, z, g.hero.root.position.y) != null) return;
    put({ x, y: g.ground.height(x, z), z, yaw, side, who: 'hero', ground: print, life: LIFE[print] });
  };
  /** The cat's paw: on its way, to the side of the paw, turned as it goes; none off such ground, on a support, lifted. */
  const layPaw = (side: 0 | 1, yaw: number) => {
    const c = g.cat.root.position, off = side ? CAT_SIDE : -CAT_SIDE;
    const x = c.x + Math.cos(yaw) * off, z = c.z - Math.sin(yaw) * off;
    const print = g.ground.print?.(x, z) ?? null;
    if (!print || g.ground.support?.(x, z, c.y) != null) return;
    put({ x, y: g.ground.height(x, z), z, yaw, side, who: 'cat', ground: print, life: LIFE[print] });
  };

  const refresh = () => {
    let n = 0;
    for (let i = 0; i < POOL; i++) {
      const p = pool.items[i];
      if (!p) continue;
      mesh.setMatrixAt(n, placed[i]);
      mesh.setColorAt(n, colour.set(SHADE[p.ground].color));
      (kind.array as Float32Array)[n] = p.who === 'cat' ? 1 : 0;
      (fade.array as Float32Array)[n] = fadeOf(p.age, p.life) * SHADE[p.ground].alpha;
      n++;
    }
    const changed = laid || n !== mesh.count;
    mesh.count = n; mesh.visible = n > 0;
    fade.needsUpdate = kind.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (changed && n) mesh.computeBoundingSphere();
    laid = false;
  };

  const prints: Prints = {
    mesh,
    update(dt, grounded) {
      if (dt <= 0) return;
      findBones();
      const body = g.hero.root.position;
      const moved = bodyAt ? Math.hypot(body.x - bodyAt.x, body.z - bodyAt.z) : 0;
      (bodyAt ??= new THREE.Vector3()).copy(body);
      // a swimming world (the sea): her feet never touch its floor
      const onGround = !!g.ground.print && g.world.move?.kind !== 'swim' && g.started() && !g.paused && grounded;
      if (bones[0] && bones[1] && onGround && moved < 2) {    // more than 2 m in a frame: carried (a teleport), not a step
        bones[0].getWorldPosition(feet[0]); bones[1].getWorldPosition(feet[1]);
        const side = stepFoot(gait, moved, [feet[0].y, feet[1].y]);
        if (side !== null) lay(side, feet[side]);
      } else if (!onGround) gait.since = 0;
      // the cat: by the way it goes on the ground (not in its bubble under water, not carried; src/game/companion.ts)
      const c = g.cat.root.position;
      const catMoved = catAt ? Math.hypot(c.x - catAt.x, c.z - catAt.z) : 0;
      const catYaw = catAt && catMoved > 1e-4 ? Math.atan2(c.x - catAt.x, c.z - catAt.z) : 0;
      (catAt ??= new THREE.Vector3()).copy(c);
      const catOn = !!g.ground.print && g.world.move?.kind !== 'swim' && g.started() && !g.paused && c.y - g.ground.height(c.x, c.z) < 0.05;
      if (catOn && catMoved > 1e-4 && catMoved < 2) {
        const side = catPaw(paws, catMoved);
        if (side !== null) layPaw(side, catYaw);
      } else if (!catOn) paws.since = 0;
      if (pool.count) { pool.tick(dt); refresh(); }
      else if (mesh.visible) refresh();
    },
    state() {
      return {
        count: pool.count, shown: mesh.visible, inScene: !!mesh.parent,
        prints: pool.items.filter((p): p is Print => !!p).map((p) => ({ x: p.x, z: p.z, side: p.side, who: p.who, ground: p.ground, age: p.age, fade: fadeOf(p.age, p.life) })),
      };
    },
    age(s) { pool.tick(s); refresh(); },
  };
  installed.set(g, prints);
  return prints;
}
