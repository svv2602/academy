/**
 * The place of the sky's potion (part C2b of the cauldron, idea/proposal/cauldron-role-2026-11-28 §2): a little islet
 * off the stargazer's island (layout.ts POTION_NOOK), a rainbow star on it. Seen from the island's edge across the
 * clouds; with the potion of clouds acting, there a path of cloud puffs is laid to it (layout.ts POTION_WAY) - ground
 * while the potion acts or while she is on it (./terrain.ts `potionPath`), so she is never left out there. The star is
 * hers: its stars, a cloudlet into the stock of finds (an ingredient of the cauldron) and the world's point `potion`
 * (src/game/potion-place.ts does the flag, the cat's word without the potion, the save).
 * Only while the places are on (WORLD_POTIONS, src/game/cauldron.ts, read every frame): off - no islet, no path, the
 * sky as it was. Its meshes are drawn only within SHOW_R of the islet: the sky's heaviest views (the castle's to the
 * dragon and the windmills) are far from it.
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { WORLD_POTIONS } from '../../game/cauldron';
import type { Game } from '../../game/context';
import { createGlance } from '../../game/potion-glance';
import { createPotionPlace, type PotionPlace } from '../../game/potion-place';
import type { WorldScope } from '../../game/scope';
import { addToStash } from '../../game/stash';
import { ISLANDS, POTION_NOOK, POTION_WAY } from './layout';
import { paint, paintMaterial } from './landmarks';
import { nookParts, puff, starGeometry } from './secrets';
import { nookWayY, onPotionNook, potionPath, potionWayAlong } from './terrain';

/** m: the islet and its path are drawn within this of the islet. */
const SHOW_R = 60;
/** m: from the islet, within this - the stargazer's island's side toward it - the path is laid (and the cat tells of the potion there). */
export const PATH_NEAR = 17;
/** s: the puffs of the path come one after another this fast, from the island out. */
const LAY_S = 1.2;

/** The path's puffs: their places along the way, from the island's edge to the islet's. */
export function pathPuffs(): THREE.Vector3[] {
  const w = POTION_WAY, len = Math.hypot(w.to.x - w.from.x, w.to.z - w.from.z), ux = (w.to.x - w.from.x) / len, uz = (w.to.z - w.from.z) / len;
  const out: THREE.Vector3[] = [];
  for (let t = w.from.r - 1.5; t <= len - w.to.r + 0.5; t += 1.1) {
    for (const side of [-0.6, 0.6]) {
      const x = w.from.x + ux * t - uz * side, z = w.from.z + uz * t + ux * side;
      out.push(new THREE.Vector3(x, nookWayY(w, t) - 0.25, z));
    }
  }
  return out;
}

/** Where she stands at its foot (the walkthrough's item, src/game/potion-item.ts): on the stargazer's island, at its edge toward the islet. */
export function pathFoot() {
  const w = POTION_WAY, len = Math.hypot(w.to.x - w.from.x, w.to.z - w.from.z), t = w.from.r - 2.4;
  return { x: w.from.x + ((w.to.x - w.from.x) / len) * t, z: w.from.z + ((w.to.z - w.from.z) / len) * t };
}

export interface SkyPotion {
  readonly place: PotionPlace;
  update(dt: number, time: number, canMove: boolean): void;
}

export function createSkyPotion(g: Game, scope: WorldScope): SkyPotion {
  const hp = g.hero.root.position, n = POTION_NOOK;
  const toIsland = { x: n.x + (ISLANDS.observatory.x - n.x) / Math.hypot(ISLANDS.observatory.x - n.x, ISLANDS.observatory.z - n.z) * n.r, z: n.z + (ISLANDS.observatory.z - n.z) / Math.hypot(ISLANDS.observatory.x - n.x, ISLANDS.observatory.z - n.z) * n.r };
  // the islet: one mesh, as the secrets' nooks are (its rail open toward the island)
  const isletGeo = paint(nookParts(n, '#e2ecff', toIsland)), mat = paintMaterial();
  const islet = new THREE.Mesh(isletGeo, mat);
  islet.name = 'potion-islet'; islet.castShadow = false; islet.receiveShadow = true; islet.visible = false;
  // the rainbow star on it: the goal seen from the island
  const starGeo = starGeometry(), star = new THREE.Mesh(starGeo, mat);
  star.name = 'potion-star'; star.castShadow = false; star.scale.setScalar(1.6); star.visible = false;
  const at = new THREE.Vector3(n.x, n.top, n.z);
  star.position.copy(at);
  // the path: white puffs, instanced (one draw call), grown one after another while it is laid
  const spots = pathPuffs(), puffGeo = puff(0.55, 0, 0, 0, 1.5, 0.7, 1.3), puffMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#dfe9ff', emissiveIntensity: 0.25 });
  const path = new THREE.InstancedMesh(puffGeo, puffMat, spots.length);
  path.name = 'potion-path'; path.castShadow = false; path.visible = false;
  g.scene.add(islet, star, path);
  scope.own(() => {
    potionPath.open = false;
    for (const o of [islet, star, path]) o.removeFromParent();
    for (const x of [isletGeo, starGeo, puffGeo, mat, puffMat]) x.dispose();
  });
  const place = createPotionPlace(g, {
    potion: 'cloud', at, r: 1.6, hint: PATH_NEAR,
    open: () => {
      star.visible = false;
      sfx('good');
      g.sparks.burst(at.clone().setY(at.y + 1.4), '#fff0fa', 30, 3);
      addToStash(g.save, 'cloudlet');
      g.addStars(5, g.above(at, 1.2));
    },
  });
  // the first time a visit at its foot, the camera looks up at it (src/game/potion-glance.ts)
  const glance = createGlance(g, place, at.clone().setY(at.y + 1));
  let laid = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  return {
    place,
    update(dt, time, canMove) {
      const on = WORLD_POTIONS.on, near = Math.hypot(hp.x - n.x, hp.z - n.z) < SHOW_R;
      // out on it: on the islet, or on the path past the island's edge (the way's line starts at the island's middle)
      const along = potionWayAlong(hp.x, hp.z), onIt = onPotionNook(hp.x, hp.z) || (along !== null && along > ISLANDS.observatory.r - 0.5);
      // laid while the potion acts by the island, kept while she is out on it
      potionPath.open = on && ((place.acting() && place.around()) || (potionPath.open && onIt));
      islet.visible = on && near;
      star.visible = on && near && !place.taken();
      if (star.visible) { star.rotation.y = time * 0.9; star.position.y = at.y + 0.2 + Math.sin(time * 2) * 0.08; }
      laid = potionPath.open ? Math.min(LAY_S, laid + dt) : Math.max(0, laid - dt * 2);
      path.visible = on && near && laid > 0;
      if (path.visible) {
        spots.forEach((p, i) => {
          const k = THREE.MathUtils.clamp((laid / LAY_S) * spots.length - i / 2, 0, 1);
          q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, i * 1.7);
          s.setScalar(Math.max(1e-3, k * (1 + Math.sin(time * 1.5 + i) * 0.05)));
          path.setMatrixAt(i, m4.compose(p, q, s));
        });
        path.instanceMatrix.needsUpdate = true;
      }
      glance(dt);
      place.update(dt, canMove);
    },
  };
}
