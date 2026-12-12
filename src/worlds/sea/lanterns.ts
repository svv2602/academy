/**
 * «Вогники під кригою» - the winter request of the sea (WORLD-31, docs/worlds/seasons.md «Просьбы сезона»): "numbers in
 * order" played in the water before Iskorka, as the fox's snowman is in the first world (src/game/worldtasks/snowman.ts),
 * the description the panel's (`tasks/order.ts`). The lanterns hang unlit in one shallow arc, each over its number (no number
 * stands before another one's); a tap on a lantern or on its number (by the distance on the screen) answers with its number: the right one rises onto the next place of the garland and
 * lights, a wrong one rocks and stays (nothing is taken away). All are of one size: the size says nothing of the answer.
 * Solved, the garland stays as one mesh (`buildLanternGarland`) - a draw call, not five.
 *
 * The hint goes by the rungs of the description: the way said only, then the lanterns lit one by one from the smallest
 * (`track`), then the next one pulses (`pulseNext`). Like every show of a task it draws no random numbers.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WorldScope } from '../../game/scope';
import { order, type OrderSpec } from '../../game/tasks/order';
import { hintOf, type ShownHint } from '../../game/taskviews/flow';
import type { TaskHooks } from '../../game/taskviews/panel';
import { numberTexture } from '../../core/canvas-text';
import { taskCore, type WorldTaskShow } from '../../game/worldtasks/core';

/** Where the middle of the rows of lanterns is and the direction the child looks across them, in radians. */
export interface LanternsPlace { x: number; z: number; facing: number }

export interface LanternsOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a lantern on the screen, in pixels. */
  reach: number;
  scope: WorldScope;
  /** Solved: the lanterns of the task go, the world hangs its garland (`buildLanternGarland`) of as many, `n`. */
  keep?(n: number): void;
}

export interface Lanterns extends WorldTaskShow {
  /** The lanterns in the order of `shown`; each holds its number in `userData.n` and, once up, its place in `userData.at`. */
  readonly lanterns: readonly THREE.Mesh[];
  /** The places of the garland, from the left as she looks. */
  readonly places: readonly THREE.Vector3[];
}

const GAP = 0.8;           // m between two lanterns of the arc
const BACK = 0.5;          // m the ends of the arc are behind its middle's place `at`
const ARC = 0.35;          // m the middle of the arc is farther from her than its ends
const LABEL = 0.5;         // m: the sprite of a number
const LABEL_UP = -0.6;     // m: the number under its lantern
const LABEL_R = LABEL * 56 / 128;   // m: the round card on the sprite (src/core/canvas-text.ts numberTexture)
/** m: a lantern's size for a finger (tools/world-pass.mjs MIN_TAP_PX). */
export const LANTERN_R = 0.34;
const TAP_UP = 0.05;
/** m from the middle of the rows to the garland, and the garland's height over the floor. */
export const AHEAD = 1.6;
export const GARLAND_Y = 1.7;
const PLACE_GAP = 0.78;
/** m a lantern of the arc hangs over the floor: its number is clear of the sand. */
const HANG = 0.95;
const RISE = 0.7;          // s of game time a lantern takes to rise onto its place
/** The warm light in the glass of a lantern: waiting, and lit. */
export const UNLIT = 0.12, LIT = 0.6;

/** The colours of the lanterns by their places (never their numbers: the colour says nothing of the answer). */
const BODY = ['#f0628f', '#f58a45', '#9d6fe0', '#35b9a5', '#4f8fe8'] as const;
const CAP = '#6a4ba6', GLASS = '#f2bd55', GOLD = '#f0b93a';
/** A number's white card as it is blurs over the bloom's threshold this close to the camera: held under it. */
const LABEL_TINT = '#d4d4d4';

/** A part of a lantern in one colour (vertex colours), for one material; `glow` 1 - the glass, lit from inside. */
function part(g: THREE.BufferGeometry, color: string, glow = 0): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g.clone();
  p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  p.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  g.dispose();
  return p;
}

/**
 * A lantern about 0.9 m tall, as the sticker's: a foot, an eight-sided glass between four posts of its colour, a wide
 * roof with a knob and a big golden ring to hang it by (the ring faces +z: turn it to the viewer).
 */
export function lanternGeometry(colour: string): THREE.BufferGeometry {
  const posts = [0, 1, 2, 3].map((i) => {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    return part(new THREE.BoxGeometry(0.055, 0.36, 0.055).translate(Math.sin(a) * 0.18, -0.02, Math.cos(a) * 0.18), colour);
  });
  const g = mergeGeometries([
    part(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 8).translate(0, -0.31, 0), CAP),
    part(new THREE.CylinderGeometry(0.22, 0.19, 0.09, 8).translate(0, -0.235, 0), colour),
    part(new THREE.CylinderGeometry(0.165, 0.165, 0.36, 8).translate(0, -0.02, 0), GLASS, 1),
    ...posts,
    part(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8).translate(0, 0.18, 0), CAP),
    part(new THREE.CylinderGeometry(0.08, 0.25, 0.13, 8).translate(0, 0.27, 0), colour),
    part(new THREE.SphereGeometry(0.055, 8, 5).translate(0, 0.36, 0), CAP),
    part(new THREE.TorusGeometry(0.12, 0.032, 5, 14).translate(0, 0.51, 0), GOLD),
  ])!;
  g.computeVertexNormals();
  return g;
}

/** The places of `n` lanterns of the garland before `at`: across the view, hanging a little lower in the middle. */
export function garlandPlaces(at: LanternsPlace, n: number, groundY: (x: number, z: number) => number): THREE.Vector3[] {
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), sx = Math.cos(at.facing), sz = -Math.sin(at.facing);
  const cx = at.x + fx * AHEAD, cz = at.z + fz * AHEAD;
  return Array.from({ length: n }, (_, i) => {
    // from her left to her right: facing +z, the screen's left is +x
    const off = ((n - 1) / 2 - i) * PLACE_GAP, sag = 0.16 * (1 - Math.abs(off) / (((n - 1) / 2) * PLACE_GAP || 1));
    const x = cx + sx * off, z = cz + sz * off;
    return new THREE.Vector3(x, groundY(cx, cz) + GARLAND_Y - sag, z);
  });
}

/** One material for a whole lantern: its light (`emissiveIntensity`) is in the glass alone, by the attribute `glow`. */
const lanternMaterial = (lit: number) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffd27a', emissiveIntensity: lit, roughness: 0.7 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = glow;');
    sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vGlow;');
  };
  m.customProgramCacheKey = () => 'sea-lantern';
  m.userData.noSnow = true;
  return m;
};

/** The made garland: all the lanterns lit and their string, one mesh. */
export function buildLanternGarland(scene: THREE.Scene, at: LanternsPlace, n: number, groundY: (x: number, z: number) => number): THREE.Mesh {
  const places = garlandPlaces(at, n, groundY);
  const parts = places.map((p, i) => lanternGeometry(BODY[i % BODY.length]).rotateY(at.facing + Math.PI).translate(p.x, p.y, p.z));
  const string = new THREE.CatmullRomCurve3(places.map((p) => p.clone().setY(p.y + 0.63)));
  parts.push(part(new THREE.TubeGeometry(string, 24, 0.014, 4), '#3b5a8a'));
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, lanternMaterial(LIT));
  mesh.name = 'sea-winter-lanterns';
  mesh.userData.noSnow = true;
  mesh.castShadow = false; mesh.receiveShadow = false;
  scene.add(mesh);
  return mesh;
}

export function showLanternsInWorld(scene: THREE.Scene, spec: OrderSpec, at: LanternsPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: LanternsOptions): Lanterns {
  const st = order.start(spec), { shown, sorted } = spec.body;
  const group = new THREE.Group();
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), sx = Math.cos(at.facing), sz = -Math.sin(at.facing);
  const ground = (x: number, z: number) => o.groundY(x, z);
  const places = garlandPlaces(at, sorted.length, o.groundY);

  // where the next lantern goes: a ring of light
  const ghostGeo = new THREE.TorusGeometry(LANTERN_R, 0.025, 8, 24);
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.7, depthWrite: false });
  const ghost = new THREE.Mesh(ghostGeo, ghostMat);
  group.add(ghost);

  const geos: THREE.BufferGeometry[] = [], textures: THREE.Texture[] = [];
  const half = ((shown.length - 1) / 2) * GAP || 1;
  const lanterns = shown.map((n, i) => {
    // from her left to her right, as the garland
    const off = ((shown.length - 1) / 2 - i) * GAP, back = BACK - ARC * (1 - (off / half) ** 2);
    const x = at.x + sx * off - fx * back, z = at.z + sz * off - fz * back;
    const geo = lanternGeometry(BODY[i % BODY.length]).rotateY(at.facing + Math.PI);
    geos.push(geo);
    const l = new THREE.Mesh(geo, lanternMaterial(UNLIT));
    l.position.set(x, ground(x, z) + HANG, z);
    l.userData = { n, home: l.position.clone(), at: -1 };
    const tex = numberTexture(n);
    if (tex) {
      textures.push(tex);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: LABEL_TINT, depthTest: false, toneMapped: false, fog: false }));
      label.scale.setScalar(LABEL); label.position.y = LABEL_UP; label.renderOrder = 2;
      l.add(label);
    }
    group.add(l);
    return l;
  });

  const cd = (AHEAD - BACK) / 2;
  const center = new THREE.Vector3(at.x + fx * cd, ground(at.x, at.z) + 0.5, at.z + fz * cd);
  scene.add(group);
  hooks.prompt(spec.prompt);

  const rises = new Map<THREE.Mesh, { from: THREE.Vector3; to: THREE.Vector3; t: number }>();
  const rock = new Map<THREE.Mesh, number>();
  let pulse: THREE.Mesh | null = null, tracking: { t: number } | null = null, time = 0;
  const left = () => lanterns.filter((l) => (l.userData.at as number) < 0);
  const tapPoint = (l: THREE.Mesh) => l.position.clone().setY(l.position.y + TAP_UP);
  const numberPoint = (l: THREE.Mesh) => l.position.clone().setY(l.position.y + LABEL_UP);
  const hint: ShownHint | null = hintOf(spec.hint, null, {
    track: () => { tracking = { t: time }; },
    pulseNext: () => { pulse = lanterns.find((l) => l.userData.n === order.solution(spec, st)[0]) ?? null; },
  });
  const free = () => {
    scene.remove(group);
    for (const g of [...geos, ghostGeo]) g.dispose();
    ghostMat.dispose();
    for (const l of lanterns) (l.material as THREE.Material).dispose();
    for (const t of textures) t.dispose();
  };
  const placeGhost = () => {
    ghost.visible = st.next < places.length;
    if (!ghost.visible) return;
    ghost.position.copy(places[st.next]);
    ghost.rotation.y = at.facing;
  };
  placeGhost();
  const core = taskCore(o.scope, hooks, hint, (solved) => {
    pulse = null; tracking = null;
    if (solved) o.keep?.(sorted.length);
    free();
  });

  function pick(l: THREE.Mesh) {
    if (!core.alive || (l.userData.at as number) >= 0) return;
    const out = order.answer(spec, st, l.userData.n as number);
    if (out === 'ignored') return;
    if (out === 'wrong') { rock.set(l, -1); void core.mistake(); return; }
    const i = st.next - 1;
    l.userData.at = i;
    rises.set(l, { from: l.position.clone(), to: places[i].clone(), t: -1 });
    for (const c of l.children) c.visible = false;     // on the garland its number is not needed: the order is made
    pulse = null; tracking = null;
    placeGhost();
    hooks.good();
    if (out === 'right') core.solve(RISE * 1000 + 500);
  }
  const solve = () => { for (const n of order.solution(spec, st)) { const l = lanterns.find((x) => x.userData.n === n && (x.userData.at as number) < 0); if (l) pick(l); } };

  return {
    kind: 'lanterns', done: core.done, center, lanterns, places, facing: at.facing,
    extent: {
      side: Math.max(...[...lanterns.map((l) => l.position), ...places].map((p) => Math.abs((p.x - center.x) * sx + (p.z - center.z) * sz))) + 0.45,
      depth: Math.max(...[...lanterns.map((l) => l.position), ...places].map((p) => Math.abs((p.x - center.x) * fx + (p.z - center.z) * fz))) + 0.45,
    },
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: THREE.Mesh | null = null, bd = o.reach;
      for (const l of left()) { const d = Math.min(screenDist(tapPoint(l)), screenDist(numberPoint(l))); if (d < bd) { bd = d; best = l; } }
      if (best) pick(best);
      return true;
    },
    solve,
    wrong: () => {
      if (!core.alive) return false;
      const want = order.solution(spec, st)[0];
      const l = left().find((x) => x.userData.n !== want);
      if (!l) return false;
      pick(l);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'lanterns', phase: core.phase, wrongs: core.wrongs, moves: st.next, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => (core.alive ? left().map((l) => ({ pos: tapPoint(l), right: l.userData.n === order.solution(spec, st)[0], r: LANTERN_R, lit: l === pulse })) : []),
    // the round cards of the numbers, in the order of `targets()`: seen whole, none before another
    shown: () => (core.alive ? left().map((l) => ({ pos: numberPoint(l), r: LABEL_R })) : []),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      for (const [l, h] of rises) {
        if (h.t < 0) h.t = t;
        const k = Math.min(1, (t - h.t) / RISE);
        l.position.lerpVectors(h.from, h.to, k).y += Math.sin(k * Math.PI) * 0.35;
        (l.material as THREE.MeshStandardMaterial).emissiveIntensity = UNLIT + (LIT - UNLIT) * k;
        if (k >= 1) rises.delete(l);
      }
      for (const [l, r] of rock) {
        const t0 = r < 0 ? t : r;
        if (r < 0) rock.set(l, t);
        const k = t - t0;
        l.rotation.z = k < 0.5 ? Math.sin(k * 30) * 0.25 * (1 - k / 0.5) : 0;
        if (k >= 0.5) rock.delete(l);
      }
      const rest = sorted.filter((n) => left().some((l) => l.userData.n === n));
      const lit = tracking ? rest[Math.floor((t - tracking.t) / 0.6)] : undefined;
      if (tracking && lit === undefined) tracking = null;
      for (const l of left()) {
        (l.material as THREE.MeshStandardMaterial).emissiveIntensity = l.userData.n === lit ? LIT : UNLIT;
        if (!rises.has(l)) {
          l.scale.setScalar(l === pulse ? 1 + 0.14 * (0.5 + 0.5 * Math.sin(t * 6)) : 1);
          l.position.y = (l.userData.home as THREE.Vector3).y + Math.sin(t * 1.6 + (l.userData.n as number)) * 0.04;
        }
      }
      ghostMat.opacity = 0.45 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3));
    },
  };
}
