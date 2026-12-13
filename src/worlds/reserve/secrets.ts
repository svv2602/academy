import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { uNight } from '../../game/daytime';
import { perform } from '../../game/hero-acts';
import { shapeGeometry } from '../../game/pet-shape';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { type Key, type SpokenKey } from '../../ui/strings';
import type { Aurora } from './aurora';
import { HOUSE, LANDS, type Place } from './layout';
import { Batch } from './look/batch';

/**
 * The secrets of «Заповідник» (PLAY-07; docs/worlds/world-6.md «Секреты»), as the Sky Islands' (src/worlds/sky/secrets.ts):
 * optional, not needed by the story, each found once - its flag in the world's part of the save (the names of
 * WorldDef.secrets and of the items of the world description), its stars the first time (the chest 5, the others 3);
 * coming back plays it again and gives nothing. Shapes only, no file. The cat's word on a find is a subtitle until the
 * world's voice brings it spoken (reserve_secret_*).
 *
 * - reserve_chest: the chest at a burrow in the far side of the steppe's mound: opened, 5 stars - the world's chest
 *   (PLAY-08).
 * - aurora: she stands still a while at the far edge of the polar land's ice: the northern lights flare up over it
 *   (./aurora.ts) and three seal pups peek out of the ice holes by her. Any time of day: the walkthrough plays it.
 * - nest_cam: a second trail camera on a post by the storks' nest on the shore: she stands by it a moment and its
 *   picture rises over it - the nest with three chicks. The plan said «on one picture of the trail camera»: the camera
 *   of the yard is the child's own deed, played on days, and no walkthrough reaches it by itself - this one stands by
 *   the nest (the lead hears of it with the claim).
 * - oasis_mirage: touching the big dune of the desert: the keeper's house shimmers in the air over the sand for a
 *   while, every time - no grading.
 *
 * The lights hang on from the floe the way she comes from the yard (./aurora.ts AURORA_AT): the camera behind her looks
 * at them. The mirage hangs aside: the camera turns to it for a few seconds (`g.cam.focus`, let go when it is over or
 * she is busy) and comes back to her.
 *
 * Draw calls: the props (the burrow and the chest's body, the nest on its pole, the camera, the ice holes) one mesh; the
 * chest's lid, the seals (while they peek), the picture (while it shows) and the mirage (while it shows) one each.
 */
export const CHEST_FLAG = 'reserve_chest', AURORA_FLAG = 'aurora', NEST_FLAG = 'nest_cam', MIRAGE_FLAG = 'oasis_mirage';
export const RESERVE_SECRETS = [CHEST_FLAG, AURORA_FLAG, NEST_FLAG, MIRAGE_FLAG] as const;
export type ReserveSecret = (typeof RESERVE_SECRETS)[number];
/** How each is done (WorldItem.how): the chest and the dune by the action button, the floe and the camera by walking. */
export const SECRET_HOW: Record<ReserveSecret, 'act' | 'walk'> = { reserve_chest: 'act', aurora: 'walk', nest_cam: 'walk', oasis_mirage: 'act' };
/** The cat's word when a secret is found (docs/worlds/world-6-lines.md). */
export const SECRET_LINE = { reserve_chest: 'reserve_secret_chest', aurora: 'reserve_secret_aurora', nest_cam: 'reserve_secret_nest', oasis_mirage: 'reserve_secret_mirage' } as const satisfies Record<ReserveSecret, Key & SpokenKey>;

/** The mound of the steppe (./scenery.ts): its middle and radius. The burrow is in its far (north) side. */
export const MOUND = { x: LANDS.steppe.x - 2, z: LANDS.steppe.z - 8, r: 4 } as const;
/** The chest before the burrow, its front to the north; she opens it from there. */
export const CHEST: Place = { x: MOUND.x, z: MOUND.z - MOUND.r - 0.6 };
export const CHEST_FRONT: Place = { x: CHEST.x, z: CHEST.z - 1.3 };
/** The far edge of the ice: she stands still here; the ice holes round it, where the seal pups peek. */
export const FLOE: Place = { x: LANDS.polar.x + 4, z: LANDS.polar.z + 11 };
export const HOLES: readonly Place[] = [{ x: FLOE.x - 2.2, z: FLOE.z + 0.8 }, { x: FLOE.x + 2, z: FLOE.z + 1.4 }, { x: FLOE.x + 0.2, z: FLOE.z + 2.6 }];
/** The storks' nest on its pole, the camera by it, where she stands to look. */
export const NEST: Place = { x: LANDS.shore.x + 3, z: LANDS.shore.z + 11 };
export const NEST_CAM: Place = { x: NEST.x - 1.6, z: NEST.z - 1 };
export const NEST_STAND: Place = { x: NEST_CAM.x - 0.6, z: NEST_CAM.z - 1.4 };
/** The big dune of the desert (./scenery.ts, the first of its four), and where she touches it from. */
export const DUNE: Place = { x: LANDS.desert.x + 5, z: LANDS.desert.z - 6 };
export const DUNE_FRONT: Place = { x: DUNE.x - 1.2, z: DUNE.z + 2.6 };
/** Where the mirage of the house hangs: over the sand east of the dune. */
export const MIRAGE_AT: Place = { x: DUNE.x + 8, z: DUNE.z + 5 };
/** s she stands still at the floe for the lights; at the camera for its picture. m of the stand. */
export const FLOE_WAIT = 2.5, CAM_WAIT = 1, STAND_R = 1.8;
/** s the lights stay bright and the pups out; the picture; the mirage. */
export const AURORA_S = 9, PHOTO_S = 6, MIRAGE_S = 7;
/** s the camera stays turned to the lights or the mirage. */
const LOOK_S = 4;

export interface ReserveSecrets {
  readonly spots: readonly Spot[];
  /** Where each is found: the items of the world description (./index.ts). */
  readonly at: Readonly<Record<ReserveSecret, Place>>;
  /** The secrets not found yet, where they are (the glow potion twinkles them). */
  glimmer(): THREE.Vector3[];
  /** Whether a secret is going on now (the lights, the picture, the mirage). */
  active(id: ReserveSecret): boolean;
  update(dt: number, time: number, canMove: boolean): void;
  /** The lights flare up a while with no find (the finale). */
  flare(): void;
  readonly debug: { state(): { found: ReserveSecret[]; aurora: number; pups: boolean; photo: boolean; mirage: boolean; lid: number } };
}

export function createReserveSecrets(g: Game, scope: WorldScope, aurora: Aurora): ReserveSecrets {
  const { scene, ws, hero, groundY } = g;
  const found = (flag: ReserveSecret) => ws.flags[flag] === true;
  // literal numbers, so that src/game/no-penalties.test.ts reads them as positive (LEARN-14)
  const give = (flag: ReserveSecret, chest: boolean, at: THREE.Vector3) => {
    ws.flags[flag] = true;
    g.addStars(chest ? 5 : 3, g.above(at, 1.2));
    g.persist();
    g.cat.once('Yes', 'Idle');
    void g.speech.line(SECRET_LINE[flag], 'story', 5000, '🐱');   // the cat's word of it, in the world's voice
  };
  const hp = hero.root.position;
  const here = (p: Place, r: number) => Math.hypot(hp.x - p.x, hp.z - p.z) < r;
  const v3 = (p: Place, y = 0) => new THREE.Vector3(p.x, groundY(p.x, p.z) + y, p.z);
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { owned.push(x); return x; };
  const meshes: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T, name: string) => { o.name = name; o.castShadow = false; meshes.push(o); scene.add(o); return o; };
  scope.own(() => { for (const m of meshes) m.removeFromParent(); for (const x of owned) x.dispose(); });
  const painted = () => own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));

  // ---------- the props: one mesh ----------
  const b = new Batch();
  // the burrow: a dark hole in the mound's far side, a heap of earth round it; the chest's body in front of it
  b.add(new THREE.CircleGeometry(0.6, 12), '#2e2418', MOUND.x, 0.55, MOUND.z - 3.9, Math.PI);
  b.add(new THREE.TorusGeometry(0.62, 0.14, 4, 12, Math.PI).translate(0, 0.55, 0), '#8f7a45', MOUND.x, 0, MOUND.z - 3.92, Math.PI);
  b.add(new THREE.BoxGeometry(0.9, 0.5, 0.6).translate(0, 0.25, 0), '#9a6a3a', CHEST.x, 0, CHEST.z);
  b.add(new THREE.BoxGeometry(0.94, 0.08, 0.64), '#d9a640', CHEST.x, 0.3, CHEST.z);
  // the ice holes (dark water rings)
  for (const h of HOLES) { b.add(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 12), '#bfe2f2', h.x, 0.02, h.z); b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 12), '#2f6f93', h.x, 0.03, h.z); }
  // the nest on its pole, the camera on its post
  b.add(new THREE.CylinderGeometry(0.1, 0.12, 3, 6).translate(0, 1.5, 0), '#8a6440', NEST.x, 0, NEST.z);
  b.add(new THREE.TorusGeometry(0.6, 0.22, 5, 10).rotateX(Math.PI / 2), '#7a5a36', NEST.x, 3.05, NEST.z);
  b.add(new THREE.SphereGeometry(0.28, 8, 6).scale(1, 0.8, 1.4), '#f4f4f0', NEST.x, 3.35, NEST.z);
  b.add(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6).translate(0, 0.55, 0), '#7a5236', NEST_CAM.x, 0, NEST_CAM.z);
  b.add(new THREE.BoxGeometry(0.32, 0.4, 0.24).translate(0, 1.25, 0), '#4c6b3c', NEST_CAM.x, 0, NEST_CAM.z);
  const props = add(new THREE.Mesh(own(b.geometry()), painted()), 'reserve-secret-props');
  props.receiveShadow = true;

  // ---------- the chest ----------
  const lid = new THREE.Mesh(own(new THREE.BoxGeometry(0.94, 0.12, 0.64).translate(0, 0.06, 0.32)), own(new THREE.MeshStandardMaterial({ color: '#b07a44', roughness: 0.7, flatShading: true })));
  const hinge = add(new THREE.Group(), 'reserve-chest');
  hinge.position.set(CHEST.x, groundY(CHEST.x, CHEST.z) + 0.5, CHEST.z + 0.32);
  hinge.rotation.y = Math.PI;
  hinge.add(lid);
  let lidT = found(CHEST_FLAG) ? 1 : -1;
  const chestAt = v3(CHEST);
  const openChest = () => {
    if (found(CHEST_FLAG)) return;
    lidT = 0;
    sfx('good');
    g.sparks.burst(chestAt.clone().setY(chestAt.y + 0.8), '#ffd166', 30, 2.5);
    give(CHEST_FLAG, true, chestAt);
  };

  // ---------- the lights and the seal pups ----------
  const pupGeo = shapeGeometry('seal', 0.4);
  const pupParts = HOLES.map((h, i) => pupGeo!.clone().rotateY(Math.PI + (i - 1) * 0.5).translate(h.x, 0, h.z));
  const pups = add(new THREE.Mesh(own(mergePlain(pupParts)), painted()), 'reserve-pups');
  pupParts.forEach((p) => p.dispose()); pupGeo?.dispose();
  pups.visible = false;
  // the lights flared: by the floe (the secret going on) or by the finale (no secret)
  let byFloe = false;
  let still = 0, lightsT = -1, wasAt: THREE.Vector3 | null = null;
  const floeAt = v3(FLOE);

  // ---------- the picture of the nest ----------
  const pb = new Batch();
  pb.add(new THREE.BoxGeometry(1.5, 1.1, 0.05), '#fdfaf0', 0, 0, 0);
  pb.add(new THREE.BoxGeometry(1.3, 0.9, 0.06), '#bfe3f7', 0, 0, 0);
  pb.add(new THREE.TorusGeometry(0.32, 0.1, 4, 10).scale(1, 0.45, 1), '#7a5a36', 0, -0.2, 0.05);
  for (const x of [-0.16, 0, 0.16]) pb.add(new THREE.SphereGeometry(0.09, 6, 4), '#fff6d8', x, -0.08, 0.08);
  for (const x of [-0.16, 0, 0.16]) pb.add(new THREE.ConeGeometry(0.025, 0.07, 4).rotateX(Math.PI / 2), '#f29b38', x, -0.06, 0.18);
  pb.add(new THREE.SphereGeometry(0.16, 6, 4).scale(1.4, 1, 0.7), '#ffffff', 0.32, 0.12, 0.06);
  const photo = add(new THREE.Mesh(own(pb.geometry()), own(new THREE.MeshBasicMaterial({ vertexColors: true }))), 'reserve-nest-photo');
  photo.visible = false;
  const camAt = v3(NEST_CAM);
  let looked = 0, photoT = -1, lookedHere = false;

  // ---------- the mirage ----------
  const house = new THREE.BoxGeometry(HOUSE.w, HOUSE.h, HOUSE.d).translate(0, HOUSE.h / 2, 0);
  const roof = new THREE.ConeGeometry(HOUSE.w * 0.75, 2, 4).rotateY(Math.PI / 4).scale(1, 1, HOUSE.d / HOUSE.w).translate(0, HOUSE.h + 1, 0);
  const mg = new Batch(); mg.add(house, '#e8d9c0', 0, 0, 0); mg.add(roof, '#d9b48a', 0, 0, 0);
  house.dispose(); roof.dispose();
  const mirageMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
  const mirage = add(new THREE.Mesh(own(mg.geometry()), mirageMat), 'reserve-mirage');
  mirage.position.set(MIRAGE_AT.x, groundY(MIRAGE_AT.x, MIRAGE_AT.z) + 1.2, MIRAGE_AT.z);
  mirage.rotation.y = -Math.PI / 2;
  mirage.visible = false;
  let mirageT = -1;
  // the camera turned to the lights or the mirage a while; let go when its time is up, or another took it
  let looking: THREE.Vector3 | null = null, lookLeft = 0;
  const lookAt = (p: THREE.Vector3) => { if (g.busy) return; looking = p; lookLeft = LOOK_S; g.cam.focus = p; };
  const mirageLook = new THREE.Vector3(MIRAGE_AT.x, 2.6, MIRAGE_AT.z);
  const showMirage = () => {
    if (mirageT >= 0) return;
    mirageT = 0;
    sfx('chime');
    lookAt(mirageLook);
    if (!found(MIRAGE_FLAG)) give(MIRAGE_FLAG, false, v3(DUNE_FRONT));
  };

  const spots: Spot[] = [
    { pos: v3(CHEST_FRONT), r: 2, label: 'open', on: () => !found(CHEST_FLAG), run: () => { openChest(); perform(['OpenChest'], chestAt); } },
    { pos: v3(DUNE_FRONT), r: 2.4, label: 'reserve_dune', on: () => mirageT < 0, run: showMirage },
  ];
  const at: Record<ReserveSecret, Place> = { reserve_chest: { ...CHEST_FRONT }, aurora: { ...FLOE }, nest_cam: { ...NEST_STAND }, oasis_mirage: { ...DUNE_FRONT } };
  return {
    spots,
    at,
    glimmer: () => RESERVE_SECRETS.filter((s) => !found(s)).map((s) => v3(at[s], 0.6)),
    active: (id) => (id === AURORA_FLAG ? lightsT >= 0 && byFloe : id === NEST_FLAG ? photoT >= 0 : id === MIRAGE_FLAG ? mirageT >= 0 : false),
    flare() { lightsT = 0; byFloe = false; },
    update(dt, time, canMove) {
      // the chest's lid opens once, and stays open
      if (lidT >= 0 && lidT < 1) lidT = Math.min(1, lidT + dt / 0.6);
      lid.rotation.x = -Math.max(0, lidT) * 1.9;

      // the floe: standing still there a while - the lights flare and the pups peek out; again once she has left
      const atFloe = here(FLOE, STAND_R);
      if (!atFloe) { still = 0; wasAt = null; }
      else if (lightsT < 0 && canMove) {
        const moved = wasAt ? Math.hypot(hp.x - wasAt.x, hp.z - wasAt.z) : 0;
        wasAt = (wasAt ?? new THREE.Vector3()).copy(hp);
        still = moved < 0.03 ? still + dt : 0;
        if (still >= FLOE_WAIT) {
          lightsT = 0; byFloe = true; still = -1e9;    // not again until she leaves
          sfx('chime');
          g.sparks.burst(floeAt.clone().setY(floeAt.y + 1.5), '#9af2c8', 24, 3);
          if (!found(AURORA_FLAG)) give(AURORA_FLAG, false, floeAt);
        }
      }
      if (lightsT >= 0) {
        lightsT += dt;
        if (lightsT > AURORA_S) { lightsT = -1; byFloe = false; }
      }
      // after the finale faint by day, bright at night (the hour's own night, src/game/daytime.ts)
      aurora.set(lightsT >= 0 ? 1 : ws.final ? 0.25 + 0.6 * uNight.value : 0);
      pups.visible = lightsT >= 0;
      if (pups.visible) pups.position.y = -0.25 + Math.min(1, lightsT * 2, (AURORA_S - lightsT) * 2) * 0.25;

      // the camera by the nest: a moment by it - its picture rises over it; again once she has left
      const atCam = here(NEST_STAND, STAND_R);
      if (!atCam) { looked = 0; lookedHere = false; }
      else if (photoT < 0 && !lookedHere && canMove && (looked += dt) >= CAM_WAIT) {
        photoT = 0; lookedHere = true;
        sfx('pop');
        if (!found(NEST_FLAG)) give(NEST_FLAG, false, camAt);
      }
      if (photoT >= 0) {
        photoT += dt;
        const k = Math.min(1, photoT * 2, (PHOTO_S - photoT) * 2);
        photo.visible = photoT < PHOTO_S;
        photo.position.set(camAt.x, camAt.y + 1.8 + k * 0.5, camAt.z);
        photo.scale.setScalar(Math.max(0.01, k));
        photo.rotation.y = Math.atan2(hp.x - camAt.x, hp.z - camAt.z);
        if (photoT >= PHOTO_S) photoT = -1;
      }

      if (looking && ((lookLeft -= dt) <= 0 || g.busy || g.cam.focus !== looking)) {
        if (g.cam.focus === looking) g.cam.focus = null;
        looking = null;
      }

      // the mirage: comes, shimmers, melts away
      if (mirageT >= 0) {
        mirageT += dt;
        const k = Math.min(1, mirageT, (MIRAGE_S - mirageT));
        mirage.visible = mirageT < MIRAGE_S;
        mirageMat.opacity = Math.max(0, k) * (0.45 + Math.sin(time * 5) * 0.08);
        mirage.scale.set(1 + Math.sin(time * 3) * 0.02, 1 + Math.sin(time * 4.3) * 0.04, 1);
        if (mirageT >= MIRAGE_S) mirageT = -1;
      }
    },
    debug: {
      state: () => ({ found: RESERVE_SECRETS.filter(found), aurora: aurora.level(), pups: pups.visible, photo: photo.visible, mirage: mirage.visible, lid: lidT }),
    },
  };
}

/** Geometries with position, normal and colour merged as they are. */
function mergePlain(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const names = ['position', 'normal', 'color'].filter((n) => flat.every((p) => p.attributes[n]));
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const size = flat[0].attributes[n].itemSize, total = flat.reduce((s, p) => s + p.attributes[n].count, 0), arr = new Float32Array(total * size);
    let o = 0;
    for (const p of flat) { arr.set(p.attributes[n].array as Float32Array, o); o += p.attributes[n].count * size; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  return out;
}
