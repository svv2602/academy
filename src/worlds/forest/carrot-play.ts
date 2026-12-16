/**
 * The frame of the forest's carrot (./carrot.ts): the patch with two tufts of leaves beside it, the carrot growing and
 * the rabbit's visit (src/game/build/guest-run.ts). She keeps her controls and the camera stays: nothing here takes them.
 * The patch is cleared earth in every season - no snow on it, nor on the carrot and the rabbit (`snowK` 0).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { createGuestVisit } from '../../game/build/guest-run';
import { MOUTH, makeGuest } from '../../game/build/guests';
import { leafOf, plantGeometry, plantShape, type Stage } from '../../game/build/plants';
import type { Game } from '../../game/context';
import { heroActs, perform } from '../../game/hero-acts';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { CARROT_AT, CARROT_FROM, CARROT_R, COME_AFTER, GROW_S, RESET_D, SEEN_D } from './carrot';

/** m: the rabbit's speed, its ring round her and the s of it; its ring is kept while she is within NEAR of the patch. */
const SPEED = 2, RING = 1.1, ROUND_S = 2.4, NEAR = 6;
const PLANT_SIZE = 1.5;
/** s she plants at most: the pose never holds her longer. */
const POSE_S = 1;

export interface CarrotHost {
  readonly g: Game;
  readonly ground: (x: number, z: number) => number;
  /** She flies (the leaf): the patch is not drawn and has no button. */
  readonly hidden: () => boolean;
}

const tint = (geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry => {
  const out = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = out.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(a, 3)); out.deleteAttribute('uv');
  return out;
};

/** A round of dug earth with a darker rim of clods, and two tufts of carrot leaves beside it: one mesh. */
function patchGeometry(): THREE.BufferGeometry {
  const parts = [tint(new THREE.CylinderGeometry(0.72, 0.82, 0.1, 14).translate(0, 0.05, 0), '#8a5a3a')];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    parts.push(tint(new THREE.IcosahedronGeometry(0.12, 0).scale(1, 0.6, 1).translate(Math.cos(a) * 0.74, 0.07, Math.sin(a) * 0.74), '#6b4329'));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(tint(new THREE.ConeGeometry(0.035, 0.3, 4).translate(0, 0.15, 0).rotateX(0.5).rotateY(a).translate(s * 1.05, 0, 0.1 * s), '#4fae54'));
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

export function createCarrot({ g, ground, hidden }: CarrotHost, scope: WorldScope) {
  const at = new THREE.Vector3(CARROT_AT.x, ground(CARROT_AT.x, CARROT_AT.z), CARROT_AT.z);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const patch = new THREE.Mesh(patchGeometry(), material);
  patch.name = 'forest-carrot-patch'; patch.position.copy(at); patch.receiveShadow = true;
  const shapes = ([0, 1, 2] as Stage[]).map((s) => plantGeometry(plantShape('carrot', s)));
  // the sprout and the bush are white-green, tinted by the leaf's colour; the ripe carrot has its own
  const greens = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const plant = new THREE.Mesh(shapes[0], greens);
  plant.name = 'forest-carrot'; plant.position.copy(at); plant.visible = false;
  // a half larger than a bed's of the glade: seen from the camera over one patch alone
  plant.scale.setScalar(PLANT_SIZE); plant.position.y -= 0.1 * (PLANT_SIZE - 1);
  const rabbit = makeGuest('rabbit');
  for (const o of [patch, plant]) o.userData.snowK = 0;
  rabbit.root.traverse((o) => { o.userData.snowK = 0; });
  g.scene.add(patch, plant, rabbit.root);

  /** null - the patch is empty; else s since she planted. */
  let age: number | null = null, stage: Stage | null = null;
  // where the rabbit stops: its nose over the patch, set as it sets off (`beside`)
  const eat = { x: at.x, z: at.z }, back = MOUTH.rabbit[2] + 0.35;
  /** To the side of the line from her to the patch, the side it comes from: she never hides it from the camera behind her. */
  const beside = (p: { x: number; z: number }) => {
    const hx = p.x - at.x, hz = p.z - at.z, d = Math.hypot(hx, hz) || 1;
    const s = -hz * (CARROT_FROM.x - at.x) + hx * (CARROT_FROM.z - at.z) < 0 ? -1 : 1;
    eat.x = at.x - (hz / d) * back * s; eat.z = at.z + (hx / d) * back * s;
  };
  const visit = createGuestVisit(rabbit, { from: CARROT_FROM, at: eat, ground, speed: SPEED, ring: RING, roundS: ROUND_S, near: NEAR }, {
    eaten: () => { plant.visible = false; stage = null; sfx('pop'); g.sparks.burst(at.clone().setY(at.y + 0.3), '#ffb35c', 14, 1.4); },
    glad: () => { sfx('good'); g.sparks.burst(rabbit.root.position.clone().setY(rabbit.root.position.y + 0.5), '#ffd1ec', 22, 2.2); },
    gone: () => { age = null; },
  });

  const show = (s: Stage) => {
    stage = s; plant.geometry = shapes[s]; plant.visible = true;
    greens.color.copy(s < 2 ? leafOf('carrot') : new THREE.Color('#ffffff'));
  };
  const reset = () => { age = null; stage = null; plant.visible = false; visit.stop(); };
  function sow(): boolean {
    if (age !== null || hidden()) return false;
    age = 0; show(0);
    g.sparks.burst(at.clone().setY(at.y + 0.3), '#c9ee7c', 12, 1.4);
    sfx('pop');
    perform(['Plant'], at);
    return true;
  }

  function update(dt: number) {
    const p = g.hero.root.position, far = Math.hypot(p.x - at.x, p.z - at.z);
    if (age !== null && (far > RESET_D || g.busy)) reset();
    if (age !== null) {
      if (age < POSE_S && age + dt >= POSE_S && heroActs.now?.acting) heroActs.now.stop();
      age += dt;
      const s = Math.min(2, Math.floor(age / GROW_S)) as Stage;
      if (stage !== null && s !== stage) { show(s); g.sparks.burst(at.clone().setY(at.y + 0.35), '#c9ee7c', 8, 1); }
      if (visit.phase === 'gone' && stage === 2 && age >= GROW_S * 2 + COME_AFTER) { beside(p); visit.start(); }
      visit.update(dt, p);
    }
    const seen = !hidden() && far < SEEN_D;
    patch.visible = seen;
    plant.visible = seen && stage !== null;
    rabbit.root.visible = seen && visit.phase !== 'gone';
  }

  const spot: Spot = { pos: at, r: CARROT_R, label: 'forest_carrot_sow', on: () => age === null && !hidden(), run: () => { sow(); } };
  scope.own(() => {
    for (const o of [patch, plant]) o.removeFromParent();
    patch.geometry.dispose(); shapes.forEach((s) => s.dispose()); material.dispose(); greens.dispose(); rabbit.dispose();
  });

  return {
    spots: [spot],
    update,
    debug: {
      at: { x: at.x, z: at.z },
      sow,
      state: () => ({ age, stage, rabbit: visit.phase, shown: patch.visible }),
      /** The walkthrough's lever: `s` seconds of game time at once (a slow machine draws them one by one for minutes). */
      skip: (s: number) => { for (let left = s; left > 0; left -= 0.1) update(Math.min(0.1, left)); },
    },
  };
}
