/**
 * The run after the stork in the reserve (./stork.ts has the place, the way and the view): three nests on poles stand across
 * the grass with a number under the sky of each. The stork flies ahead and circles over all three - it tells nothing -, and
 * sits in the nest she runs to if that is the right one; a wrong nest is left whole: the stork shakes its head and the
 * number goes out. The frame, the fingers and the keys are the shared engine's (../../game/motion/play.ts); this is the look:
 * three nests (a mesh each), the stork (a body, a head and two wings), the numbers in one mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { centres, toWorld } from '../../game/motion/course';
import { createLabels } from '../../game/motion/labels';
import { createMotion, type MotionView, type Target } from '../../game/motion/play';
import type { WorldScope } from '../../game/scope';
import { BOB, CARD_Y, LABEL_SIZE, NEST_ROW, NEST_TOP, POLE_H, STORK_COURSE, STORK_FLY, VIEW, WHEEL_R } from './stork';

/** The mark of the world that says the run was played today (one star a day). */
export const STORK_DAY_KEY = 'stork';
const c = STORK_COURSE;
const LABEL_TINT = '#d6d0c0';
/** m the card stands before its pole, toward her (the pole must not cut through it). */
const CARD_OFF = 0.2;
/** s the stork takes to come from her side to its circle; to settle in the nest; the head's shake. */
const COME_S = 1.2, LAND_S = 0.55, SHAKE_S = 0.9;
/** ms the game stays open after the right answer: the landing and then the stork sits in the nest about a second and a half (the reward). */
const SIT_MS = LAND_S * 1000 + 1500;
const C = { pole: '#8a6a45', wheel: '#6b4a2e', straw: ['#d9b95a', '#c9a24a'], white: '#f6f3ee', black: '#2a2a30', red: '#e4572e', lit: '#ffe066' };

export interface StorkHost { readonly g: Game; readonly ws: WorldState }

function tinted(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo, col = new THREE.Color(hex), n = out.getAttribute('position').count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(rgb, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); out.deleteAttribute('uv');
  return out;
}
const merge = (parts: THREE.BufferGeometry[]) => { const m = mergeGeometries(parts, false)!; parts.forEach((p) => p.dispose()); return m; };

/** A cart wheel on a pole with straw heaped on it: the nest the storks like. */
function nestGeometry(i: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(tinted(new THREE.CylinderGeometry(0.11, 0.15, POLE_H, 7).translate(0, POLE_H / 2, 0), C.pole));
  parts.push(tinted(new THREE.TorusGeometry(WHEEL_R, 0.06, 5, 16).rotateX(Math.PI / 2).translate(0, POLE_H, 0), C.wheel));
  for (let k = 0; k < 2; k++) parts.push(tinted(new THREE.BoxGeometry(WHEEL_R * 2, 0.06, 0.08).rotateY((k * Math.PI) / 2).translate(0, POLE_H, 0), C.wheel));
  parts.push(tinted(new THREE.SphereGeometry(WHEEL_R * 0.92, 9, 5).scale(1, 0.36, 1).translate(0, POLE_H + 0.18, 0), C.straw[i % 2]));
  for (let k = 0; k < 7; k++) {      // straws sticking out at the rim
    const an = k * 0.9 + i, r = WHEEL_R * 0.9;
    parts.push(tinted(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 3).rotateZ(Math.sin(an) * 0.9).rotateX(Math.cos(an) * 0.9).translate(Math.cos(an) * r, POLE_H + 0.28, Math.sin(an) * r), C.straw[(k + 1) % 2]));
  }
  return merge(parts);
}

/** The stork, looking along +z: the body, a tail and legs trailing behind; the neck, head and red beak go on their own (a shake), and the two wings. */
function bodyGeometry(): THREE.BufferGeometry {
  const parts = [tinted(new THREE.SphereGeometry(1, 9, 6).scale(0.3, 0.27, 0.6), C.white), tinted(new THREE.ConeGeometry(0.16, 0.5, 4).rotateX(-Math.PI / 2).translate(0, -0.02, -0.7), C.black)];
  for (const sx of [-1, 1]) parts.push(tinted(new THREE.CylinderGeometry(0.025, 0.02, 0.9, 4).rotateX(Math.PI / 2).translate(sx * 0.09, -0.12, -0.95), C.red));
  return merge(parts);
}
function headGeometry(): THREE.BufferGeometry {      // about its root: the neck's base
  const parts = [tinted(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 5).rotateX(0.55).translate(0, 0.22, 0.12), C.white), tinted(new THREE.SphereGeometry(0.11, 7, 5).translate(0, 0.46, 0.25), C.white),
    tinted(new THREE.ConeGeometry(0.045, 0.62, 5).rotateX(Math.PI / 2).translate(0, 0.44, 0.62), C.red)];
  return merge(parts);
}
function wingGeometry(sx: number): THREE.BufferGeometry {      // about its shoulder, reaching out along sx
  const parts = [tinted(new THREE.SphereGeometry(1, 8, 4).scale(0.55, 0.035, 0.34).translate(sx * 0.5, 0, 0), C.white), tinted(new THREE.SphereGeometry(1, 7, 3).scale(0.4, 0.03, 0.28).translate(sx * 1.05, 0, -0.05), C.black)];
  return merge(parts);
}

export function createStork({ g, ws }: StorkHost, scope: WorldScope) {
  const floorAt = (x: number, z: number) => g.groundY(x, z);
  const nestAt = (i: number) => { const w = toWorld(c, { a: centres(c)[i], d: NEST_ROW }); return new THREE.Vector3(w.x, floorAt(w.x, w.z), w.z); };
  let labels: ReturnType<typeof createLabels> | null = null;
  const nests: { mat: THREE.MeshStandardMaterial }[] = [];
  const bird = { group: new THREE.Group(), head: null as THREE.Mesh | null, wings: [] as THREE.Mesh[], sat: -1, landT: -1, from: new THREE.Vector3(), shake: 0, t0: -1, shown: [true, true, true] };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  /** Where the stork is over the three nests at a time `t`: round them in an ellipse, a little up and down. */
  function circle(t: number, out: THREE.Vector3): number {
    const phi = (t / STORK_FLY.lap) * Math.PI * 2, a = STORK_FLY.across * Math.cos(phi), d = NEST_ROW + STORK_FLY.along * Math.sin(phi);
    const w = toWorld(c, { a, d }), a2 = STORK_FLY.across * Math.cos(phi + 0.05), d2 = NEST_ROW + STORK_FLY.along * Math.sin(phi + 0.05), w2 = toWorld(c, { a: a2, d: d2 });
    out.set(w.x, floorAt(w.x, w.z) + STORK_FLY.h + BOB * Math.sin(t * 2.4), w.z);
    return Math.atan2(w2.x - w.x, w2.z - w.z);
  }

  function makeBird(): THREE.Group {
    const grp = bird.group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    grp.add(new THREE.Mesh(bodyGeometry(), mat));
    const head = bird.head = new THREE.Mesh(headGeometry(), mat); head.position.set(0, 0.1, 0.4); grp.add(head);
    bird.wings = [-1, 1].map((sx) => { const w = new THREE.Mesh(wingGeometry(sx), mat); w.position.set(sx * 0.22, 0.12, 0.05); grp.add(w); return w; });
    grp.scale.setScalar(1.1);
    bird.sat = -1; bird.landT = -1; bird.shake = 0; bird.t0 = -1; bird.shown = [true, true, true];
    return grp;
  }

  function buildNest(i: number, numbers: readonly number[]): Target {
    const holder = new THREE.Group();
    if (i === 0) {
      labels = createLabels(g.camera, numbers, LABEL_SIZE, LABEL_TINT, true);
      holder.add(labels.mesh, makeBird());
    }
    const at = nestAt(i);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: '#000000', side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(nestGeometry(i), mat); mesh.position.copy(at); holder.add(mesh);
    nests[i] = { mat };
    return {
      object: holder,
      animate: (t, dt, lit, isRight) => {
        if (isRight && lit) { const k = 0.5 + 0.5 * Math.sin(t * 6); mat.emissive.set(C.lit); mat.emissiveIntensity = 0.25 + 0.5 * k; }
        if (bird.shown[i]) labels!.place(i, tmp.set(at.x - Math.sin(c.yaw) * CARD_OFF, at.y + CARD_Y, at.z - Math.cos(c.yaw) * CARD_OFF)); else labels!.hide(i);
        if (i === 0) flyBird(t, dt);
      },
      // a wrong nest stays whole: its number goes out and the stork shakes its head
      wrong: () => { bird.shown[i] = false; bird.shake = SHAKE_S; mat.color.set('#a8a8b0'); sfx('pop'); },
      win: () => { bird.shown[i] = false; bird.sat = i; bird.landT = 0; bird.from.copy(bird.group.position); },
      dispose: () => { if (i === 0) labels?.dispose(); },
    };
  }

  function flyBird(t: number, dt: number) {
    if (bird.t0 < 0) bird.t0 = t;
    const grp = bird.group, k = Math.min(1, (t - bird.t0) / COME_S), s = k * k * (3 - 2 * k);
    let yaw: number;
    if (bird.sat >= 0) {
      // the right nest: it comes down in it, folds its wings and turns to her
      bird.landT += dt;
      const u = Math.min(1, bird.landT / LAND_S), e = u * u * (3 - 2 * u), at = nestAt(bird.sat);
      tmp2.set(at.x, at.y + NEST_TOP + 0.28, at.z);
      grp.position.lerpVectors(bird.from, tmp2, e);
      yaw = grp.rotation.y + (c.yaw + Math.PI - grp.rotation.y) * Math.min(1, dt * 5);
      const flap = (1 - e) * 0.6 * Math.sin(t * 11);
      bird.wings[0].rotation.z = -0.1 - flap; bird.wings[1].rotation.z = 0.1 + flap;
    } else {
      yaw = circle(t, tmp);
      // it comes from beside her to its circle in the first moments
      const w0 = toWorld(c, { a: 1.2, d: c.startD + 1.2 });
      grp.position.set(w0.x, 0, w0.z).lerp(tmp.set(tmp.x, tmp.y, tmp.z), s);
      grp.position.y = (1 - s) * (floorAt(w0.x, w0.z) + 2.4) + s * tmp.y;
      const flap = 0.55 * Math.sin(t * 9);
      bird.wings[0].rotation.z = -flap; bird.wings[1].rotation.z = flap;
    }
    grp.rotation.y = yaw;
    bird.shake = Math.max(0, bird.shake - dt);
    if (bird.head) bird.head.rotation.y = Math.sin(t * 16) * 0.8 * (bird.shake / SHAKE_S);
  }

  const view: MotionView = {
    course: c, mark: STORK_DAY_KEY, name: 'stork', camera: VIEW, floorAt, winHoldMs: SIT_MS,
    target: (i, _n, all) => buildNest(i, all),
    pose: (gg, o) => { if (o.springing) gg.hero.play('Idle', 0.2); else if (o.moving) gg.hero.play('Run', 0.15); else gg.hero.play('Idle', 0.2); },
    // the first show: a trail of sparks runs forward from her feet; again after she has stood still a while
    intro: ({ scope: sc, closed, pos }) => { sc.timeout(() => trail(closed, pos, sc), 300); },
    hint: ({ scope: sc, closed, pos }) => trail(closed, pos, sc),
    win: (_ctx, right) => {
      sfx('chime');
      const at = nestAt(right); at.y += NEST_TOP + 0.9;
      g.sparks.burst(at, '#ffe066', 36, 3.2);
      for (let k = 0; k < 4; k++) g.sparks.burst(at.clone().add(new THREE.Vector3((k - 1.5) * 0.6, (k % 2) * 0.5, 0)), k % 2 ? '#ff8fc7' : '#8fd0ff', 14, 2.4);
    },
  };
  function trail(closed: () => boolean, pos: () => { a: number; d: number }, sc: WorldScope) {
    for (let k = 0; k < 5; k++) sc.timeout(() => {
      if (closed()) return;
      const p = toWorld(c, { a: pos().a, d: Math.min(NEST_ROW - 1, pos().d + 0.8 + k * 1.1) });
      g.sparks.burst(new THREE.Vector3(p.x, floorAt(p.x, p.z) + 0.15, p.z), '#ffe066', 8, 1.2);
    }, k * 110);
  }

  const motion = createMotion({ g, ws }, scope, view);
  return {
    play: motion.play,
    update: motion.update,
    get open() { return motion.open; },
    /** The walkthrough's door (?debug, `__game.stork`). */
    debug: motion.debug,
  };
}
