/**
 * The figures of Pip's grandpa and his airship (Season 2, step 3, WORLD-28): the grandpa is a rigged model of Pip's lazy
 * folder (public/models/pip/grandpa.glb, Meshy, CREDITS.md; ./pip-load.ts brings it with Pip's files), standing beside
 * Pip and turning to her as Pip does; the airship is the Sky Islands' CC0 hull (public/models/pip/airship.glb) as one
 * geometry of baked colours under a balloon of the colour she chose (`save.pip.balloon`, blue unless she chose another:
 * the customer's 4а of 2026-12-02), with four ropes - all of it one mesh, one draw call.
 * Here only the figures; when they stand, come and go is ./grandpa.ts and the scenes that play them.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rig } from '../core/assets';
import { disposeRig } from '../core/dispose';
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

/** The ropes' colour, and the roughness of the whole airship (hull, balloon, ropes: one material). */
const ROPE_COLOUR = '#6a4a2a';
const AIRSHIP_ROUGH = 0.7;

/** `geo` with only what the airship's one geometry keeps - position, normal, a colour of `colour` (or its own) - indexed. */
function part(geo: THREE.BufferGeometry, colour?: string): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.getAttribute('position'));
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  out.setAttribute('normal', geo.getAttribute('normal'));
  const n = geo.getAttribute('position').count;
  if (colour) {
    const c = new THREE.Color(colour), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  } else out.setAttribute('color', geo.getAttribute('color'));
  out.setIndex(geo.index ?? [...Array(n).keys()]);
  return out;
}

/**
 * The airship of `hull` (staticGeo of AIRSHIP_MODEL: one geometry of baked colours, standing on y 0, centred) with the
 * balloon of `colour` high over it and four ropes from the deck to it - ONE mesh of vertex colours, one draw call and one
 * shadow (the sky's frame with Pip, his grandpa and the airship stands at the edge of its budget: tools/sky-grey.mjs
 * --budget). The balloon's vertices are `userData.balloon` [first, count], repainted by `paintBalloon`. A group standing
 * on y 0, its bow +z as the model has it.
 */
export function buildAirship(hull: THREE.BufferGeometry, colour: Balloon): THREE.Group {
  const g = new THREE.Group();
  g.name = 'grandpa-airship';
  const { balloonR, balloonY, ropeX, ropeZ, hullH } = AIRSHIP;
  const balloon = new THREE.SphereGeometry(balloonR, 14, 10).scale(1, 0.9, 1.3).translate(0, balloonY, 0);
  const from = hullH * 0.55, to = balloonY - balloonR * 0.75, rope = to - from;
  const ropes = [[ropeX, ropeZ], [-ropeX, ropeZ], [ropeX, -ropeZ], [-ropeX, -ropeZ]].map(([x, z]) =>
    part(new THREE.CylinderGeometry(0.02, 0.02, rope, 4).translate(x, from + rope / 2, z), ROPE_COLOUR));
  const hullPart = part(hull);
  const balloonPart = part(balloon, BALLOON_COLOURS[colour]);
  const geo = mergeGeometries([hullPart, balloonPart, ...ropes], false)!;
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  const ship = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: AIRSHIP_ROUGH }));
  ship.name = 'grandpa-airship-body'; ship.castShadow = true;
  ship.userData.balloon = [hullPart.getAttribute('position').count, balloonPart.getAttribute('position').count];
  g.add(ship);
  return g;
}

/** The airship taken out of `scene` and its own geometry and material freed (made anew at every entry of a world). */
export function removeAirship(scene: THREE.Object3D, airship: THREE.Group): void {
  scene.remove(airship);
  airship.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
}

/** The balloon's colour changed (she chose another in the book): the airship shows it at once. */
export function paintBalloon(airship: THREE.Group, colour: Balloon): void {
  const b = airship.getObjectByName('grandpa-airship-body') as THREE.Mesh | undefined;
  if (!b) return;
  const [first, count] = b.userData.balloon as [number, number];
  const col = b.geometry.getAttribute('color') as THREE.BufferAttribute, c = new THREE.Color(BALLOON_COLOURS[colour]);
  for (let i = first; i < first + count; i++) col.setXYZ(i, c.r, c.g, c.b);
  col.needsUpdate = true;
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
    dispose: () => { scene.remove(actor.root); disposeRig(actor.root); },
  };
}
