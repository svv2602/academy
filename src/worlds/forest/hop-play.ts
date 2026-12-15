/**
 * The stream's hop in the forest (./hop.ts has the place): three stumps stand in the water along the bank with a number over
 * each. She goes along the bank, stays by one and hops onto it. The right stump holds her and leaves leaves of light; a wrong
 * one sinks with a splash and she hops back to the bank. One mesh for each stump and a sprite for its number; no new material kind.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { numberTexture } from '../../core/canvas-text';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { centres, toWorld } from '../../game/motion/course';
import { createHeroGlow } from '../../game/motion/extras';
import { createMotion, type MotionView, type Target } from '../../game/motion/play';
import type { WorldScope } from '../../game/scope';
import { HOP_COURSE, LABEL_GAP, LABEL_SIZE, STUMP_TOP, VIEW } from './hop';
import { WATER_Y } from './terrain';

/** The mark of the world that says the hop was played today (one star a day). */
export const HOP_DAY_KEY = 'hop';
const c = HOP_COURSE;
const BARK = new THREE.Color('#7a5232'), CUT = new THREE.Color('#e8c98d'), RING = new THREE.Color('#c79a5b'), MOSS = new THREE.Color('#6fae4a');
const LABEL_TINT = '#f4efe4';
const R = 0.62, SINK_S = 0.5, SWELL_FROM = 0.5, SWELL_GAP = 0.45, SWELL_S = 0.5;

export interface HopHost { readonly g: Game; readonly ws: WorldState }

function tinted(geo: THREE.BufferGeometry, col: THREE.Color): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo, n = out.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(rgb, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); out.deleteAttribute('uv');
  return out;
}

/** A sawn stump: a trunk down into the water, the cut face with a ring, a patch of moss on its side. */
function stumpGeometry(i: number): THREE.BufferGeometry {
  const h = STUMP_TOP - (WATER_Y - 0.9), parts: THREE.BufferGeometry[] = [];
  parts.push(tinted(new THREE.CylinderGeometry(R, R * 1.2, h, 9, 1, true).translate(0, STUMP_TOP - h / 2, 0), BARK));
  parts.push(tinted(new THREE.CircleGeometry(R, 9).rotateX(-Math.PI / 2).translate(0, STUMP_TOP, 0), CUT));
  parts.push(tinted(new THREE.RingGeometry(R * 0.42, R * 0.52, 9).rotateX(-Math.PI / 2).translate(0, STUMP_TOP + 0.01, 0), RING));
  const moss = new THREE.SphereGeometry(0.3, 6, 4).scale(1, 0.45, 1).translate(Math.sin(i * 2.1) * R * 0.95, STUMP_TOP - 0.18, Math.cos(i * 2.1) * R * 0.95);
  parts.push(tinted(moss, MOSS));
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

export function createHop({ g, ws }: HopHost, scope: WorldScope) {
  const stumpAt = (i: number) => { const w = toWorld(c, { a: centres(c)[i], d: c.rowD }); return new THREE.Vector3(w.x, STUMP_TOP, w.z); };

  function buildStump(i: number, n: number): Target {
    const at = stumpAt(i);
    const group = new THREE.Group(); group.position.set(at.x, 0, at.z);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    const stump = new THREE.Mesh(stumpGeometry(i), mat);
    group.add(stump);
    const tex = numberTexture(n);
    const sm = new THREE.SpriteMaterial({ map: tex ?? undefined, color: LABEL_TINT, depthTest: false, toneMapped: false, fog: false });
    const label = new THREE.Sprite(sm);
    label.scale.setScalar(LABEL_SIZE); label.position.set(0, STUMP_TOP + LABEL_GAP + LABEL_SIZE / 2, 0); label.renderOrder = 2;
    group.add(label);
    let sink = -1;
    return {
      object: group,
      animate: (t, dt, lit, isRight) => {
        const sw = t - SWELL_FROM - i * SWELL_GAP, swell = sw > 0 && sw < SWELL_S ? 1 + Math.sin((sw / SWELL_S) * Math.PI) * 0.12 : 1;
        if (sink >= 0) {
          sink += dt;
          const u = Math.min(1, sink / SINK_S);
          group.position.y = -u * 1.6;
          if (u >= 1) group.visible = false;
        } else stump.scale.setScalar(swell);
        if (isRight && lit) { const k = 0.5 + 0.5 * Math.sin(t * 6); mat.emissive.set('#ffe9b0'); mat.emissiveIntensity = 0.08 + 0.12 * k; }
      },
      // a wrong stump gives way: it sinks in a splash and no longer holds her
      wrong: () => {
        sink = 0; sfx('pop');
        const top = at.clone(); top.y = WATER_Y + 0.2;
        g.sparks.burst(top, '#bfe9ff', 34, 3.4); g.sparks.burst(top, '#ffffff', 22, 2.6);
        label.visible = false;
      },
      // she stands on it: the number steps aside, or it would hide her
      win: () => { label.visible = false; },
      dispose: () => { mat.dispose(); stump.geometry.dispose(); sm.dispose(); tex?.dispose(); },
    };
  }

  const view: MotionView = {
    course: c, mark: HOP_DAY_KEY, name: 'hop', camera: VIEW,
    target: (i, n) => buildStump(i, n),
    landY: () => STUMP_TOP,
    pose: (gg, o) => { if (o.hopping) gg.hero.play('Jump', 0.1); else if (o.moving) gg.hero.play('Run', 0.2); else gg.hero.play('Idle', 0.25); },
    intro: ({ scope: sc, closed }) => { sc.timeout(() => glints(closed, sc), 300); },
    hint: ({ scope: sc, closed }) => glints(closed, sc),
    win: (_ctx, right) => {
      sfx('chime');
      const at = stumpAt(right).add(new THREE.Vector3(0, 1.2, 0));
      g.sparks.burst(at, '#9be26b', 40, 3.2); g.sparks.burst(at, '#ffe9b0', 30, 2.8);
    },
  };
  /** A glint over every stump in turn: where she may hop (it tells nothing of the answer). */
  function glints(closed: () => boolean, sc: WorldScope) {
    for (let k = 0; k < 3; k++) sc.timeout(() => { if (!closed()) g.sparks.burst(stumpAt(k).add(new THREE.Vector3(0, 0.3, 0)), '#fff3b0', 10, 1.2); }, k * 140);
  }

  const glow = createHeroGlow(g, 0.06);   // half the sea's: her hair is dark in the forest's light
  scope.own(() => glow(false));
  const motion = createMotion({ g, ws }, scope, view);
  return {
    play: motion.play,
    update: (dt: number) => { motion.update(dt); glow(motion.open); },
    get open() { return motion.open; }, debug: motion.debug,
  };
}
