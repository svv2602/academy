/**
 * The bubble rings in the sea (./rings.ts has the place; the frame is the shared engine's, ../../game/motion/play.ts): three
 * rings of bubbles hang across the current, a number over each. She is carried on and steers across; staying in one ring a
 * moment is the choice. The right ring scatters into bubbles and carries her out where she came from; a wrong one pops and the
 * current brings her softly back. The bubbles are the sea's own glass (the look of ./number-bubbles.ts), one mesh a ring and a
 * sprite for its number: six draw calls, no new material.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { numberTexture } from '../../core/canvas-text';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { centres, toWorld } from '../../game/motion/course';
import { createMotion, type MotionView, type Target } from '../../game/motion/play';
import type { WorldScope } from '../../game/scope';
import { RINGS_COURSE, RINGS_HEIGHT, RINGS_ROW } from './rings';

/** The mark of the world that says the rings were swum today (one star a day). */
export const RINGS_DAY_KEY = 'rings';
const R = RINGS_COURSE.open / 2 + 0.05, BEADS = 20, BEAD = 0.27;
/** The glass of ./number-bubbles.ts, the number's tint kept under the bloom's threshold. */
const GLASS = { color: '#ffffff', opacity: 0.9, lit: '#ffffff' };
const LABEL = 2.0, LABEL_TINT = '#f4efe4';   // cream like the task's window, under the bloom's threshold
/** The pearl pink and the turquoise of the arches of the gates (../fairy/gates-play.ts), beads of the ring in turn. */
const BEAD_COLOURS = [new THREE.Color('#ffc4e2'), new THREE.Color('#8fe9dc')];
const STREAKS = 70, STREAK_LEN = 1.8;
/** s the first show waits before the rings swell one by one, and the gap between them. */
const SWELL_FROM = 0.5, SWELL_GAP = 0.45, SWELL_S = 0.5;
const POP_S = 0.35;

export interface RingsHost { readonly g: Game; readonly ws: WorldState }

function ringGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < BEADS; k++) {
    const an = (k / BEADS) * Math.PI * 2;
    const bead = new THREE.SphereGeometry(BEAD * (k % 2 ? 1 : 1.25), 8, 6).translate(Math.cos(an) * R, Math.sin(an) * R, 0);
    const col = BEAD_COLOURS[k % 2], n = bead.attributes.position.count, rgb = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) col.toArray(rgb, v * 3);
    bead.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(bead);
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((x) => x.dispose());
  return merged;
}

export function createRings({ g, ws }: RingsHost, scope: WorldScope) {
  const c = RINGS_COURSE;
  const heightAt = (_x: number, _z: number, floor: number) => floor + RINGS_HEIGHT;

  function buildRing(i: number, n: number): Target {
    const w = toWorld(c, { a: centres(c)[i], d: RINGS_ROW }), y = heightAt(w.x, w.z, g.groundY(w.x, w.z));
    const group = new THREE.Group(); group.position.set(w.x, y, w.z);
    const glass = new THREE.MeshStandardMaterial({ color: GLASS.color, vertexColors: true, transparent: true, opacity: GLASS.opacity, roughness: 0.3, depthWrite: false, emissive: '#ffe6f2', emissiveIntensity: 0.45 });
    const beads = new THREE.Mesh(ringGeometry(), glass);
    group.add(beads);
    const tex = numberTexture(n);
    const mat = new THREE.SpriteMaterial({ map: tex ?? undefined, color: LABEL_TINT, depthTest: false, toneMapped: false, fog: false });
    const label = new THREE.Sprite(mat);
    label.scale.setScalar(LABEL); label.position.set(0, R + 0.2 + LABEL / 2, 0); label.renderOrder = 2;
    group.add(label);
    let pop = -1;
    return {
      object: group,
      animate: (t, dt, lit, isRight) => {
        const sw = t - SWELL_FROM - i * SWELL_GAP, swell = sw > 0 && sw < SWELL_S ? 1 + Math.sin((sw / SWELL_S) * Math.PI) * 0.18 : 1;
        if (pop >= 0) {
          pop += dt;
          const u = Math.min(1, pop / POP_S);
          group.scale.setScalar(1 + u * 0.7); glass.opacity = GLASS.opacity * (1 - u);
          if (u >= 1) group.visible = false;
        } else group.scale.setScalar(swell);
        group.position.y = y + Math.sin(t * 1.6 + i) * 0.08;
        beads.rotation.z = t * 0.25 * (i % 2 ? 1 : -1);
        if (isRight && lit) { const k = 0.5 + 0.5 * Math.sin(t * 6); glass.emissive.set(GLASS.lit); glass.emissiveIntensity = 0.35 + 0.6 * k; }
      },
      // a wrong ring pops: it swells, goes thin and grey and no longer holds her
      wrong: () => {
        pop = 0; sfx('pop');
        const at = group.position.clone(); at.y += 0.2;
        g.sparks.burst(at, '#ffc4e2', 30, 3.2); g.sparks.burst(at, '#8fe9dc', 30, 3.2);
        label.visible = false;
      },
      win: () => { group.visible = false; },
      dispose: () => { mat.dispose(); tex?.dispose(); },
    };
  }

  const view: MotionView = {
    course: c, mark: RINGS_DAY_KEY, name: 'rings', heightAt,
    // from behind and a little above the water she swims in: the three rings across the middle third, the number over each
    camera: { look: { a: 0, d: 6.2 }, lookH: RINGS_HEIGHT + 1.1, yaw: Math.PI, pitch: 0.1, dist: 6, cat: { a: 3, d: -0.5 } },
    target: (i, n) => buildRing(i, n),
    pose: (gg, o) => { if (o.springing || o.waiting || !o.moving) gg.hero.play('Idle', 0.25); else gg.hero.play('Run', 0.2); },
    // the first show: bubbles rise ahead of her; again after she has stood still a while
    intro: ({ scope: sc, closed, pos }) => { sc.timeout(() => bubblesAhead(closed, pos, sc), 300); },
    hint: ({ scope: sc, closed, pos }) => bubblesAhead(closed, pos, sc),
    win: (_ctx, right) => {
      sfx('chime');
      const p = toWorld(c, { a: centres(c)[right], d: RINGS_ROW });
      const at = new THREE.Vector3(p.x, g.groundY(p.x, p.z) + RINGS_HEIGHT, p.z);
      g.sparks.burst(at, '#bfe9ff', 46, 3.5);
      for (let k = 0; k < 4; k++) g.sparks.burst(at.clone().add(new THREE.Vector3((k - 1.5) * 0.7, (k % 2) * 0.6, 0)), k % 2 ? '#ffffff' : '#9fdcff', 14, 2.5);
    },
  };
  function bubblesAhead(closed: () => boolean, pos: () => { a: number; d: number }, sc: WorldScope) {
    for (let k = 0; k < 5; k++) sc.timeout(() => {
      if (closed()) return;
      const p = toWorld(c, { a: pos().a, d: Math.min(RINGS_ROW - 3, pos().d + 1.2 + k * 1.2) });
      g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + RINGS_HEIGHT, p.z), '#bfe9ff', 8, 1.2);
    }, k * 110);
  }

  // the current made seen: pale streaks of light run along the course the way the water carries her, one line mesh, only
  // while the rings are played (its material is made then and let go at the end)
  const span = c.fwdD - c.backD;
  const seeds = Array.from({ length: STREAKS }, (_, k) => {
    const r = (m: number) => { const x = Math.sin((k + 1) * m) * 43758.5453; return x - Math.floor(x); };
    return { a: (r(12.9898) - 0.5) * 2 * (c.boundA + 1), d0: r(78.233) * span, h: 0.25 + r(39.346) * 1.9, v: 0.8 + r(11.135) * 0.5 };
  });
  let streaks: THREE.LineSegments | null = null, clock = 0;
  const lay = () => {
    const attr = streaks!.geometry.attributes.position as THREE.BufferAttribute;
    seeds.forEach((sd, k) => {
      const d = c.backD + ((sd.d0 + clock * (c.flow ?? 2) * sd.v) % span);
      const p = toWorld(c, { a: sd.a, d }), q = toWorld(c, { a: sd.a, d: Math.min(c.fwdD, d + STREAK_LEN) }), y = g.groundY(p.x, p.z) + sd.h;
      attr.setXYZ(k * 2, p.x, y, p.z); attr.setXYZ(k * 2 + 1, q.x, y, q.z);
    });
    attr.needsUpdate = true;
  };
  const dropStreaks = () => {
    if (!streaks) return;
    g.scene.remove(streaks); streaks.geometry.dispose(); (streaks.material as THREE.Material).dispose(); streaks = null;
  };
  scope.own(dropStreaks);

  // her own warm glow while the rings are played: the emissive of her materials, put back at the end (no light is added)
  let glowed: { m: THREE.MeshStandardMaterial; c: THREE.Color; i: number }[] | null = null;
  const glow = (on: boolean) => {
    if (on && !glowed) {
      const seen = new Set<THREE.Material>(); glowed = [];
      g.hero.root.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          const st = m as THREE.MeshStandardMaterial;
          if (!st.isMeshStandardMaterial || seen.has(m)) continue;
          seen.add(m); glowed!.push({ m: st, c: st.emissive.clone(), i: st.emissiveIntensity });
          st.emissive.set('#ffd9c4'); st.emissiveIntensity = 0.12;
        }
      });
    } else if (!on && glowed) { for (const x of glowed) { x.m.emissive.copy(x.c); x.m.emissiveIntensity = x.i; } glowed = null; }
  };
  scope.own(() => glow(false));

  const motion = createMotion({ g, ws }, scope, view);
  return {
    play: motion.play,
    update: (dt: number) => {
      motion.update(dt);
      glow(motion.open);
      if (!motion.open) { dropStreaks(); clock = 0; return; }
      if (!streaks) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 6), 3));
        streaks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#e6fbff', transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
        streaks.frustumCulled = false; g.scene.add(streaks);
      }
      clock += dt; lay();
    },
    get open() { return motion.open; }, debug: motion.debug,
  };
}
