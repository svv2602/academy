/**
 * The gates with a number in the world (./gates.ts has the place, the numbers and the judging of a run): a green star of
 * addition or take away, once a day, is answered by running - three gates stand in a row on level ground, a number on each,
 * and the example stands over them the whole time (its words in a card, a speaker beside it says it again). Through the
 * right gate - the star is solved; through a wrong one - it springs her softly back, the gate goes dim and no longer holds her
 * (the course of a mistake is the frame's: ../../game/worldtasks/core.ts `taskCore`, the hint of the task, its last rung lights
 * the right gate). The cross takes the task back and nothing is taken or recorded; she is where she came from.
 *
 * The frame, the fingers and the keys are the shared engine's (../../game/motion/play.ts); this is the gates' look: the arches
 * with their numbers, the first show, the sparks. Our own figures, no shadow; the three gates are on the scene only while the task is open.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { createMotion, type MotionState, type MotionView, type Target } from '../../game/motion/play';
import type { WorldScope } from '../../game/scope';
import { ARENA, COURSE, GAP, OPEN, ROW_D, START_D, gateCentres, toWorld } from './gates';

/** The mark of the world that says the gates were run today (one star a day). */
export const GATES_DAY_KEY = 'gates';
const ARCH_H = 1.5, ARCH_R = OPEN / 2 + 0.1, BADGE_R = 0.95;
/** The two paints of the gates (pink and blue by turns), the garland, the flowers; the dim of a tried gate and the light of the right one. */
const PAINT = [{ post: '#ff8fc7', arch: '#ffb7dd' }, { post: '#6fc3ff', arch: '#a8dcff' }];
const C = { garland: '#fff3a8', stem: '#4f9b4a', flower: ['#ffd24a', '#ffffff', '#ff6fb1', '#b58cff'], tried: '#8b8794', lit: '#ffe066' };
/** s the first show waits before the gates hop one by one, and the gap between hops. */
const HOP_FROM = 0.5, HOP_GAP = 0.45, HOP_S = 0.5;

export interface GatesHost { readonly g: Game; readonly ws: WorldState }

export function createGates({ g, ws }: GatesHost, scope: WorldScope) {
  /** The number of a gate: a round light card with a big dark number, facing the camera (not slanted: a plane across the way). */
  const numberLabel = (n: number) => labelTexture(256, 256, canvasFont(800, n >= 10 ? 130 : 170), String(n), (x) => {
    x.fillStyle = '#ffe9b0'; x.beginPath(); x.arc(128, 128, 120, 0, Math.PI * 2); x.fill();
    x.lineWidth = 10; x.strokeStyle = '#c99a5b'; x.stroke();
    x.fillStyle = '#2a1a5e'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(n), 128, 138, 190);
  });

  /** A round arch on two posts, a garland on it and a few flowers at its sides: one mesh, the colours in the vertices. */
  function archGeometry(paint: { post: string; arch: string }): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const add = (geo: THREE.BufferGeometry, hex: string) => {
      const g2 = geo.index ? geo.toNonIndexed() : geo, col = new THREE.Color(hex), n = g2.getAttribute('position').count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      g2.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g2.deleteAttribute('uv'); parts.push(g2);
    };
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.19, 0.23, ARCH_H, 10).translate(sx * ARCH_R, ARCH_H / 2, 0), paint.post);
    add(new THREE.TorusGeometry(ARCH_R, 0.2, 8, 24, Math.PI).translate(0, ARCH_H, 0), paint.arch);
    for (const k of [1, 5]) {      // the garland: a bead low on each side of the arch (none under the number card)
      const an = (k / 6) * Math.PI;
      add(new THREE.SphereGeometry(0.16, 6, 5).translate(Math.cos(an) * ARCH_R, ARCH_H + Math.sin(an) * ARCH_R, -0.2), C.garland);
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {      // flowers on stems at the sides of the posts
      const x = sx * (ARCH_R + 0.55 + k * 0.45), h = 0.45 + k * 0.2;
      add(new THREE.CylinderGeometry(0.04, 0.05, h, 5).translate(x, h / 2, -0.1 - k * 0.2), C.stem);
      add(new THREE.SphereGeometry(0.2, 7, 5).translate(x, h + 0.1, -0.1 - k * 0.2), C.flower[(k + (sx > 0 ? 1 : 0)) % 4]);
    }
    const merged = mergeGeometries(parts, false)!;
    parts.forEach((x) => x.dispose());
    return merged;
  }

  function buildGate(c: number, n: number, i: number): Target {
    const w = toWorld({ a: c, d: ROW_D }), y = g.groundY(w.x, w.z);
    const group = new THREE.Group(); group.position.set(w.x, y, w.z);
    const main = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: '#000000' });
    group.add(new THREE.Mesh(archGeometry(PAINT[i % 2]), main));
    const badge = new THREE.MeshBasicMaterial({ map: numberLabel(n), transparent: true, depthWrite: false, color: '#b8b8b8' });   // dimmed: a full white blooms away its number
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(BADGE_R * 2, BADGE_R * 2).rotateY(Math.PI).translate(0, ARCH_H + ARCH_R + 0.15, -0.3), badge);
    group.add(sign);
    let wobble = 0;
    return {
      object: group,
      // the first show: the gates hop one by one; the wobble of a wrong one; the light of the right one when the hint says so
      animate: (t, dt, lit, isRight) => {
        const hop = t - HOP_FROM - i * HOP_GAP, hopped = hop > 0 && hop < HOP_S ? Math.sin((hop / HOP_S) * Math.PI) * 0.5 : 0;
        group.position.y = y + hopped;
        wobble = Math.max(0, wobble - dt * 1.8);
        group.rotation.z = Math.sin(t * 28) * 0.07 * wobble;
        if (isRight && lit) { const k = 0.5 + 0.5 * Math.sin(t * 6); main.emissive.set(C.lit); main.emissiveIntensity = 0.3 + 0.7 * k; }
      },
      wrong: () => { wobble = 1; main.color.set(C.tried); main.transparent = true; main.opacity = 0.4; badge.opacity = 0.35; },
      win: () => { wobble = 0; group.visible = false; },
    };
  }


  const view: MotionView = {
    course: COURSE, mark: GATES_DAY_KEY, name: 'gates',
    // the view from behind, nearly at her height: the gates are arches with the road in them, in the middle third of the screen
    camera: { look: { a: 0, d: 4.4 }, lookH: 1.5, yaw: Math.PI, pitch: 0.2, dist: 8.2, cat: { a: 2.2, d: 0.6 } },
    target: (i, n) => buildGate(gateCentres()[i], n, i),
    pose: (gg, o) => { if (o.springing) gg.hero.play('Idle', 0.2); else if (o.moving) gg.hero.play('Run', 0.15); else gg.hero.play('Idle', 0.2); },
    // the first show: a trail of sparks runs forward from her feet; again after she has stood still a while
    intro: ({ scope: sc, closed, pos }) => { sc.timeout(() => trail(closed, pos, sc), 300); },
    hint: ({ scope: sc, closed, pos }) => trail(closed, pos, sc),
    win: (_ctx, right) => {
      sfx('chime');
      const w = toWorld({ a: gateCentres()[right], d: ROW_D + 0.6 });
      g.sparks.burst(new THREE.Vector3(w.x, g.groundY(w.x, w.z) + 1.4, w.z), '#ffe066', 40, 4);
      for (let k = 0; k < 4; k++) { const q = toWorld({ a: gateCentres()[right] + (k - 1.5) * 0.7, d: ROW_D }); g.sparks.burst(new THREE.Vector3(q.x, g.groundY(q.x, q.z) + 0.8 + k * 0.7, q.z), k % 2 ? '#ff8fc7' : '#8fd0ff', 18, 3); }
    },
  };
  function trail(closed: () => boolean, pos: () => { a: number; d: number }, sc: WorldScope) {
    for (let k = 0; k < 5; k++) sc.timeout(() => {
      if (closed()) return;
      const p = toWorld({ a: pos().a, d: Math.min(ROW_D - 1, pos().d + 0.8 + k * 1.1) });
      g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + 0.15, p.z), '#ffe066', 8, 1.2);
    }, k * 110);
  }

  const motion = createMotion({ g, ws }, scope, view);
  return {
    play: motion.play,
    update: motion.update,
    get open() { return motion.open; },
    /** The walkthrough's door (?debug, `__game.gates`). */
    debug: { ...motion.debug, arena: () => ({ x: ARENA.x, z: ARENA.z, rowD: ROW_D, gap: GAP }), start: START_D },
  };
}

export type GatesState = MotionState;
