/**
 * The round door in the castle wall (the customer's word of 2026-12-13: «дверь-тайник - делаем»): an iris diaphragm of
 * six leaves in a stone ring, on the wall left of the gate. Once the queen's chain is done, «Відчинити» asks one task of
 * the panel at the child's level (a pattern); solved, the leaves turn open and stay so. Inside stands a paper lantern:
 * «Запалити» gives 3 stars once, and from then on a garland of lanterns hangs across the castle front, glowing in the
 * evening and at night like every lamp (../../game/daytime.ts). Nothing wrong, no time limit; a task closed changes
 * nothing. Not a secret of the world (the Tree's gifts and the Explorer's Key count those). The world's mark
 * `castle_door` (../../game/marks.ts): `open`, `lit`.
 *
 * Three draw calls, only near the castle (NEAR): the niche with its ring (and the garland's cord once lit), the leaves,
 * the lanterns (the one in the niche and, once lit, the garland's, one instanced mesh).
 *
 * An iris diaphragm as a way of opening is taken from "GlassWorks Cameras" (MIT, see CREDITS.md); the drawing here is
 * its own: a six-sided hole that grows and turns, each side run on to the rim as the edge of one leaf over the next.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx, speaking, willSay } from '../../core/audio';
import { mat } from '../../core/style';
import { camDistance } from '../../core/tuning';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { lamp } from '../../game/daytime';
import { lanternGeometry } from '../../game/lanterns';
import { markOf, setMark } from '../../game/marks';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { levelFor, recordTask } from '../../game/skills';
import { SKILL, answerOf } from '../../game/taskviews/panel';
import { CASTLE_BOX, CASTLE_DOOR } from './layout';

export const CASTLE_DOOR_MARK = 'castle_door';
export type CastleDoorMark = 'open' | 'lit';
/** m: the leaves' reach, and the height of the door's middle over the ground. */
export const DOOR_R = 1, DOOR_Y = 1.7;
export const LEAVES = 6;
/** The hole when open, of DOOR_R: its corners stay inside the rim, so the leaves' tips are still seen round it. */
export const OPEN_SHARE = 0.84;
/** s the leaves take to open. */
export const OPENING_S = 2;
/** m: the action button's reach from the stand, where the cat notices the door, and how near the things are drawn. */
export const DOOR_SPOT_R = 2.2, NOTICE_R = 9, NEAR = 30;

/** Points of the rim between a leaf's two edges. */
const ARC = 5;
/** Vertices of one leaf (a fan of its outline) and of its gold edge. */
const LEAF_VERTS = (ARC + 2) * 3, EDGE_VERTS = 6, EDGE_W = 0.045;

/**
 * The six leaves with the hole at `share` (0 shut, 1 as wide as the door), into `pos` (xyz a vertex; the door's middle is
 * the origin): the leaves first, then their edges. The hole is a hexagon that turns by a sixth as it grows; side `i` runs
 * on past its corner to the rim - leaf `i` lies between its own side run on and the one before.
 */
export function irisPositions(share: number, pos: Float32Array = new Float32Array(LEAVES * (LEAF_VERTS + EDGE_VERTS) * 3)): Float32Array {
  const R = DOOR_R, r = Math.max(0, share) * R, step = (Math.PI * 2) / LEAVES, twist = share * step;
  const corner = (i: number): [number, number] => {
    const a = i * step + twist + step / 2, d = Math.min(R, r / Math.cos(step / 2));
    return [d * Math.cos(a), d * Math.sin(a)];
  };
  // where side `i`, run on past its corner `i`, meets the rim
  const end = (i: number): [number, number] => {
    const [x, y] = corner(i), a = i * step + twist + Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a);
    const b = x * dx + y * dy, t = -b + Math.sqrt(Math.max(0, b * b - (x * x + y * y - R * R)));
    return [x + dx * t, y + dy * t];
  };
  let n = 0;
  const put = (p: readonly [number, number], z: number) => { pos[n++] = p[0]; pos[n++] = p[1]; pos[n++] = z; };
  for (let i = 0; i < LEAVES; i++) {
    const from = corner(i - 1), a = end(i - 1), b = end(i);
    const a0 = Math.atan2(a[1], a[0]);
    let span = Math.atan2(b[1], b[0]) - a0;
    while (span < 0) span += Math.PI * 2;
    const rim: [number, number][] = [a];
    for (let k = 1; k <= ARC; k++) { const t = a0 + (span * k) / (ARC + 1); rim.push([R * Math.cos(t), R * Math.sin(t)]); }
    rim.push(b, corner(i));
    for (let k = 0; k + 1 < rim.length; k++) { put(from, 0); put(rim[k], 0); put(rim[k + 1], 0); }
  }
  for (let i = 0; i < LEAVES; i++) {
    const p = corner(i - 1), q = end(i), a = i * step + twist + Math.PI / 2;
    // the edge's width goes into its own leaf, away from the hole (the side's outward normal is at i*step + twist)
    const out = a - Math.PI / 2, wx = Math.cos(out) * EDGE_W, wy = Math.sin(out) * EDGE_W;
    const p2: [number, number] = [p[0] + wx, p[1] + wy], q2: [number, number] = [q[0] + wx * 0.4, q[1] + wy * 0.4];
    put(p, 0.012); put(q2, 0.012); put(q, 0.012);
    put(p, 0.012); put(p2, 0.012); put(q2, 0.012);
  }
  return pos;
}

/**
 * The camera's distance that keeps it out of the castle: she stands at (`x`, `z`), it looks from `yaw` and `pitch` and
 * would be `far` m off. No farther than where its line meets the footprint (a little before it).
 */
export function castleCamDist(x: number, z: number, yaw: number, pitch: number, far: number): number {
  const B = CASTLE_BOX, pad = 0.3, dx = Math.sin(yaw), dz = Math.cos(yaw);
  let from = 0, to = Infinity;
  for (const [p, d, lo, hi] of [[x, dx, B.x0 - pad, B.x1 + pad], [z, dz, B.z0 - pad, B.z1 + pad]]) {
    if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return far; continue; }
    const a = (lo - p) / d, b = (hi - p) / d;
    from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
  }
  if (from >= to) return far;
  return Math.min(far, Math.max(1.6, from / Math.cos(pitch)));
}

/** The garland's lanterns across the castle front: three swags, `x` along the wall, `y` over the door's ground. */
export function garlandPlaces(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const from = -15.6, to = -0.4, swags = 3, per = 6, w = (to - from) / swags;
  for (let s = 0; s < swags; s++) {
    for (let i = 0; i < per; i++) {
      const k = (i + 0.5) / per;
      out.push({ x: from + w * (s + k), y: 4.6 - 0.55 * Math.sin(Math.PI * k) });
    }
  }
  return out;
}

/**
 * The niche's back wall: the castle's stone in shade, warm where the lantern stands before it (`x`, `y`) - painted, the
 * light of a hiding place and no hole in the wall.
 */
function warmed(g: THREE.BufferGeometry, x: number, y: number): THREE.BufferGeometry {
  const out = painted(g, '#ffffff');
  const p = out.getAttribute('position'), c = out.getAttribute('color'), warm = new THREE.Color('#f0c08a'), shade = new THREE.Color('#7d5668'), mix = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i) - x, p.getY(i) - y) / DOOR_R;
    mix.copy(warm).lerp(shade, Math.min(1, d * 1.15)).toArray(c.array, i * 3);
  }
  return out;
}

/** A geometry painted one colour (vertex colours), ready to merge. */
function painted(g: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  flat.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = flat.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return flat;
}

/** The leaves' shades, one after the other round the door: each leaf lighter at its own edge, dark under the next. */
const TONES = ['#b58af0', '#8a5fd0', '#a173e2'];

/** The iris as one mesh's geometry, shut; its colours never change, its places are `irisPositions`. */
export function irisGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos = irisPositions(0), count = pos.length / 3;
  const colour = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  const c = new THREE.Color(), dark = new THREE.Color('#3a2466');
  for (let i = 0; i < LEAVES; i++) {
    for (let v = 0; v < LEAF_VERTS; v++) {
      // the fan's triangles: the first of each is the corner the leaf shares with the one before - in its shade
      const tri = Math.floor(v / 3), k = v % 3;
      const along = k === 0 ? 0 : (tri + k - 1) / (ARC + 2);
      c.set(TONES[i % TONES.length]).lerp(dark, 0.55 * (1 - Math.min(1, along * 1.6)));
      c.toArray(colour, (i * LEAF_VERTS + v) * 3);
    }
  }
  const edge = new THREE.Color('#ffd76a');
  for (let v = LEAVES * LEAF_VERTS; v < count; v++) edge.toArray(colour, v * 3);
  for (let v = 0; v < count; v++) normal[v * 3 + 2] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return g;
}

export interface CastleDoorHost { readonly g: Game; readonly ws: WorldState; readonly chainDone: () => boolean }

/** The walkthrough's hold (?debug only): held from the start, as the other scenes, so no piece meets it unasked. */
export const castleDoorHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'), pretend: false };

export interface CastleDoor {
  readonly spots: readonly Spot[];
  update(dt: number): void;
  readonly debug: {
    state(): { mark: CastleDoorMark | null; share: number; playing: boolean; held: boolean; shown: boolean; lanterns: number; noticed: boolean };
    stand(): { x: number; z: number };
    release(): void;
    hold(): void;
    /** As if the queen's chain were done (the block's save has it not). */
    pretend(on: boolean): void;
    /** The mark gone: the door shut, the lantern dark, no garland - as before the block. */
    reset(): void;
  };
}

export function createCastleDoor(host: CastleDoorHost, scope: WorldScope): CastleDoor {
  const { g, ws } = host;
  const D = CASTLE_DOOR;
  const ground = g.groundY(D.x, D.stand);
  const cy = ground + DOOR_Y;
  const mark = () => (markOf(ws, CASTLE_DOOR_MARK)?.v ?? null) as CastleDoorMark | null;
  const keep = (v: CastleDoorMark) => { if (setMark(ws, CASTLE_DOOR_MARK, v, dayKey(new Date()))) g.persist(); };

  // ---- the niche and its ring; lit, with the cord of the garland ----
  const places = garlandPlaces();
  const niche = (cord: boolean) => {
    const back = new THREE.CircleGeometry(DOOR_R, 24);
    back.translate(D.x, cy, D.back);
    const tube = new THREE.CylinderGeometry(DOOR_R * 1.06, DOOR_R * 1.06, D.front - D.back, 24, 1, true);
    tube.rotateX(Math.PI / 2);
    tube.translate(D.x, cy, (D.front + D.back) / 2);
    const ring = new THREE.TorusGeometry(DOOR_R * 1.06, 0.14, 8, 28);
    ring.translate(D.x, cy, D.front);
    const shelf = new THREE.BoxGeometry(0.7, 0.08, D.front - D.back - 0.12);
    shelf.translate(D.x, cy - 0.3, (D.front + D.back) / 2 - 0.06);
    const parts = [warmed(back, D.x, cy - 0.1), painted(tube, '#a9808e'), painted(ring, '#8f6bd6'), painted(shelf, '#8f6bd6')];
    if (cord) {
      // straight pieces between neighbours, from the first pole to the last
      const ends = [{ x: -16, y: 4.7 }, ...places, { x: 0, y: 4.7 }];
      for (let i = 1; i < ends.length; i++) {
        const a = ends[i - 1], b = ends[i], len = Math.hypot(b.x - a.x, b.y - a.y);
        const piece = new THREE.BoxGeometry(len, 0.03, 0.03);
        piece.rotateZ(Math.atan2(b.y - a.y, b.x - a.x));
        piece.translate((a.x + b.x) / 2, ground + (a.y + b.y) / 2 + 0.2, D.garland);
        parts.push(painted(piece, '#6a4a7a'));
      }
    }
    const out = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return out;
  };
  const nicheMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const nicheMesh = new THREE.Mesh(niche(mark() === 'lit'), nicheMat);
  nicheMesh.name = 'castle-door';

  // ---- the leaves: one mesh, its places written anew while it opens ----
  const leafGeo = irisGeometry();
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
  const leaves = new THREE.Mesh(leafGeo, leafMat);
  leaves.name = 'castle-door-leaves';
  leaves.position.set(D.x, cy, D.front - 0.06);

  // ---- the lanterns: [0] the one in the niche, the rest the garland's ----
  // the game's one paper lantern (its foot at 0): brought down by half its height, so each place is its middle
  const lanternGeo = lanternGeometry().translate(0, -0.18, 0);
  const glow = lamp(mat.own('glow', '#ffc46b', 0.05), 1);
  glow.side = THREE.DoubleSide;
  const lanterns = new THREE.InstancedMesh(lanternGeo, glow, 1 + places.length);
  lanterns.name = 'castle-lanterns';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  lanterns.setMatrixAt(0, m4.compose(v.set(D.x, cy - 0.08, (D.front + D.back) / 2), q.identity(), one));
  places.forEach((p, i) => lanterns.setMatrixAt(i + 1, m4.compose(v.set(p.x, ground + p.y, D.garland), q, one)));

  const group = new THREE.Group();
  group.add(nicheMesh, leaves, lanterns);
  group.traverse((o) => { o.userData.noSnow = true; o.castShadow = false; });
  g.scene.add(group);
  scope.own(() => {
    g.scene.remove(group);
    for (const x of [nicheMesh.geometry, leafGeo, lanternGeo, nicheMat, leafMat, glow]) x.dispose();
  });

  let share = mark() ? OPEN_SHARE : 0, opening = false, playing = false, noticed = false, gone = false;
  scope.own(() => { gone = true; });
  const drawLeaves = () => {
    const at = leafGeo.getAttribute('position') as THREE.BufferAttribute;
    irisPositions(share, at.array as Float32Array);
    at.needsUpdate = true;
    leafGeo.computeBoundingSphere();
  };
  const drawLit = () => {
    const lit = mark() === 'lit';
    lanterns.count = lit ? 1 + places.length : 1;
    glow.emissiveIntensity = lit ? 0.45 : 0.05;
    lanterns.computeBoundingSphere();
  };
  drawLeaves();
  drawLit();

  const say = (key: 'castle_door_see' | 'castle_door_opened' | 'castle_lights') => { if (willSay('hint')) void g.speech.line(key, 'hint', 6000); };
  const open = async () => {
    if (playing || mark()) return;
    playing = true;
    try {
      const skill = SKILL.pattern;
      const res = await g.task(() => g.plan.runTask('pattern', levelFor(g.save, skill), g.hooksFor('🐱'), g.rng));
      if (gone || !res.solved) return;      // closed: nothing recorded, the door waits
      recordTask(g.save, skill, res.wrong, res.helped === true, { type: 'pattern', ...answerOf(res) });
      keep('open'); g.persist();
      opening = true;
      sfx('chime');
      say('castle_door_opened');
    } finally { playing = false; }
  };
  const light = () => {
    if (mark() !== 'open') return;
    keep('lit');
    nicheMesh.geometry.dispose();
    nicheMesh.geometry = niche(true);
    drawLit();
    sfx('fanfare');
    const at = new THREE.Vector3(D.x, cy, D.front + 0.2);
    g.sparks.burst(at, '#ffd76a', 30, 2.5);
    g.addStars(3, g.above(g.hero.root.position, 1.4));
    say('castle_lights');
  };

  const stand = new THREE.Vector3(D.x, ground, D.stand);
  const free = () => !castleDoorHold.held && (castleDoorHold.pretend || host.chainDone()) && !playing && !opening;
  const spots: Spot[] = [
    { pos: stand, r: DOOR_SPOT_R, label: 'castle_door_open', on: () => free() && !mark(), run: () => { void open(); } },
    { pos: stand, r: DOOR_SPOT_R, label: 'castle_lantern_light', on: () => free() && mark() === 'open', run: light },
  ];

  // the camera's distance by the castle's walls; only its own override is ever touched (the glade's and the room's stay)
  let camSet: number | null = null;
  const camera = () => {
    if (g.camOverride !== null && g.camOverride !== camSet) { camSet = null; return; }
    const hp = g.hero.root.position, far = camDistance(g.camera.aspect);
    const d = castleCamDist(hp.x, hp.z, g.cam.yaw, g.cam.pitch, far);
    g.camOverride = camSet = d < far ? d : null;
  };
  scope.own(() => { if (camSet !== null && g.camOverride === camSet) g.camOverride = null; });

  return {
    spots,
    update(dt) {
      camera();
      const hp = g.hero.root.position;
      const d = Math.hypot(hp.x - D.x, hp.z - D.stand);
      group.visible = d < NEAR;
      if (opening) {
        share = Math.min(OPEN_SHARE, share + (dt / OPENING_S) * OPEN_SHARE);
        drawLeaves();
        if (share >= OPEN_SHARE) opening = false;
      }
      if (!noticed && d < NOTICE_R && free() && !mark() && !g.busy && !speaking()) { noticed = true; say('castle_door_see'); }
    },
    debug: {
      state: () => ({ mark: mark(), share, playing, held: castleDoorHold.held, shown: group.visible, lanterns: lanterns.count, noticed }),
      stand: () => ({ x: D.x, z: D.stand }),
      release: () => { castleDoorHold.held = false; },
      hold: () => { castleDoorHold.held = true; },
      pretend: (on) => { castleDoorHold.pretend = on; },
      reset: () => {
        if (ws.marks) delete ws.marks[CASTLE_DOOR_MARK];
        castleDoorHold.pretend = false;
        share = 0; opening = false; noticed = false;
        nicheMesh.geometry.dispose();
        nicheMesh.geometry = niche(false);
        drawLeaves(); drawLit(); g.persist();
      },
    },
  };
}
