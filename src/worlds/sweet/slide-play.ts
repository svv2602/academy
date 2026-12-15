/**
 * The glaze slide in the Sweet Land (./slide.ts has the place): an icing slope runs down the arena in pink bands, three
 * gingerbread arches stand across it with a number over each. She is carried down and steers across; staying in one arch a
 * moment is the choice. The right arch bursts into sugar and carries her out where she came from; a wrong one crumbles and
 * the slope brings her softly back. One mesh for the slope, one for each arch and a sprite for its number; no new material kind.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { numberTexture } from '../../core/canvas-text';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { centres, toArena, toWorld } from '../../game/motion/course';
import { createHeroGlow, createStreaks } from '../../game/motion/extras';
import { createMotion, type MotionView, type Target } from '../../game/motion/play';
import type { WorldScope } from '../../game/scope';
import { SLIDE_COURSE, SLIDE_ROW, slideHeight } from './slide';

/** The mark of the world that says the slide was run today (one star a day). */
export const SLIDE_DAY_KEY = 'slide';
const c = SLIDE_COURSE;
const HONEY = new THREE.Color('#e9a85a'), ICING = new THREE.Color('#fff6ea');
const RIM = new THREE.Color('#fffaf0');
const BAND = [new THREE.Color('#ff7fae'), new THREE.Color('#fff0f6')];
const LABEL = 1.7, LABEL_TINT = '#f4efe4';
const LEG = 0.24, ARCH_H = 2.75;
const SWELL_FROM = 0.5, SWELL_GAP = 0.45, SWELL_S = 0.5, POP_S = 0.35;
const STREAKS = 70, STREAK_LEN = 1.8;

export interface SlideHost { readonly g: Game; readonly ws: WorldState }

/** A sphere of one colour at (x, y, z). */
function bead(r: number, x: number, y: number, z: number, col: THREE.Color): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(r, 7, 5).toNonIndexed().translate(x, y, z), n = geo.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(rgb, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); geo.deleteAttribute('uv');
  return geo;
}
const tinted = (geo: THREE.BufferGeometry, col: THREE.Color): THREE.BufferGeometry => {
  const n = geo.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(rgb, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); geo.deleteAttribute('uv');
  return geo;
};
const DRAGEES = ['#ff6fa8', '#6fc7ff', '#79e08b', '#ffd84d', '#c58bff'].map((h) => new THREE.Color(h));

/** A gingerbread arch: honey-coloured legs and a rounded top, white icing in a wave along its edge, a few coloured dragees. */
function archGeometry(): THREE.BufferGeometry {
  const R = c.open / 2 + LEG, legH = 1.3, squash = 0.7, parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) parts.push(tinted(new THREE.CylinderGeometry(LEG, LEG * 1.08, legH, 10).toNonIndexed().translate(sx * R, legH / 2, 0), HONEY));
  const top = tinted(new THREE.TorusGeometry(R, LEG, 8, 18, Math.PI).toNonIndexed(), HONEY);
  top.scale(1, squash, 1).translate(0, legH, 0); parts.push(top);
  // the icing: beads along the edge of the top, their size and height a wave, and rings at the feet
  const N = 16;
  for (let k = 0; k <= N; k++) {
    const an = (k / N) * Math.PI, w = 0.5 + 0.5 * Math.sin(k * 1.9), ro = R + LEG * 0.55;
    parts.push(bead(0.15 + 0.08 * w, Math.cos(an) * ro, legH + Math.sin(an) * ro * squash, -LEG * 0.9, ICING));
  }
  for (const sx of [-1, 1]) for (const y of [0.18, 0.55]) parts.push(tinted(new THREE.TorusGeometry(LEG * 1.1, 0.07, 5, 12).toNonIndexed().rotateX(Math.PI / 2).translate(sx * R, y, 0), ICING));
  DRAGEES.forEach((col, k) => { const an = ((k + 0.5) / DRAGEES.length) * Math.PI; parts.push(bead(0.2, Math.cos(an) * R, legH + Math.sin(an) * R * squash, -LEG * 1.0, col)); });
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/** The slope: a ribbon over the floor along the way, in bands of two pinks, one mesh. */
function slopeGeometry(g: Game): THREE.BufferGeometry {
  const segs = Math.round(c.fwdD - c.backD) * 2, wide = c.boundA + 0.8, pos: number[] = [], col: number[] = [];
  const at = (a: number, d: number) => { const w = toWorld(c, { a, d }); return [w.x, g.groundY(w.x, w.z) + slideHeight(d) - 0.04, w.z]; };
  for (let i = 0; i < segs; i++) {
    const d0 = c.backD + (i / segs) * (c.fwdD - c.backD), d1 = c.backD + ((i + 1) / segs) * (c.fwdD - c.backD), tint = BAND[Math.floor(i / 2) % 2];
    const p = [at(-wide, d0), at(wide, d0), at(wide, d1), at(-wide, d1)];
    for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(...p[k]); col.push(tint.r, tint.g, tint.b); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // the rims of white icing along both edges, a hand high, in the same mesh
  const rims: THREE.BufferGeometry[] = [geo];
  for (let i = 0; i < segs; i += 1) {
    const d0 = c.backD + (i / segs) * (c.fwdD - c.backD), d1 = c.backD + ((i + 1) / segs) * (c.fwdD - c.backD), dm = (d0 + d1) / 2, len = d1 - d0;
    for (const sa of [-1, 1]) {
      const w = toWorld(c, { a: sa * wide, d: dm }), y = g.groundY(w.x, w.z) + slideHeight(dm) + 0.16;
      const b = new THREE.BoxGeometry(0.45, 0.4, len * 1.02).toNonIndexed();
      const slopeTilt = Math.atan2(slideHeight(d0) - slideHeight(d1), len);
      b.rotateX(slopeTilt).rotateY(c.yaw).translate(w.x, y, w.z);
      const n = b.attributes.position.count, rgb = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) RIM.toArray(rgb, k * 3);
      b.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); b.deleteAttribute('uv');
      rims.push(b);
    }
  }
  geo.deleteAttribute('uv');
  const merged = mergeGeometries(rims, false)!;
  rims.forEach((r) => r.dispose());
  return merged;
}

export function createSlide({ g, ws }: SlideHost, scope: WorldScope) {
  const heightAt = (x: number, z: number, floor: number) => floor + slideHeight(toArena(c, x, z).d);
  let slope: THREE.Mesh | null = null;

  function buildArch(i: number, n: number): Target {
    const w = toWorld(c, { a: centres(c)[i], d: SLIDE_ROW }), y = g.groundY(w.x, w.z) + slideHeight(SLIDE_ROW);
    const group = new THREE.Group(); group.position.set(w.x, y, w.z);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, transparent: true });
    const arch = new THREE.Mesh(archGeometry(), mat);
    group.add(arch);
    const tex = numberTexture(n);
    const sm = new THREE.SpriteMaterial({ map: tex ?? undefined, color: LABEL_TINT, depthTest: false, toneMapped: false, fog: false });
    const label = new THREE.Sprite(sm);
    label.scale.setScalar(LABEL); label.position.set(0, ARCH_H + 0.45 + LABEL / 2, 0); label.renderOrder = 2;
    group.add(label);
    let pop = -1;
    return {
      object: group,
      animate: (t, dt, lit, isRight) => {
        const sw = t - SWELL_FROM - i * SWELL_GAP, swell = sw > 0 && sw < SWELL_S ? 1 + Math.sin((sw / SWELL_S) * Math.PI) * 0.15 : 1;
        if (pop >= 0) {
          pop += dt;
          const u = Math.min(1, pop / POP_S);
          group.scale.set(1 + u * 0.3, 1 - u * 0.9, 1 + u * 0.3); mat.opacity = 1 - u;
          if (u >= 1) group.visible = false;
        } else group.scale.setScalar(swell);
        if (isRight && lit) { const k = 0.5 + 0.5 * Math.sin(t * 6); mat.emissive.set('#ffe9b0'); mat.emissiveIntensity = 0.2 + 0.4 * k; }
      },
      // a wrong arch crumbles: it sinks and goes thin in a puff of crumbs and sugar, and no longer holds her
      wrong: () => {
        pop = 0; sfx('pop');
        const at = group.position.clone(); at.y += 1.2;
        g.sparks.burst(at, '#e9a85a', 30, 3.2); g.sparks.burst(at, '#fff3e2', 30, 3.2);
        label.visible = false;
      },
      win: () => { group.visible = false; },
      dispose: () => { mat.dispose(); arch.geometry.dispose(); sm.dispose(); tex?.dispose(); },
    };
  }

  const view: MotionView = {
    course: c, mark: SLIDE_DAY_KEY, name: 'slide', heightAt,
    // from behind and above the slope: she slides down it, the three arches across the middle, the number over each
    camera: { look: { a: 0, d: 5.0 }, lookH: slideHeight(5.0) + 1.5, yaw: Math.PI, pitch: 0.3, dist: 5.2, cat: { a: 3, d: -0.5 } },
    target: (i, n) => buildArch(i, n),
    // she slides sitting: the sitting clip of the perches, the whole way down
    pose: (gg) => { gg.hero.play('Sit', 0.2); },
    intro: ({ scope: sc, closed, pos }) => { sc.timeout(() => sugarAhead(closed, pos, sc), 300); },
    hint: ({ scope: sc, closed, pos }) => sugarAhead(closed, pos, sc),
    win: (_ctx, right) => {
      sfx('chime');
      const p = toWorld(c, { a: centres(c)[right], d: SLIDE_ROW });
      const at = new THREE.Vector3(p.x, g.groundY(p.x, p.z) + slideHeight(SLIDE_ROW) + 1.4, p.z);
      g.sparks.burst(at, '#fff3e2', 46, 3.5);
      for (let k = 0; k < 4; k++) g.sparks.burst(at.clone().add(new THREE.Vector3((k - 1.5) * 0.7, (k % 2) * 0.6, 0)), k % 2 ? '#ffbad6' : '#ffe9b0', 14, 2.5);
    },
  };
  function sugarAhead(closed: () => boolean, pos: () => { a: number; d: number }, sc: WorldScope) {
    for (let k = 0; k < 5; k++) sc.timeout(() => {
      if (closed()) return;
      const d = Math.min(SLIDE_ROW - 3, pos().d + 1.2 + k * 1.2), p = toWorld(c, { a: pos().a, d });
      g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + slideHeight(d) + 0.4, p.z), '#fff3e2', 8, 1.2);
    }, k * 110);
  }

  const streaks = createStreaks(g, c, { count: STREAKS, len: STREAK_LEN, colour: '#fff7ee', opacity: 0.85, lowest: 0.3, highest: 2.2 });
  const glow = createHeroGlow(g);
  const dropSlope = () => { if (!slope) return; g.scene.remove(slope); slope.geometry.dispose(); (slope.material as THREE.Material).dispose(); slope = null; };
  scope.own(() => { streaks.drop(); glow(false); dropSlope(); });

  const motion = createMotion({ g, ws }, scope, view);
  return {
    play: motion.play,
    update: (dt: number) => {
      motion.update(dt);
      glow(motion.open);
      if (!motion.open) dropSlope();
      else if (!slope) {
        slope = new THREE.Mesh(slopeGeometry(g), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
        slope.receiveShadow = true; g.scene.add(slope);
      }
      // the lines of light run over the slope itself, not the floor under it
      streaks.update(motion.open, dt, (x, z) => g.groundY(x, z) + slideHeight(toArena(c, x, z).d));
    },
    get open() { return motion.open; }, debug: motion.debug,
  };
}
