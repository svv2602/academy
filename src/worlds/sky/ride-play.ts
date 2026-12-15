/**
 * The cloud ride in the Sky Islands (./ride.ts has the place): a small cloud runs on in the open sky, three arches of
 * cloud puffs stand across it with a number over each. The sky has no draw call to spare, so the game is four calls: the cloud,
 * the three arches (one InstancedMesh), the three numbers (one mesh, one texture) and the lines of wind (one line mesh).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { centres, toWorld } from '../../game/motion/course';
import { createHeroGlow, createStreaks } from '../../game/motion/extras';
import { createLabels } from '../../game/motion/labels';
import { createMotion, type MotionView, type Target } from '../../game/motion/play';
import type { WorldScope } from '../../game/scope';
import { ARCH_H, LABEL_GAP, LABEL_SIZE, RIDE_COURSE, RIDE_ROW, RIDE_TOP, VIEW } from './ride';

/** The mark of the world that says the ride was played today (one star a day). */
export const RIDE_DAY_KEY = 'ride';
const c = RIDE_COURSE;
// «white» is kept under the bloom's threshold (a pure white blurs over its neighbours at q2: the numbers and the arches were lost in it)
const
  // the arches: light with a pink-blue tint, under the bloom's threshold; the side clouds: bluish white with shadows, so that their shape is seen
  ARCH_A = new THREE.Color('#f2b8da'), ARCH_B = new THREE.Color('#a8c8f0'), SIDE = new THREE.Color('#c3d1ea'), SIDE_SHADE = new THREE.Color('#a9b9db'), BEADS = ['#ff8fb8', '#8fd0ff', '#ffe27a', '#b79bff', '#8fe3a6'].map((h) => new THREE.Color(h));
const LABEL_TINT = '#d6d0c0';
const SWELL_FROM = 0.5, SWELL_GAP = 0.45, SWELL_S = 0.5, POP_S = 0.35;
const STREAKS = 60, STREAK_LEN = 2.2;

export interface RideHost { readonly g: Game; readonly ws: WorldState }

function tint(geo: THREE.BufferGeometry, col: THREE.Color): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo, n = out.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(rgb, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); out.deleteAttribute('uv');
  return out;
}
const puff = (r: number, x: number, y: number, z: number, col: THREE.Color) => tint(new THREE.SphereGeometry(r, 8, 6).translate(x, y, z), col);

/** The arch of cloud puffs: two stacks of puffs and a round of them over the opening, a few coloured beads on the front. */
function archGeometry(): THREE.BufferGeometry {
  const R = c.open / 2 + 0.3, legH = Math.max(0.1, ARCH_H - 0.7 - R * 0.85), parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (let k = 0; k <= 3; k++) parts.push(puff(0.48 - k * 0.02, sx * R, 0.35 + k * (legH / 3), 0, k % 2 ? ARCH_A : ARCH_B));
  const N = 14;
  for (let k = 0; k <= N; k++) { const an = (k / N) * Math.PI; parts.push(puff(0.45 + 0.07 * Math.sin(k * 1.7), Math.cos(an) * R, legH + 0.35 + Math.sin(an) * R * 0.85, 0, k % 2 ? ARCH_A : ARCH_B)); }
  BEADS.forEach((col, k) => { const an = ((k + 0.5) / BEADS.length) * Math.PI; parts.push(puff(0.24, Math.cos(an) * R, legH + 0.35 + Math.sin(an) * R * 0.85, -0.4, col)); });
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/** The rainbow road she rides: seven soft lanes along the way, white fat puffs along both edges and under it, far clouds to fly past, one mesh. */
const RAINBOW = ['#ff9aa8', '#ffc08a', '#ffe48a', '#a8e6a1', '#8fd3ff', '#a9a8ff', '#d9a8ff'].map((h) => new THREE.Color(h));
function cloudGeometry(): THREE.BufferGeometry {
  const w = c.boundA + 1.4, a = c.backD - 1.5, b = c.fwdD + 1.5, parts: THREE.BufferGeometry[] = [];
  // the lanes: flat strips along the way, a hair apart in height so that they do not fight; a little roundness across
  const lane = (2 * w) / RAINBOW.length;
  RAINBOW.forEach((col, k) => {
    const x0 = -w + k * lane, y = RIDE_TOP - 0.03 + (k % 2) * 0.004;
    const geo = new THREE.PlaneGeometry(lane, b - a).rotateX(-Math.PI / 2).translate(x0 + lane / 2, y, (a + b) / 2);
    parts.push(tint(geo.toNonIndexed(), col));
  });
  const place = (aa: number, dd: number, r: number, y: number, col: THREE.Color) => parts.push(puff(r, aa, y, dd, col));
  // the white edges: fat puffs along both sides, in two sizes by turns
  for (let k = 0; k < 14; k++) {
    const d = a + 0.6 + (k / 13) * (b - a - 1.2);
    place(-w - 0.2, d, 0.85 + 0.3 * (k % 2), RIDE_TOP - 0.15, k % 3 ? SIDE : SIDE_SHADE); place(w + 0.2, d, 0.85 + 0.3 * ((k + 1) % 2), RIDE_TOP - 0.15, k % 3 ? SIDE : SIDE_SHADE);
  }
  for (let k = 0; k < 7; k++) { const aa = -w + (k / 6) * 2 * w; place(aa, a + 0.3, 0.9, RIDE_TOP - 0.2, SIDE); place(aa, b - 0.3, 0.9, RIDE_TOP - 0.2, SIDE); }
  // under the road: big puffs, so that it rides on a bank of cloud
  for (let k = 0; k < 7; k++) place(-w * 0.7 + k * (w * 1.4 / 6), (a + b) / 2 + Math.sin(k * 2.7) * 4, 1.5, RIDE_TOP - 1.4, SIDE_SHADE);
  // far clouds to fly past: lumps of three puffs, on both sides and ahead, below the road and level with it
  for (let k = 0; k < 16; k++) {
    const side = k % 2 ? 1 : -1, off = 9 + ((k * 5) % 7) * 3, d = 6 + ((k * 7) % 11) * 3.2, y = RIDE_TOP - 3 - ((k * 3) % 5) * 1.6, r = 1.8 + ((k * 3) % 4) * 0.5;
    for (let j = 0; j < 3; j++) place(side * off + (j - 1) * r * 0.9, d + (j % 2) * r * 0.4, r * (j === 1 ? 1.2 : 0.9), y + (j === 1 ? 0.5 : 0), k % 3 ? SIDE : SIDE_SHADE);
  }
  const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

export function createRide({ g, ws }: RideHost, scope: WorldScope) {
  const floorAt = () => RIDE_TOP;
  let cloud: THREE.Mesh | null = null, arches: THREE.InstancedMesh | null = null, labels: ReturnType<typeof createLabels> | null = null;
  const stateOf = [{ pop: -1, shown: true }, { pop: -1, shown: true }, { pop: -1, shown: true }];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const archAt = (i: number) => { const w = toWorld(c, { a: centres(c)[i], d: RIDE_ROW }); return new THREE.Vector3(w.x, RIDE_TOP, w.z); };
  let group: THREE.Group | null = null;

  /** The shared meshes, made at the first target of a game; the first target's object carries them. */
  function shared(numbers: number[]) {
    group = new THREE.Group();
    cloud = new THREE.Mesh(cloudGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
    cloud.position.set(c.x, 0, c.z); cloud.rotation.y = c.yaw;
    arches = new THREE.InstancedMesh(archGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 3);
    arches.frustumCulled = false; arches.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    labels = createLabels(g.camera, numbers, LABEL_SIZE, LABEL_TINT);
    group.add(cloud, arches, labels.mesh);
    for (let i = 0; i < 3; i++) setArch(i, 1);
    return group;
  }
  function setArch(i: number, s: number) {
    const p = archAt(i);
    m4.compose(ps.copy(p), q, sc.set(s, s, s)); arches!.setMatrixAt(i, m4); arches!.instanceMatrix.needsUpdate = true;
  }

  function buildArch(i: number, numbers: readonly number[]): Target {
    const holder = new THREE.Group();
    if (i === 0) holder.add(shared([...numbers]));
    const st = stateOf[i]; st.pop = -1; st.shown = true;
    return {
      object: holder,
      animate: (t, dt, _lit, _isRight) => {
        const sw = t - SWELL_FROM - i * SWELL_GAP, swell = sw > 0 && sw < SWELL_S ? 1 + Math.sin((sw / SWELL_S) * Math.PI) * 0.12 : 1;
        let s = swell;
        if (st.pop >= 0) { st.pop += dt; const u = Math.min(1, st.pop / POP_S); s = Math.max(0.001, 1 - u); }
        setArch(i, s);
        const top = archAt(i); top.y += ARCH_H + LABEL_GAP + LABEL_SIZE / 2;
        if (st.shown) labels!.place(i, top); else labels!.hide(i);
      },
      // a wrong arch puffs away in a burst of cloud and no longer holds her
      wrong: () => {
        st.pop = 0; st.shown = false; sfx('pop');
        const at = archAt(i); at.y += 1.4;
        g.sparks.burst(at, '#ffffff', 36, 3.2); g.sparks.burst(at, '#cfe3ff', 24, 2.6);
      },
      win: () => { st.shown = false; st.pop = 0; },
      dispose: () => { if (i === 0) { arches?.geometry.dispose(); (arches?.material as THREE.Material | undefined)?.dispose(); arches?.dispose(); cloud?.geometry.dispose(); (cloud?.material as THREE.Material | undefined)?.dispose(); labels?.dispose(); cloud = arches = null; labels = null; group = null; } },
    };
  }

  const view: MotionView = {
    course: c, mark: RIDE_DAY_KEY, name: 'ride', camera: VIEW, floorAt, heightAt: () => RIDE_TOP,
    target: (i, _n, all) => buildArch(i, all),
    // she sits on the cloud and is carried
    pose: (gg) => { gg.hero.play('Sit', 0.2); },
    intro: ({ scope: sc, closed, pos }) => { sc.timeout(() => puffsAhead(closed, pos, sc), 300); },
    hint: ({ scope: sc, closed, pos }) => puffsAhead(closed, pos, sc),
    win: (_ctx, right) => {
      sfx('chime');
      const at = archAt(right); at.y += 1.6;
      g.sparks.burst(at, '#ffd6ec', 24, 3.0);
      for (let k = 0; k < 4; k++) g.sparks.burst(at.clone().add(new THREE.Vector3((k - 1.5) * 0.7, (k % 2) * 0.6, 0)), k % 2 ? '#ff8fb8' : '#ffe27a', 14, 2.5);
    },
  };
  function puffsAhead(closed: () => boolean, pos: () => { a: number; d: number }, sc: WorldScope) {
    for (let k = 0; k < 5; k++) sc.timeout(() => {
      if (closed()) return;
      const d = Math.min(RIDE_ROW - 3, pos().d + 1.2 + k * 1.2), p = toWorld(c, { a: pos().a, d });
      g.sparks.burst(new THREE.Vector3(p.x, RIDE_TOP + 0.4, p.z), '#ffffff', 8, 1.2);
    }, k * 110);
  }

  const streaks = createStreaks(g, c, { count: STREAKS, len: STREAK_LEN, colour: '#ffffff', opacity: 0.85, lowest: 0.3, highest: 2.4 });
  const glow = createHeroGlow(g, 0.06);
  scope.own(() => { streaks.drop(); glow(false); });

  const motion = createMotion({ g, ws }, scope, view);
  return {
    play: motion.play,
    update: (dt: number) => { motion.update(dt); glow(motion.open); streaks.update(motion.open, dt, floorAt); },
    get open() { return motion.open; }, debug: motion.debug,
  };
}
