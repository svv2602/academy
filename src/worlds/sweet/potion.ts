/**
 * The place of the Sweet Land's potion (part C2b of the cauldron, idea/proposal/cauldron-role-2026-11-28 §2): the big
 * swirl lollipop on the top tier of the cake palace, by its candle. Seen from the cake's foot - her jump does not reach
 * the first tier; with the potion of lightness acting, by the cake she jumps high enough to go up tier by tier, and the
 * lollipop on the top is hers: its stars, a lollipop into the stock of finds (an ingredient of the cauldron) and the
 * world's point `potion` (src/game/potion-place.ts does the flag, the cat's word without the potion, the save).
 * Only while the places are on (WORLD_POTIONS, src/game/cauldron.ts, read every frame): off - no lollipop drawn and no
 * high jump (the tiers' tops are out of her reach then), the Sweet Land as it was.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { WORLD_POTIONS } from '../../game/cauldron';
import type { Game } from '../../game/context';
import { createGlance } from '../../game/potion-glance';
import { createPotionPlace, type PotionPlace } from '../../game/potion-place';
import type { WorldScope } from '../../game/scope';
import { addToStash } from '../../game/stash';
import { CAKE, SHRINE } from './layout';
import { colliders, height, jump, tops } from './terrain';

/** Her jump times this with the potion acting by the cake: about 3.9 m high, over a tier's 3 m. */
export const LIGHT_JUMP = 1.8;
/** m: by the cake, within this of its middle, the jump is light (and the cat tells of the potion there). */
export const CAKE_NEAR = CAKE.tiers[0].r + 6;
/** m: the lollipop is drawn within this of the cake's middle (the views from far off keep their draw calls). */
const SHOW_R = 40;

/** The tiers' tops (their heights over the ground at the cake's middle) and the lollipop's place on the top one. */
export function cakeTops() {
  const base = height(CAKE.x, CAKE.z);
  let y = base;
  const tiers = CAKE.tiers.map((t) => ({ r: t.r, top: (y += t.h) }));
  // the lollipop on the top tier, on the side of the shrine (where she comes from), off the candle
  const dx = SHRINE.x - CAKE.x, dz = SHRINE.z - CAKE.z, d = Math.hypot(dx, dz) || 1, out = CAKE.tiers[2].r - 1.1;
  return { base, tiers, lolly: { x: CAKE.x + (dx / d) * out, z: CAKE.z + (dz / d) * out, y: tiers[2].top } };
}

/** The lollipop: a stick and a swirled disc, pink and white, coloured by vertex (one draw call). */
function lollipopGeometry(): THREE.BufferGeometry {
  const coloured = (geo: THREE.BufferGeometry, hex: string) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const parts = [
    coloured(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6).translate(0, 0.65, 0), '#fffaf2'),
    coloured(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 18).rotateX(Math.PI / 2).translate(0, 1.75, 0), '#ff6fa3'),
    ...[0.42, 0.24].map((r, i) => coloured(new THREE.TorusGeometry(r, 0.07, 4, 16).translate(0, 1.75, 0.09), i ? '#ffd1e3' : '#fffaf2')),
    ...[0.42, 0.24].map((r, i) => coloured(new THREE.TorusGeometry(r, 0.07, 4, 16).translate(0, 1.75, -0.09), i ? '#ffd1e3' : '#fffaf2')),
  ];
  return mergeGeometries(parts.map((p) => { for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'color'].includes(k)) p.deleteAttribute(k); return p; }))!;
}

/** Where she stands at its foot (the walkthrough's item, src/game/potion-item.ts): before the cake on the lollipop's side. */
export function cakeFoot() {
  const l = cakeTops().lolly, dx = l.x - CAKE.x, dz = l.z - CAKE.z, d = Math.hypot(dx, dz) || 1, out = CAKE.tiers[0].r + 1.6;
  return { x: CAKE.x + (dx / d) * out + 1.5, z: CAKE.z + (dz / d) * out };
}

export interface SweetPotion {
  readonly place: PotionPlace;
  update(dt: number, time: number, canMove: boolean): void;
}

export function createSweetPotion(g: Game, scope: WorldScope): SweetPotion {
  const c = cakeTops(), hp = g.hero.root.position;
  // the tiers she stands on, each a wall to the one over it; out of her reach without the potion
  c.tiers.forEach((t, i) => {
    tops.push({ x: CAKE.x, z: CAKE.z, w: 0, d: 0, r: t.r, top: t.top });
    if (i > 0) colliders.push({ x: CAKE.x, z: CAKE.z, r: t.r + 0.3, under: t.top });
  });
  // the candle on the top: a wall up there (the cake's collider stops her at its foot)
  colliders.push({ x: CAKE.x, z: CAKE.z, r: CAKE.candleR + 0.3 });
  const at = new THREE.Vector3(c.lolly.x, c.lolly.y, c.lolly.z);
  const geo = lollipopGeometry(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, emissive: '#ff9ec4', emissiveIntensity: 0.25 });
  const lolly = new THREE.Mesh(geo, mat);
  lolly.name = 'potion-lollipop'; lolly.castShadow = false;
  lolly.position.copy(at);
  lolly.visible = false;
  g.scene.add(lolly);
  scope.own(() => { jump.scale = 1; lolly.removeFromParent(); geo.dispose(); mat.dispose(); });
  const place = createPotionPlace(g, {
    potion: 'light', at, r: 1.4, high: 1, hint: CAKE_NEAR,
    open: () => {
      lolly.visible = false;
      sfx('good');
      g.sparks.burst(at.clone().setY(at.y + 1.7), '#ffc4dc', 30, 3);
      addToStash(g.save, 'lollipop');
      g.addStars(5, g.above(at, 1.2));
    },
  });
  // the first time a visit at its foot, the camera looks up at it (src/game/potion-glance.ts)
  const glance = createGlance(g, place, at.clone().setY(at.y + 4));
  return {
    place,
    update(dt, time, canMove) {
      jump.scale = place.acting() && place.around() ? LIGHT_JUMP : 1;
      lolly.visible = WORLD_POTIONS.on && !place.taken() && Math.hypot(hp.x - CAKE.x, hp.z - CAKE.z) < SHOW_R;
      if (lolly.visible) { lolly.rotation.y = time * 0.8; lolly.position.y = at.y + Math.sin(time * 2) * 0.05; }
      glance(dt);
      place.update(dt, canMove);
    },
  };
}
