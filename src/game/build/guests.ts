/**
 * The guests of «Моя галявина» (PLAY-68; the customer's «по гостям - 2», 2026-12-06): a rabbit (the carrot's), a mouse (the
 * pumpkin's), a tit (the sunflower's), a snail (the strawberry's) - nameless little ones, shapes of our own in the look of
 * the fairies' valley. The place decides where they go, the bowl and their joy; here only their bodies and how they move.
 *
 * A guest is its own group, facing +z, its feet at 0: a body that does not move and one or two parts that do (a head, the
 * ears, a tail, a shell), each one mesh of vertex colours on one shared material - two or three draw calls a guest, two of
 * them casting a shadow. `pose(p, t)` sets the parts for the pose `p` at `t` seconds of game time, from nothing but `t`:
 * the same `t` gives the same frame, a slow frame only steps further. The root is the place's: the pose moves only what
 * is under it (a hop lifts the inner group, never the root).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { propMaterial } from '../../core/materials';

export const GUESTS = ['rabbit', 'mouse', 'tit', 'snail'] as const;
export type GuestId = (typeof GUESTS)[number];
/**
 * The same poses for every guest; what each means is the kind's (a snail does not hop: `hop` is its `stand`). `eat`: the
 * nose down to the bowl and a chew (a tit pecks), a cycle a second; `joy`: fed, a short hop with a sway (a snail rocks its
 * shell and horns), a cycle of JOY_S, as many as the place wants.
 */
export type GuestPose = 'stand' | 'hop' | 'walk' | 'eat' | 'joy';
export const GUEST_POSES: readonly GuestPose[] = ['stand', 'hop', 'walk', 'eat', 'joy'];
/** Seconds of one cycle of joy. */
export const JOY_S = 1.2;
export interface Guest {
  readonly root: THREE.Group;
  pose(p: GuestPose, t: number): void;
  dispose(): void;
}

// ---- the parts: a round or a cone of one colour, moved into place; non-indexed, a colour a vertex, no uv ----
type Part = THREE.BufferGeometry;
const coloured = (g: THREE.BufferGeometry, colour: string): Part => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
};
/** A round of radius r squashed by (sx, sy, sz), at (x, y, z), tilted by rx about x. */
const ball = (r: number, [x, y, z]: readonly number[], colour: string, [sx, sy, sz]: readonly number[] = [1, 1, 1], rx = 0) =>
  coloured(new THREE.SphereGeometry(r, 12, 8).scale(sx, sy, sz).rotateX(rx).translate(x, y, z), colour);
const cone = (r: number, h: number, [x, y, z]: readonly number[], colour: string, rx = 0, rz = 0) =>
  coloured(new THREE.ConeGeometry(r, h, 8).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), colour);
const stick = (r: number, h: number, [x, y, z]: readonly number[], colour: string, rx = 0, rz = 0) =>
  coloured(new THREE.CylinderGeometry(r, r, h, 6).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), colour);
const merge = (parts: Part[]) => mergeGeometries(parts, false)!;
/** Two eyes on a head facing +z: dark, with a white spark - at half the width `w` apart, `y` up, `z` forward. */
const eyes = (r: number, w: number, y: number, z: number) =>
  [-1, 1].flatMap((s) => [ball(r, [s * w, y, z], '#2b2233'), ball(r * 0.35, [s * w + r * 0.3, y + r * 0.35, z + r * 0.8], '#ffffff')]);

const INK = '#2b2233', PINK = '#ffb3c7';
/** A moving part: its geometry built about its own pivot, and where the pivot stands on the body. */
interface Moving { name: string; geo: Part; at: [number, number, number]; shadow?: boolean }
interface Kind { body: Part; moving: Moving[] }

function rabbit(): Kind {
  const fur = '#e9ddd0', light = '#fffaf3';
  return {
    body: merge([
      ball(0.15, [0, 0.15, -0.02], fur, [1, 0.95, 1.15]), ball(0.1, [0, 0.13, 0.08], light, [1, 1, 0.8]),     // the body, the belly
      ball(0.06, [0, 0.14, -0.19], '#ffffff'),                                                              // the tail
      ...[-1, 1].map((s) => ball(0.07, [s * 0.1, 0.05, -0.04], fur, [0.8, 0.6, 1.5])),                       // the hind feet
      ...[-1, 1].map((s) => ball(0.035, [s * 0.06, 0.035, 0.13], fur, [1, 1, 1.4])),                         // the fore paws
    ]),
    moving: [
      { name: 'head', at: [0, 0.27, 0.1], shadow: true, geo: merge([
        ball(0.11, [0, 0.03, 0.02], fur, [1.05, 0.95, 1]), ball(0.05, [0, -0.01, 0.1], light, [1.2, 0.9, 0.8]),
        ball(0.018, [0, 0.02, 0.135], PINK), ...eyes(0.022, 0.06, 0.06, 0.09),
      ]) },
      // the ears: their pivot on top of the head, they twitch about it
      { name: 'ears', at: [0, 0.37, 0.09], geo: merge([-1, 1].flatMap((s) => [
        ball(0.038, [s * 0.045, 0.12, 0], fur, [0.75, 3.2, 0.45], 0), ball(0.022, [s * 0.045, 0.12, 0.012], PINK, [0.7, 3.4, 0.3]),
      ]).map((g, i) => g.rotateZ((i < 2 ? -1 : 1) * 0.16))) },
    ],
  };
}

/** A mouse's tail: four links, each from the end of the one before, back along -z and curling up. */
function tailChain(): Part {
  const links: Part[] = [], at = [0, 0, 0], len = 0.07;
  for (let i = 0; i < 4; i++) {
    const rx = -1.45 + i * 0.22;                     // a stick along +y tipped back: rx of -pi/2 lies along -z
    links.push(stick(0.008 - i * 0.0012, len, at, PINK, rx));
    at[1] += Math.cos(rx) * len; at[2] += Math.sin(rx) * len;
  }
  return merge(links);
}

function mouse(): Kind {
  const fur = '#b8aca0', light = '#efe6dc';
  return {
    body: merge([
      ball(0.1, [0, 0.09, -0.02], fur, [0.95, 0.85, 1.35]), ball(0.065, [0, 0.07, 0.05], light, [1, 0.9, 0.9]),
      ...[-1, 1].flatMap((s) => [ball(0.03, [s * 0.06, 0.02, -0.06], PINK, [0.9, 0.5, 1.4]), ball(0.022, [s * 0.05, 0.02, 0.07], PINK, [1, 0.6, 1.3])]),
    ]),
    moving: [
      { name: 'head', at: [0, 0.12, 0.1], shadow: true, geo: merge([
        ball(0.07, [0, 0, 0.03], fur, [0.9, 0.85, 1.25]), ball(0.016, [0, -0.005, 0.12], PINK), ...eyes(0.016, 0.035, 0.025, 0.07),
        ...[-1, 1].flatMap((s) => [ball(0.045, [s * 0.055, 0.07, -0.01], fur, [1, 1, 0.3]), ball(0.032, [s * 0.055, 0.07, 0.0], PINK, [1, 1, 0.2])]),
        ...[-1, 1].flatMap((s) => [0.012, -0.008].map((dy) => stick(0.0025, 0.07, [s * 0.015, -0.005 + dy, 0.11], INK, 0, s * (1.3 + dy * 10)))),
      ]) },
      // the tail: a long thin curve from its root at the back, swaying about it
      { name: 'tail', at: [0, 0.06, -0.15], geo: tailChain() },
    ],
  };
}

function tit(): Kind {
  const back = '#8fb85a', belly = '#ffd84d', cap = '#4a7fd1';
  return {
    body: merge([
      ball(0.085, [0, 0.12, 0], belly, [0.95, 1, 1.2], -0.3), ball(0.075, [0, 0.135, -0.02], back, [1, 0.85, 1.15], -0.3),
      stick(0.008, 0.06, [-0.012, 0.075, 0], belly), ...[-1, 1].map((s) => stick(0.005, 0.05, [s * 0.025, 0, 0.01], '#6b6f80')),
      ...[-1, 1].map((s) => ball(0.05, [s * 0.065, 0.14, -0.02], cap, [0.35, 0.7, 1.4], -0.4)),         // the wings
      cone(0.035, 0.11, [0, 0.12, -0.08], cap, -2.2),                                                  // the tail
    ]),
    moving: [
      { name: 'head', at: [0, 0.2, 0.05], shadow: true, geo: merge([
        ball(0.06, [0, 0.02, 0], '#ffffff'), ball(0.062, [0, 0.045, -0.005], cap, [1, 0.6, 1]),
        stick(0.003, 0.12, [0, 0.005, 0.0], INK, 0, Math.PI / 2).translate(0.06, 0, 0),                    // the dark eye line
        cone(0.014, 0.04, [0, 0.01, 0.05], INK, Math.PI / 2), ...eyes(0.012, 0.042, 0.022, 0.04),
      ]) },
    ],
  };
}

function snail(): Kind {
  const skin = '#e8d3a8', shell = '#d7905e', stripe = '#a8673f';
  return {
    body: merge([
      ball(0.06, [0, 0.03, 0], skin, [1, 0.5, 2.6]),                                                     // the foot
      ball(0.045, [0, 0.07, 0.12], skin, [1, 1.1, 1]), ...eyes(0.012, 0.022, 0.08, 0.155),               // the head
    ]),
    moving: [
      // the shell: a coil of three rounds and its stripe, rocking about its foot
      { name: 'shell', at: [0, 0.05, -0.03], shadow: true, geo: merge([
        ball(0.085, [0, 0.07, 0], shell, [0.6, 1, 1]), ball(0.055, [0.004, 0.08, 0.02], stripe, [0.62, 1, 1]),
        ball(0.032, [0.006, 0.085, 0.03], shell, [0.66, 1, 1]),
      ]) },
      // the horns: two stalks with a bead each, swaying from the top of the head
      { name: 'horns', at: [0, 0.11, 0.13], geo: merge([-1, 1].flatMap((s) => [
        stick(0.006, 0.07, [s * 0.015, 0, 0], skin, 0.2, -s * 0.3), ball(0.012, [s * 0.037, 0.066, 0.014], '#8a6a4a'),
      ])) },
    ],
  };
}

const KINDS: Record<GuestId, () => Kind> = { rabbit, mouse, tit, snail };
/** How much larger than life each is drawn: beside her (about 1.1 m) a life-size mouse or snail is a speck on the grass. */
export const SIZE: Record<GuestId, number> = { rabbit: 1.35, mouse: 2, tit: 1.8, snail: 2.2 };
/** The nose (the beak) at rest, in the root's own frame (the size counted): where the place sets the bowl and the sparks. */
const NOSE: Record<GuestId, readonly [number, number, number]> = { rabbit: [0, 0.29, 0.235], mouse: [0, 0.115, 0.22], tit: [0, 0.21, 0.14], snail: [0, 0.07, 0.17] };
export const MOUTH = Object.fromEntries(GUESTS.map((id) => [id, NOSE[id].map((v) => +(v * SIZE[id]).toFixed(3)) as [number, number, number]])) as unknown as Record<GuestId, readonly [number, number, number]>;
/** One material for every guest (vertex colours): a guest never changes it, nothing of it is a guest's own to free. */
let shared: THREE.Material | null = null;
const material = () => (shared ??= propMaterial(0, { roughness: 0.9 }));

/** A guest's shape: its group (the place puts it), its poses, its disposal (its geometries; the material is shared). */
export function makeGuest(id: GuestId): Guest {
  const kind = KINDS[id](), m = material();
  const root = new THREE.Group(), size = new THREE.Group(), rig = new THREE.Group();
  root.name = `guest-${id}`; rig.name = 'rig';
  size.scale.setScalar(SIZE[id]);
  root.add(size); size.add(rig);
  const body = new THREE.Mesh(kind.body, m);
  body.name = 'body'; body.castShadow = true;
  rig.add(body);
  const part: Record<string, THREE.Mesh> = {};
  for (const mv of kind.moving) {
    const p = new THREE.Mesh(mv.geo, m);
    p.name = mv.name; p.castShadow = !!mv.shadow; p.position.set(...mv.at);
    rig.add(p); part[mv.name] = p;
  }
  const rest = (p: THREE.Mesh | undefined) => { if (p) p.rotation.set(0, 0, 0); };

  const pose = (p: GuestPose, t: number) => {
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.set(1, 1, 1);
    for (const x of Object.values(part)) rest(x);
    const { head, ears, tail, shell, horns } = part;
    if (shell) shell.position.z = -0.03;
    // a hop: up and down on a parabola, `rate` hops a second, `high` metres at the top; the body leans with it
    const hop = (rate: number, high: number, lean: number) => {
      const f = (t * rate) % 1, up = 4 * f * (1 - f);
      rig.position.y = high * up; rig.rotation.x = -lean * Math.sin(f * Math.PI * 2);
      return f;
    };
    // eating: the nose down to the bowl and a chew, a cycle a second; joy: a short hop with a sway, a cycle of 1.2 s
    const chew = Math.sin(t * Math.PI * 2 * 3), cycle = (t / JOY_S) % 1, sway = Math.sin(cycle * Math.PI * 4);
    if (p === 'eat') {
      if (id === 'tit') { const peck = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 3); rig.rotation.x = 0.35 * peck; head.rotation.x = 0.7 * peck; }
      else if (id === 'snail') { horns.rotation.x = 0.55 + 0.08 * chew; rig.rotation.x = 0.06; }
      else { rig.rotation.x = 0.18; head.rotation.x = 0.5 + 0.06 * chew; if (ears) ears.rotation.x = 0.1; if (tail) tail.rotation.y = 0.2 * Math.sin(t * 2); }
      return;
    }
    if (p === 'joy') {
      if (id === 'snail') { shell.rotation.z = 0.22 * sway; horns.rotation.z = 0.3 * sway; horns.rotation.x = -0.15 * Math.abs(sway); rig.position.y = 0.01 * Math.abs(sway); }
      else {
        hop(1 / JOY_S, id === 'rabbit' ? 0.16 : 0.1, 0.08); rig.rotation.z = 0.18 * sway;
        if (ears) ears.rotation.x = -0.3 * Math.abs(sway);
        if (tail) tail.rotation.y = 0.6 * Math.sin(t * 14);
        if (id === 'tit') head.rotation.y = 0.4 * sway;
      }
      return;
    }
    if (id === 'rabbit') {
      if (p === 'stand') { ears.rotation.x = 0.12 * Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 0.9) > 0.3 ? 1 : 0.2); head.rotation.x = 0.04 * Math.sin(t * 1.3); }
      else { hop(p === 'hop' ? 1.2 : 2.2, p === 'hop' ? 0.22 : 0.08, p === 'hop' ? 0.25 : 0.15); ears.rotation.x = -0.25 * (rig.position.y > 0.01 ? 1 : 0); }
    } else if (id === 'mouse') {
      head.rotation.y = 0.06 * Math.sin(t * 9); head.rotation.x = 0.03 * Math.sin(t * 13);   // the nose and the whiskers
      if (p === 'hop') hop(1.6, 0.1, 0.1);
      if (p === 'walk') { rig.position.y = 0.006 * Math.abs(Math.sin(t * 14)); tail.rotation.y = 0.45 * Math.sin(t * 6); }
      else tail.rotation.y = 0.15 * Math.sin(t * 1.5);
    } else if (id === 'tit') {
      if (p === 'stand') head.rotation.y = [0, 0.6, 0.2, -0.5, -0.1][Math.floor(t * 1.4) % 5];  // turns its head in jerks
      else { hop(p === 'hop' ? 1.5 : 3, p === 'hop' ? 0.12 : 0.05, 0.12); head.rotation.x = 0.1; }
    } else {
      horns.rotation.z = 0.12 * Math.sin(t * 1.7); horns.rotation.x = 0.08 * Math.sin(t * 1.1);
      if (p === 'walk') { const s = Math.sin(t * 2.4); rig.scale.z = 1 + 0.08 * s; shell.rotation.z = 0.07 * Math.sin(t * 2.4 + 1); shell.position.z = -0.03 - 0.01 * s; }
    }
  };
  pose('stand', 0);
  return { root, pose, dispose() { body.geometry.dispose(); for (const x of Object.values(part)) x.geometry.dispose(); root.removeFromParent(); } };
}
