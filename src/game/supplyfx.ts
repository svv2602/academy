/**
 * The potions of the worlds in the game (src/game/supplies.ts holds their rules): the button of each drinks it, the time
 * of play runs their effects down, and the frame shows what acts - sparkles of its colour round her. What each opens is
 * its world's place (src/game/potion-place.ts).
 *
 * The objects here are the game's own: they stay through every change of world.
 */
import * as THREE from 'three';
import type { Game } from './context';
import { POTION_IDS, WORLD_POTION_IDS, stock, type PotionId, type WorldPotionId } from './shop';

/** The colour of the sparkles of a potion of a world while it acts (as its button, src/ui/supplies.ts). */
const WORLD_POTION_SPARK: Readonly<Record<WorldPotionId, string>> = { bubbles: '#9fe8ff', firefly: '#ffd166', light: '#ffc8f0', cloud: '#ffffff' };
import { drink, left, refusal, tick, type EffectId, type Refusal } from './supplies';
import { perform } from './hero-acts';
import { fireflyGoal, potionWalk } from './potion-anywhere';
import { dailyDay, dailyOf } from './daily-find';

/** The pictures of the potions acting anywhere (./potion-anywhere.ts): the bubble round her, the clouds under her feet, the fireflies' way. */
function createAnywhere(g: Game) {
  const { save, hero } = g;
  // the bubble: one sphere round her, see-through, made the first time it is wanted
  let bubble: THREE.Mesh | null = null;
  // the clouds: a few puffs, instanced (one draw call), each put under her feet as she walks on and fading
  const PUFFS = 6, STEP = 0.75, PUFF_LIFE = 0.9, PUFF_SIZE = 0.42, puffAt: { x: number; y: number; z: number; age: number }[] = [];
  let foot = 1;
  let puffs: THREE.InstancedMesh | null = null, lastPuff = new THREE.Vector3(1e9, 0, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p3 = new THREE.Vector3();
  const puffGeometry = () => {
    const parts = [[0, 0, 0, 0.42], [0.34, -0.04, 0.1, 0.3], [-0.32, -0.05, -0.08, 0.32], [0.05, -0.02, 0.33, 0.28]];
    const geos = parts.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 1).scale(1, 0.55, 1).translate(x, y, z));
    const out = new THREE.BufferGeometry(), pos: number[] = [], nor: number[] = [];
    for (const ge of geos) { pos.push(...ge.getAttribute('position').array); nor.push(...ge.getAttribute('normal').array); ge.dispose(); }   // an icosahedron is non-indexed already
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return out;
  };
  // the fireflies: their goal is chosen twice a second; a wave of sparks runs from her towards it
  let goal: { x: number; y: number; z: number } | null = null, choose = 0;
  const FLIES = 18, FLY_R = 0.08, FLY_COLOUR = new THREE.Color('#b8e81e'), fc = new THREE.Color();
  let flies: THREE.InstancedMesh | null = null, halo: THREE.InstancedMesh | null = null;
  const places = (): { x: number; y: number; z: number }[] => {
    const out: { x: number; y: number; z: number }[] = [...g.mystery.unsolved()];
    const d = dailyOf(g.world, g.ws, dailyDay());
    if (d) out.push({ x: d.x, y: g.groundY(d.x, d.z), z: d.z });
    if (!out.length) out.push(...g.collect.unfound());
    return out;
  };
  return (dt: number, swim: boolean) => {
    const hp = hero.root.position;
    // the bubble outside the water
    const inBubble = !swim && left(save, 'bubbles') > 0;
    if (inBubble && !bubble) {
      bubble = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), new THREE.MeshStandardMaterial({ color: '#bdf2ff', transparent: true, opacity: 0.22, roughness: 0.1, emissive: '#9fe8ff', emissiveIntensity: 0.25, depthWrite: false }));
      bubble.name = 'potion-bubble'; bubble.castShadow = false; bubble.renderOrder = 2;
      g.scene.add(bubble);
    }
    if (bubble) {
      bubble.visible = inBubble;
      if (inBubble) { if (bubble.parent !== g.scene) g.scene.add(bubble); bubble.position.set(hp.x, hp.y + 0.75, hp.z); bubble.scale.setScalar(1 + Math.sin(performance.now() / 300) * 0.03); }
    }
    // the clouds under her feet: small puffs only where she steps, left and right foot in turn, each fading in a moment
    if (potionWalk.onCloud && Math.hypot(hp.x - lastPuff.x, hp.z - lastPuff.z) > STEP) {
      lastPuff.set(hp.x, hp.y, hp.z);
      const side = (foot = -foot) * 0.18, yaw = hero.root.rotation.y;
      puffAt.push({ x: hp.x + Math.cos(yaw) * side, y: hp.y - 0.16, z: hp.z - Math.sin(yaw) * side, age: 0 });
      if (puffAt.length > PUFFS) puffAt.shift();
    } else if (potionWalk.onCloud && !puffAt.length) puffAt.push({ x: hp.x, y: hp.y - 0.16, z: hp.z, age: 0 });
    for (const pf of puffAt) pf.age += dt;
    while (puffAt.length && puffAt[0].age > PUFF_LIFE) puffAt.shift();
    if (!potionWalk.onCloud) lastPuff.set(1e9, 0, 0);
    if (puffAt.length && !puffs) {
      puffs = new THREE.InstancedMesh(puffGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#e6eeff', emissiveIntensity: 0.35 }), PUFFS);
      puffs.name = 'potion-clouds'; puffs.castShadow = false; puffs.frustumCulled = false;
      g.scene.add(puffs);
    }
    if (puffs) {
      if (puffs.parent !== g.scene) g.scene.add(puffs);
      puffs.visible = puffAt.length > 0;
      puffs.count = puffAt.length;
      puffAt.forEach((pf, i) => {
        // grows in 0.15 s, holds, shrinks away over the last 0.35 s, sinking a little
        const k = Math.min(pf.age / 0.15, 1, (PUFF_LIFE - pf.age) / 0.35);
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, i * 1.9);
        puffs!.setMatrixAt(i, m4.compose(p3.set(pf.x, pf.y - pf.age * 0.12, pf.z), q, sc.setScalar(Math.max(1e-3, k) * PUFF_SIZE)));
      });
      puffs.instanceMatrix.needsUpdate = true;
    }
    // the fireflies: a little swarm of warm yellow-green glowing balls flying on from her towards the goal and back by her
    const flying = left(save, 'firefly') > 0 && !g.busy;
    if (flying) {
      if ((choose -= dt) <= 0) { choose = 0.5; goal = fireflyGoal(hp, places()); }
      if (!flies) {
        flies = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), FLIES);
        halo = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#c6f03c', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), FLIES);
        for (const m of [flies, halo]) { m.name = m === flies ? 'potion-fireflies' : 'potion-fireflies-glow'; m.frustumCulled = false; m.castShadow = false; }
      }
      for (const m of [flies, halo!]) if (m.parent !== g.scene) g.scene.add(m);
      const t = performance.now() / 1000, eye = g.camera.position;
      const dx = goal ? goal.x - hp.x : 0, dz = goal ? goal.z - hp.z : 0, d = Math.hypot(dx, dz) || 1, reach = goal ? Math.min(d - 0.6, 7) : 0;
      for (let i = 0; i < FLIES; i++) {
        const ph = i / FLIES, run = (t * 0.45 + ph) % 1;
        // half of them round her, half along the way: each flies out to `reach` and starts again by her
        const out = goal && i % 3 !== 0 ? 0.6 + run * reach : 0;
        const a = t * (1.3 + (i % 5) * 0.21) + i * 2.4, r = i % 3 === 0 ? 0.6 + (i % 4) * 0.12 : 0.35;
        p3.set(hp.x + (dx / d) * out + Math.cos(a) * r, hp.y + 1.1 + Math.sin(a * 1.7 + i) * 0.35 + (i % 3 === 0 ? 0.2 : 0), hp.z + (dz / d) * out + Math.sin(a) * r);
        const glow = 0.6 + 0.4 * Math.sin(t * 5 + i * 1.3);
        const near = THREE.MathUtils.smoothstep(p3.distanceTo(eye), 1.2, 2.5);
        const size = FLY_R * (0.8 + 0.5 * glow) * near;
        flies.setMatrixAt(i, m4.compose(p3, q.identity(), sc.setScalar(Math.max(1e-3, size))));
        flies.setColorAt(i, fc.copy(FLY_COLOUR).multiplyScalar(0.9 + 0.5 * glow));
        halo!.setMatrixAt(i, m4.compose(p3, q, sc.setScalar(Math.max(1e-3, size * 2.2))));
      }
      flies.instanceMatrix.needsUpdate = true; halo!.instanceMatrix.needsUpdate = true;
      if (flies.instanceColor) flies.instanceColor.needsUpdate = true;
    } else goal = null;
    if (flies) { flies.visible = flying; halo!.visible = flying; }
  };
}


/** One button of the screen (src/ui/supplies.ts): how many she has, the seconds left of its effect, and whether a tap would drink it. */
export interface SupplyButton { id: PotionId; count: number; left: number; refusal: Refusal | null }

export interface Supplies {
  /** Drinks one `id` (a tap on its button): its effect, or why not. Stores the save. */
  drink(id: PotionId): { effect: EffectId } | { refused: Refusal };
  /** The buttons to show: the supplies she has or whose effect acts, in the order of POTION_IDS. */
  buttons(): SupplyButton[];
  /** The frame: the time runs while she can walk; the tuning, her size and the pictures follow what acts. */
  update(dt: number, time: number, canMove: boolean): void;
  /** What drinking said, for the screen: the cat's line of the effect. */
  onDrink(fn: (effect: EffectId) => void): void;
  /** Called at the end of every `update` with whether she can walk: the screen draws its buttons. */
  onFrame(fn: (canMove: boolean, dt: number) => void): void;
}

const installed = new WeakMap<Game, Supplies>();
/** The potions of a game, once installed (src/main.ts); the loop updates them (src/game/loop.ts). */
export const suppliesOf = (g: Game): Supplies | undefined => installed.get(g);

/** The potions installed in the game (made once, inside the scope's `shared`, src/main.ts). */
export function installSupplies(g: Game): Supplies {
  const { save, hero, sparks } = g;
  const drinkers: ((e: EffectId) => void)[] = [];
  const frames: ((canMove: boolean, dt: number) => void)[] = [];
  const since: Partial<Record<EffectId, number>> = {};
  const at = new THREE.Vector3();
  const anywhere = createAnywhere(g);

  const api: Supplies = {
    drink(id) {
      const r = drink(save, id);
      if ('effect' in r) {
        g.persist();
        sparks.burst(g.above(hero.root.position, 1.2), '#c9a2ff', 26, 3);
        perform(['Drink']);    // she drinks it (the library's Consume, ./hero-acts.ts)
        for (const fn of drinkers) fn(r.effect);
      }
      return r;
    },
    buttons() {
      return POTION_IDS
        .map((id) => ({ id, count: stock(save, id), left: left(save, id), refusal: refusal(save, id) }))
        .filter((b) => b.count > 0 || b.left > 0);
    },
    update(dt, _time, canMove) {
      if (canMove && tick(save, dt).length) g.persist();
      const hp = hero.root.position;
      // a potion of a world (part C2 of the cauldron): sparkles of its colour round her while it acts; what it opens is
      // its world's place (src/game/potion-place.ts)
      for (const id of WORLD_POTION_IDS) {
        if (left(save, id) <= 0 || (since[id] = (since[id] ?? 0) + dt) < 0.3) continue;
        since[id] = 0;
        at.set(hp.x + (Math.random() - 0.5) * 0.8, hp.y + 0.3 + Math.random() * 1.2, hp.z + (Math.random() - 0.5) * 0.8);
        sparks.burst(at, WORLD_POTION_SPARK[id], 3, 0.6);
      }
      anywhere(dt, g.world.move?.kind === 'swim');
      for (const fn of frames) fn(canMove, dt);
    },
    onDrink(fn) { drinkers.push(fn); },
    onFrame(fn) { frames.push(fn); },
  };
  installed.set(g, api);
  return api;
}
