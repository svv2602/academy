/**
 * The place of the sea's potion (part C2b of the cauldron, idea/proposal/cauldron-role-2026-11-28 §2): the deep chest on
 * the top of the arch over the dark trench (./landmarks.ts trenchArch). Seen from the trench's floor - she swims too low
 * to reach it; with the potion of bubbles acting, under the arch a bubble lifts her up onto its top, where the chest
 * opens: its stars and the world's point `potion` (src/game/potion-place.ts does the flag, the cat's word without the
 * potion, the save).
 * Only while the places are on (WORLD_POTIONS, src/game/cauldron.ts, read every frame): off - no chest drawn and no
 * bubble (its top over the arch is out of her reach then), the sea as it was.
 * The chest is painted (./paint.ts), one draw call, shut or open, drawn only within SHOW_R of it as the secrets are: the
 * trench's views are the heaviest of the sea (TECH-06) - the hold's model would have cost eight.
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { WORLD_POTIONS } from '../../game/cauldron';
import type { Game } from '../../game/context';
import { createGlance } from '../../game/potion-glance';
import { createPotionPlace, type PotionPlace } from '../../game/potion-place';
import type { WorldScope } from '../../game/scope';
import { LANDMARKS } from './layout';
import { Paint, paintMaterial } from './paint';
import { SHOW_R, SWIM } from './secrets';
import { height, tops } from './terrain';

/** m: the chest's size: wide, deep, its body's height and its lid's. */
const CHEST = { w: 0.8, d: 0.55, h: 0.42, lid: 0.18 } as const;

/** The chest, shut or open (its lid thrown back over its hinge at the back, its gold shining inside): one painted shape. */
export function chestGeometry(open: boolean): THREE.BufferGeometry {
  const { w, d, h, lid } = CHEST, wood = '#8a5a2b', gold = '#ffd166', p = new Paint();
  const box = (bw: number, bh: number, bd: number) => new THREE.BoxGeometry(bw, bh, bd);
  const m = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
  p.add(box(w, h, d), wood, 0, m(0, h / 2, 0));
  p.add(box(w + 0.02, 0.06, d + 0.02), gold, 0.2, m(0, h * 0.55, 0));
  // the lid: hinged on the back top edge (-z); open, turned back over it
  const hinge = new THREE.Matrix4().makeTranslation(0, h, -d / 2).multiply(new THREE.Matrix4().makeRotationX(open ? -1.9 : 0));
  p.add(box(w, lid, d), wood, 0, hinge.clone().multiply(m(0, lid / 2, d / 2)));
  p.add(box(w + 0.02, 0.05, 0.12), gold, 0.2, hinge.clone().multiply(m(0, lid / 2, d - 0.06)));
  p.add(box(0.12, 0.14, 0.04), gold, 0.3, open ? m(0, h - 0.1, d / 2 + 0.01) : m(0, h, d / 2 + 0.01));
  if (open) p.add(new THREE.OctahedronGeometry(0.16, 0).scale(1.4, 0.8, 1), gold, 1, m(0, h + 0.02, 0));
  return p.geometry();
}
/** The top of the arch over the trench: its middle stone (./landmarks.ts trenchArch: legs R = 4.6, rise C = 3.8). */
export function deepOf() {
  const L = LANDMARKS.trench, floor = height(L.x, L.z);
  return { x: L.x, z: L.z, floor, top: floor + 3.8 + 4.6 + 0.85, r: 1.1 };
}
/** m: the chest off the top's middle (along x and -z), she set down as far the other way. */
const CHEST_OFF = 0.4;
/** m: under the arch, within this of its middle, the bubble takes her (and the cat tells of the potion there). */
export const DEEP_UNDER = 7;
/** s: the bubble carries her up this long. */
export const DEEP_LIFT_S = 3;

/** Where the bubble has her `t` s after it took her at `from`: up first, over onto the top at the end. */
export function deepLiftAt(t: number, from: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
  const d = deepOf(), k = THREE.MathUtils.clamp(t / DEEP_LIFT_S, 0, 1);
  const up = THREE.MathUtils.smootherstep(k, 0, 0.8), over = THREE.MathUtils.smoothstep(k, 0.5, 1);
  // set down on the top's near side, across from the chest
  const lx = d.x - CHEST_OFF, lz = d.z + CHEST_OFF;
  return out.set(from.x + (lx - from.x) * over, from.y + (d.top + SWIM - from.y) * up, from.z + (lz - from.z) * over);
}

/** Where she stands at its foot (the walkthrough's item, src/game/potion-item.ts): under the arch, off its legs. */
export function deepFoot() {
  const d = deepOf(), yaw = 0.6;     // the arch's legs lie along (cos yaw, -sin yaw) (./landmarks.ts trenchArch)
  return { x: d.x + Math.sin(yaw) * 2.5, z: d.z + Math.cos(yaw) * 2.5 };
}

export interface SeaPotion {
  readonly place: PotionPlace;
  /** Whether the bubble is carrying her now. */
  lifting(): boolean;
  update(dt: number, time: number, canMove: boolean): void;
}

export function createSeaPotion(g: Game, scope: WorldScope): SeaPotion {
  const d = deepOf(), hp = g.hero.root.position;
  tops.push({ x: d.x, z: d.z, r: d.r, top: d.top, slope: 0 });
  // on the top's far side from the way in, its front to her as she comes up
  const shut = chestGeometry(false), opened = chestGeometry(true);
  const chest = new THREE.Mesh(shut, paintMaterial());
  chest.name = 'potion-chest'; chest.castShadow = false; chest.visible = false;
  chest.position.set(d.x + CHEST_OFF, d.top - 0.05, d.z - CHEST_OFF);
  chest.rotation.y = Math.PI * 0.75;
  g.scene.add(chest);
  scope.own(() => { chest.removeFromParent(); shut.dispose(); opened.dispose(); });
  const at = new THREE.Vector3(d.x, d.top, d.z);
  const place = createPotionPlace(g, {
    potion: 'bubbles', at, r: d.r + 0.3, high: 1.2, hint: DEEP_UNDER,
    open: () => {
      chest.geometry = opened;
      sfx('good');
      g.sparks.burst(at.clone().setY(d.top + 0.8), '#bff4ff', 30, 3);
      g.addStars(5, g.above(at, 1.2));
    },
  });
  // the first time a visit at its foot, the camera looks up at it (src/game/potion-glance.ts)
  const glance = createGlance(g, place, new THREE.Vector3(d.x + CHEST_OFF, d.top + 3, d.z - CHEST_OFF));
  if (place.taken()) chest.geometry = opened;
  let lifting = -1, puff = 0;
  const from = new THREE.Vector3(), wasAt = hp.clone();
  return {
    place,
    lifting: () => lifting >= 0,
    update(dt, _time, canMove) {
      const under = Math.hypot(hp.x - d.x, hp.z - d.z);
      chest.visible = WORLD_POTIONS.on && under < SHOW_R;
      // taken away while it carries her (a teleport, a scene): the bubble lets her go
      if (lifting >= 0 && Math.hypot(hp.x - wasAt.x, hp.z - wasAt.z) > 1) lifting = -1;
      if (lifting >= 0) {
        lifting += dt;
        deepLiftAt(lifting, from, hp);
        if ((puff -= dt) < 0) { puff = 0.25; g.sparks.burst(hp.clone().setY(hp.y + 0.6), '#bff4ff', 6, 1.2); }
        if (lifting >= DEEP_LIFT_S) { lifting = -1; hp.y = d.top + SWIM; }
      } else if (canMove && !g.busy && place.acting() && hp.y < d.top - 0.5 && place.around()) {
        lifting = 0; from.copy(hp); sfx('soft');
      }
      wasAt.copy(hp);
      glance(dt);
      place.update(dt, canMove && lifting < 0);
    },
  };
}
