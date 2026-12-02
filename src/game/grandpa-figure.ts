/**
 * The figures of Pip's grandpa and his airship (Season 2, step 3, WORLD-28): the grandpa is a rigged model of Pip's lazy
 * folder (public/models/pip/grandpa.glb, Meshy, CREDITS.md; ./pip-load.ts brings it with Pip's files), standing beside
 * Pip and turning to her as Pip does; the airship is the Sky Islands' CC0 hull (public/models/pip/airship.glb) as one
 * geometry of baked colours - one draw call - under a balloon of the colour she chose (`save.pip.balloon`, blue unless
 * she chose another: the customer's 4а of 2026-12-02), with four ropes.
 * Here only the figures; when they stand, come and go is ./grandpa.ts and the scenes that play them.
 */
import * as THREE from 'three';
import type { Rig } from '../core/assets';
import type { Save } from '../core/save';
import { BALLOONS, type Balloon } from '../s2/types';
import { Actor, shadowFromBody } from './actor';
import type { PipPlace } from './pip';
import type { Spot } from './player';

/** His model and height, m: a head taller than Pip (0.6), as the family's picture has them. */
export const GRANDPA_MODEL = 'pip/grandpa';
export const GRANDPA_HEIGHT = 0.76;
/** m within which he turns to her (as Pip and the residents do). */
export const GRANDPA_TURN = 7;
/** m of the spot of talk round him. */
export const GRANDPA_TALK = 2.4;
/** His clips (the rig of idea/proposal/season2-grandpa-rig-2026-12-02): what a scene may play. */
export const GRANDPA_CLIPS = ['Idle', 'Walk', 'Talk', 'Yes', 'Wave', 'Salute'] as const;
export type GrandpaClip = (typeof GRANDPA_CLIPS)[number];

/** The hull of the airship: its model and its height, m; the balloon over it. A little airship: two metres of hull. */
export const AIRSHIP_MODEL = 'pip/airship';
export const AIRSHIP = { hullH: 1.4, balloonR: 1.05, balloonY: 3.1, ropeX: 0.35, ropeZ: 0.7 } as const;
/** The colours of the balloon (BALLOONS): soft, like the rest of the game. */
export const BALLOON_COLOURS: Readonly<Record<Balloon, string>> = {
  blue: '#4f8fe8', red: '#e8524a', green: '#4fbf6a', yellow: '#f3cf45', purple: '#9a6ee0', pink: '#f08cc4',
};
/** The balloon's colour for `save`: hers, else blue. */
export const balloonOf = (save: Pick<Save, 'pip'>): Balloon => {
  const b = save.pip.balloon;
  return b && (BALLOONS as readonly string[]).includes(b) ? b : 'blue';
};

/**
 * The airship of `hull` (staticGeo of AIRSHIP_MODEL: one geometry, standing on y 0, centred) with the balloon of
 * `colour` and four ropes from the deck to it. A group standing on y 0, its bow +z as the model has it.
 */
export function buildAirship(hull: THREE.BufferGeometry, colour: Balloon): THREE.Group {
  const g = new THREE.Group();
  g.name = 'grandpa-airship';
  const ship = new THREE.Mesh(hull, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  ship.name = 'grandpa-airship-hull'; ship.castShadow = true;
  const { balloonR, balloonY, ropeX, ropeZ, hullH } = AIRSHIP;
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(balloonR, 14, 10).scale(1, 0.9, 1.3),
    new THREE.MeshStandardMaterial({ color: BALLOON_COLOURS[colour], roughness: 0.6 }));
  balloon.name = 'grandpa-airship-balloon'; balloon.position.y = balloonY; balloon.castShadow = true;
  const from = hullH * 0.55, to = balloonY - balloonR * 0.75, rope = to - from;
  const ropes = new THREE.Mesh(
    (() => {
      const parts = [[ropeX, ropeZ], [-ropeX, ropeZ], [ropeX, -ropeZ], [-ropeX, -ropeZ]].map(([x, z]) =>
        new THREE.CylinderGeometry(0.02, 0.02, rope, 4).translate(x, from + rope / 2, z));
      const geo = new THREE.BufferGeometry();
      const pos: number[] = [];
      for (const p of parts) { const n = p.index ? p.toNonIndexed() : p; pos.push(...(n.getAttribute('position').array as Float32Array)); }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      return geo;
    })(),
    new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 0.9 }));
  ropes.name = 'grandpa-airship-ropes';
  g.add(ship, balloon, ropes);
  return g;
}

/** The balloon's colour changed (she chose another in the book): the airship shows it at once. */
export function paintBalloon(airship: THREE.Group, colour: Balloon): void {
  const b = airship.getObjectByName('grandpa-airship-balloon') as THREE.Mesh | undefined;
  if (b) (b.material as THREE.MeshStandardMaterial).color.set(BALLOON_COLOURS[colour]);
}

export interface GrandpaFigure {
  readonly actor: Actor;
  readonly pos: THREE.Vector3;
  /** His spot of talk: the action button near him, a tap on his figure. */
  spot(run: () => void, done?: () => boolean): Spot;
  /** A clip once, back to Idle (a nod, a wave, his salute); a clip he has not - nothing. */
  once(clip: GrandpaClip): void;
  /** Every frame: he turns to her within GRANDPA_TURN m, else back to his heading; his clips go on. */
  update(dt: number, hero: THREE.Vector3): void;
  show(on: boolean): void;
  dispose(): void;
}

/** His figure at `place` on the ground `groundY`; `block` keeps her out of him (the world's ground.block). */
export function createGrandpa(scene: THREE.Object3D, rig: Rig, place: PipPlace, groundY: (x: number, z: number) => number,
  block?: (x: number, z: number, r: number) => void, shadow = true): GrandpaFigure {
  const actor = new Actor(rig);
  if (shadow) shadowFromBody(actor.root);
  else actor.root.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
  const pos = new THREE.Vector3(place.x, groundY(place.x, place.z), place.z);
  actor.root.position.copy(pos); actor.heading = place.heading; actor.root.rotation.y = place.heading;
  actor.root.name = 'grandpa';
  scene.add(actor.root);
  actor.play('Idle');
  block?.(place.x, place.z, 0.45);
  return {
    actor, pos,
    spot: (run, done = () => false) => ({
      pos, r: GRANDPA_TALK, label: 'talk', on: () => actor.root.visible, run,
      talker: { done, top: () => GRANDPA_HEIGHT + 0.4 },
    }),
    once: (clip) => { if (actor.has(clip)) actor.once(clip, 'Idle'); },
    update: (dt, hero) => {
      if (!actor.root.visible) return;
      const d = Math.hypot(hero.x - pos.x, hero.z - pos.z);
      actor.face(d < GRANDPA_TURN ? Math.atan2(hero.x - pos.x, hero.z - pos.z) : place.heading, dt, 3);
      actor.update(dt);
    },
    show: (on) => { actor.root.visible = on; },
    dispose: () => { scene.remove(actor.root); },
  };
}
