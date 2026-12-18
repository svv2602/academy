import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { COLLECT, DAILY_PLACES } from './collect';
import { creatureMaterial, shape, type Bit } from './creatures';
import { DOLPHIN_KEEP, inDolphinWay } from './dolphin';
import { CABIN, CASTLE, CORAL_NEST, EDGE, HALF, LANDMARKS, LIFT_ROCK, LOOKOUT, PATHS, SHIP, SQUARE_ARCH, TREE_ARCH, ZONES } from './layout';
import { placeLife } from './scenery';
import { shellsOf } from './secrets';
import { height, pathDist } from './terrain';

/**
 * The life by the ways of the sea (the customer's «делаем все» of 2026-12-07, «живое по пути»; the schools that part round
 * her are ./creatures.ts): an octopus in its burrow hides as she comes near and peeps out once she has swum off; a
 * seahorse holds a strand of seaweed by its tail and rocks; a pufferfish swims round its stone and puffs up at a tap,
 * with sparkles and a sound. Nothing is recorded and nothing is given.
 *
 * The behaviour (`createWayHerd`) is plain data stepped in time, so the unit test runs it without a screen; the world's
 * part (`createWayside`) draws each kind as one instanced mesh of our own faceted shape and the burrows and strands as
 * one mesh: four draw calls, no shadow.
 */

export type WayKind = 'octopus' | 'seahorse' | 'puffer';
export interface WayPlace { kind: WayKind; x: number; z: number }

/** m from her within which an octopus is in its burrow; how fast it hides and peeps out again (1/s). */
export const HIDE_R = 4.5, HIDE_IN = 3, PEEP_OUT = 0.7;
/** s a pufferfish stays puffed up; m it swims round its stone, how high, how fast (m/s). */
export const PUFF_S = 2.4, PUFFER_R = 1.6, PUFFER_Y = 1.3, PUFFER_SPEED = 0.35;
/** m a seahorse holds on above the sand. */
export const SEAHORSE_Y = 1.15;

/** How many of each kind; m between two of them at least; m from a find, from the ship (its anchor and barrels). */
const COUNT: Readonly<Record<WayKind, number>> = { octopus: 3, seahorse: 3, puffer: 3 };
export const WAY_GAP = 14, FIND_GAP = 4, SHIP_GAP = 12;

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** The things of the world a creature of the way keeps clear of: the landmarks, the secrets, the pet's spot (./collect.test.ts). */
export const busyPlaces = (): { x: number; z: number }[] => [...Object.values(LANDMARKS), LIFT_ROCK, LOOKOUT, CABIN, CORAL_NEST, SQUARE_ARCH, TREE_ARCH, ...shellsOf().at,
  { x: ZONES.garden.x - 6.1, z: ZONES.garden.z + 4.6 }];

/** Why a place is no place for a creature of the way ('' - it is fine): the rules of the finds, and the ship's ring. */
export function wayProblem(p: { x: number; z: number }, life = placeLife()): string {
  const floor = [...life.corals, ...life.kelp, ...life.rocks, ...life.reef, ...life.anemones];
  if (Math.hypot(p.x, p.z) > HALF - EDGE - 3) return 'at the edge';
  if (pathDist(p.x, p.z) < 3) return 'on a way';
  if (pathDist(p.x, p.z) > 7) return 'not seen from a way';
  if (Object.values(ZONES).some((z) => near(z, p) < 8)) return 'in a zone';
  if (busyPlaces().some((b) => near(b, p) < 5)) return 'at a thing of the world';
  if (near(CASTLE, p) < CASTLE.ring + 4) return 'at the castle';
  if (near(SHIP, p) < SHIP_GAP) return 'at the ship';
  if (inDolphinWay(p.x, p.z, DOLPHIN_KEEP)) return 'on the dolphin\'s way';
  if ([...COLLECT.items, ...DAILY_PLACES].some((f) => near(f, p) < FIND_GAP)) return 'at a find';
  if (floor.some((t) => near(t, p) < 1.2 + 1.2 * t.s)) return 'on the floor\'s life';
  return '';
}

/**
 * Where they live: along the ways, 4.5 m to one side or the other, the first places that keep the rules (`wayProblem`)
 * and WAY_GAP apart, the kinds in turn - one of each before the second of any.
 */
export function waysidePlaces(): WayPlace[] {
  const life = placeLife(), want = (Object.keys(COUNT) as WayKind[]).flatMap((k, i) => Array.from({ length: COUNT[k] }, (_, j) => ({ k, o: j * 3 + i })))
    .sort((a, b) => a.o - b.o).map((x) => x.k);
  const out: WayPlace[] = [];
  for (let side = 0; side < 2 && out.length < want.length; side++) {
    for (const path of PATHS) {
      for (let s = 0; s + 1 < path.length && out.length < want.length; s++) {
        const a = path[s], b = path[s + 1], len = near(a, b), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
        for (let d = 6; d < len - 6 && out.length < want.length; d += 3) {
          const sgn = (side === 0) === (s % 2 === 0) ? 1 : -1;
          const p = { x: a.x + ux * d - uz * 4.5 * sgn, z: a.z + uz * d + ux * 4.5 * sgn };
          if (wayProblem(p, life) || out.some((q) => near(q, p) < WAY_GAP)) continue;
          out.push({ kind: want[out.length], ...p });
          break;                         // one a stretch of a way: they spread over the map
        }
      }
    }
  }
  return out;
}

export interface WayThing {
  readonly kind: WayKind;
  readonly home: THREE.Vector3;
  /** Where it is drawn now. */
  readonly pos: THREE.Vector3;
  heading: number;
  /** An octopus: how far out of its burrow, 0-1. A pufferfish: how puffed up, 0-1. A seahorse: its rocking now (rad). */
  k: number;
  /** A pufferfish: s left puffed (0 - not); its way round its stone (rad). */
  t: number; a: number;
  taps: number;
}

export interface WayHerd {
  readonly all: WayThing[];
  update(dt: number, hero: THREE.Vector3 | null): void;
  /** The thing a tap at `dist` hits (within `reach`): a pufferfish puffs up; null - none. */
  tap(dist: (c: WayThing) => number, reach: number): WayThing | null;
}

const ease = (k: number) => k * k * (3 - 2 * k);

export function createWayHerd(places: readonly WayPlace[], ground: (x: number, z: number) => number = height): WayHerd {
  const all: WayThing[] = places.map((p, i) => ({
    kind: p.kind, home: new THREE.Vector3(p.x, ground(p.x, p.z), p.z), pos: new THREE.Vector3(p.x, ground(p.x, p.z), p.z),
    heading: i * 2.1, k: p.kind === 'octopus' ? 1 : 0, t: 0, a: i * 1.7, taps: 0,
  }));
  let clock = 0;
  return {
    all,
    update(dt, hero) {
      clock += dt;
      for (const c of all) {
        if (c.kind === 'octopus') {
          // in while she is near (or just tapped it), out slowly once she has gone
          const close = !!hero && Math.hypot(hero.x - c.home.x, hero.z - c.home.z) < HIDE_R;
          c.t = Math.max(0, c.t - dt);
          c.k = close || c.t > 0 ? Math.max(0, c.k - dt * HIDE_IN) : Math.min(1, c.k + dt * PEEP_OUT);
          c.pos.copy(c.home);
          if (hero) c.heading = Math.atan2(hero.x - c.home.x, hero.z - c.home.z);
        } else if (c.kind === 'seahorse') {
          c.k = Math.sin(clock * 1.3 + c.a) * 0.22;
          c.pos.set(c.home.x, c.home.y + SEAHORSE_Y + Math.sin(clock * 0.9 + c.a) * 0.04, c.home.z);
          c.heading = c.a + Math.sin(clock * 0.4 + c.a) * 0.3;
        } else {
          // round its stone, slowly; puffed up it stops and floats
          if (c.t > 0) {
            c.t = Math.max(0, c.t - dt);
            const left = c.t, up = PUFF_S - left;
            c.k = up < 0.3 ? ease(up / 0.3) : left < 0.8 ? ease(left / 0.8) : 1;
          } else {
            c.k = 0;
            c.a += (dt * PUFFER_SPEED) / PUFFER_R;
          }
          c.pos.set(c.home.x + Math.cos(c.a) * PUFFER_R, c.home.y + PUFFER_Y + Math.sin(clock * 1.1 + c.a) * 0.1, c.home.z + Math.sin(c.a) * PUFFER_R);
          c.heading = Math.atan2(-Math.sin(c.a), Math.cos(c.a));
        }
      }
    },
    tap(dist, reach) {
      let best: WayThing | null = null, bd = reach;
      for (const c of all) { if (c.kind === 'octopus' && c.k < 0.3) continue; const d = dist(c); if (d < bd) { bd = d; best = c; } }
      if (!best) return null;
      if (best.kind === 'puffer' && best.t === 0) best.t = PUFF_S;
      if (best.kind === 'octopus') best.t = 2;     // tapped: into its burrow a while
      best.taps++;
      return best;
    },
  };
}

// ---- the shapes, as the sea's creatures (./creatures.ts): white bits take the instance's colour ----

const ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);

/** An octopus, its middle on y 0 at the burrow's mouth, facing +z: a round head, two eyes, eight arms (part 1) round it. */
export function octopusGeometry(): THREE.BufferGeometry {
  const bits: Bit[] = [{ geo: ball(0.2).scale(1, 1.15, 1).translate(0, 0.2, 0), colour: '#ffffff' }];
  for (const s of [1, -1]) {
    bits.push({ geo: ball(0.05, 0).translate(0.08 * s, 0.24, 0.16), colour: '#ffffff' });
    bits.push({ geo: ball(0.028, 0).translate(0.08 * s, 0.24, 0.2), colour: '#24324a' });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    bits.push({ geo: new THREE.ConeGeometry(0.045, 0.34, 4).rotateX(Math.PI / 2).translate(0, 0.03, 0.2).rotateY(a), colour: '#ffffff', part: 1 });
  }
  return shape(bits);
}

/** A seahorse, 0.5 m, its tail's hold on the strand at the origin: a curled tail, a bent body, a snout, a fin. */
export function seahorseGeometry(): THREE.BufferGeometry {
  const bits: Bit[] = [];
  // the tail curls round the strand, the body rises bent forward, the head turns ahead
  for (let i = 0; i < 6; i++) { const a = i * 0.9; bits.push({ geo: ball(0.035 - i * 0.003, 0).translate(Math.cos(a) * 0.05, -0.02 + i * 0.012, Math.sin(a) * 0.05), colour: '#ffffff' }); }
  const spine: [number, number, number][] = [[0, 0.08, 0.02], [0, 0.15, 0.05], [0, 0.23, 0.06], [0, 0.31, 0.04], [0, 0.38, 0.0]];
  spine.forEach(([x, y, z], i) => bits.push({ geo: ball(0.05 + (i === 2 ? 0.01 : 0), 0).scale(0.8, 1, 1).translate(x, y, z), colour: '#ffffff' }));
  bits.push({ geo: ball(0.055, 0).translate(0, 0.43, 0.03), colour: '#ffffff' });
  bits.push({ geo: new THREE.CylinderGeometry(0.012, 0.02, 0.12, 4).rotateX(Math.PI / 2).translate(0, 0.43, 0.12), colour: '#ffffff' });
  for (const s of [1, -1]) bits.push({ geo: ball(0.014, 0).translate(0.04 * s, 0.45, 0.06), colour: '#24324a' });
  bits.push({ geo: new THREE.ConeGeometry(0.03, 0.1, 3).rotateZ(Math.PI / 2).translate(0, 0.27, -0.06), colour: '#ffe6a8', part: 1 });
  return shape(bits);
}

/** A pufferfish, round its middle at the origin, +z ahead: a round body with little spikes, eyes, a tail (part 1). */
export function pufferGeometry(): THREE.BufferGeometry {
  const bits: Bit[] = [{ geo: ball(0.16).scale(1, 0.9, 1.1), colour: '#ffffff' }];
  for (let i = 0; i < 14; i++) {
    const y = 1 - (i + 0.5) / 7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    const cone = new THREE.ConeGeometry(0.018, 0.07, 3).translate(0, 0.17, 0);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    bits.push({ geo: cone, colour: '#f6e7b0' });
  }
  for (const s of [1, -1]) bits.push({ geo: ball(0.03, 0).translate(0.07 * s, 0.05, 0.13), colour: '#24324a' });
  bits.push({ geo: new THREE.ConeGeometry(0.06, 0.1, 3).rotateX(-Math.PI / 2).translate(0, 0, -0.2), colour: '#ffffff', part: 1 });
  return shape(bits);
}

/** The burrows and the strands, one mesh: a low rock with a dark mouth an octopus, a strand of seaweed a seahorse. */
export function waysideProps(places: readonly WayPlace[], ground: (x: number, z: number) => number = height): THREE.BufferGeometry {
  const bits: Bit[] = [];
  for (const p of places) {
    const y = ground(p.x, p.z);
    if (p.kind === 'octopus') {
      bits.push({ geo: new THREE.IcosahedronGeometry(0.7, 0).scale(1.2, 0.55, 1).translate(p.x, y + 0.15, p.z - 0.35), colour: '#7d7f8f' });
      bits.push({ geo: new THREE.CircleGeometry(0.32, 7).translate(p.x, y + 0.2, p.z + 0.02), colour: '#1b2030' });
    } else if (p.kind === 'seahorse') {
      for (let i = 0; i < 6; i++) bits.push({ geo: new THREE.ConeGeometry(0.06, 0.42, 4).translate(p.x + Math.sin(i * 0.9) * 0.04, y + 0.2 + i * 0.3, p.z), colour: i % 2 ? '#3f9a5a' : '#4fb36a' });
    } else {
      bits.push({ geo: new THREE.IcosahedronGeometry(0.45, 0).scale(1, 0.6, 1).translate(p.x, y + 0.12, p.z), colour: '#8a8494' });
    }
  }
  return shape(bits);
}

/** How much larger than its shape each kind is drawn (a phone's screen: as the creatures of the sea, ./creatures.ts SIZE). */
export const WAY_SIZE: Readonly<Record<WayKind, number>> = { octopus: 1.6, seahorse: 1.6, puffer: 1.7 };
/** The colours of each kind, by turns. */
const COLOURS: Readonly<Record<WayKind, readonly string[]>> = { octopus: ['#e7846e', '#b48be8', '#ff9fb2'], seahorse: ['#ffb347', '#ff8fb1', '#f6d36b'], puffer: ['#ffd95e', '#ffc46b', '#f0e27a'] };
const MOVE: Readonly<Record<WayKind, string>> = {
  // the arms wave, the more towards their tips
  octopus: 'transformed.y += sin(uTime * 3.0 + ph + position.x * 9.0 + position.z * 7.0) * 0.05 * p1;',
  // the fin on its back flutters
  seahorse: 'transformed.x += sin(uTime * 14.0 + ph) * 0.02 * p1;',
  // the tail sways
  puffer: 'transformed.x += sin(uTime * 9.0 + ph) * max(0.0, -position.z - 0.12) * 0.8 * p1;',
};

/** The world's part of the life by the ways: stepped by the frame, a tap passed to it after the creatures'. */
export interface Wayside {
  readonly herd: WayHerd;
  update(dt: number): void;
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  readonly meshes: readonly THREE.Mesh[];
}

export function createWayside(g: Pick<Game, 'scene' | 'sparks' | 'busy' | 'started' | 'touch' | 'hero'>, places: readonly WayPlace[] = waysidePlaces()): Wayside {
  const herd = createWayHerd(places);
  // the burrows and the strands stand still: one plain mesh (the creatures' material moves instances, this is none)
  const propsMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
  propsMat.name = 'sea-wayside';
  const props = new THREE.Mesh(waysideProps(places), propsMat);
  props.name = 'sea-wayside'; props.castShadow = false; props.receiveShadow = false;
  g.scene.add(props);
  const kinds = (['octopus', 'seahorse', 'puffer'] as const).map((kind) => {
    const list = herd.all.filter((c) => c.kind === kind), n = Math.max(1, list.length);
    const geo = { octopus: octopusGeometry, seahorse: seahorseGeometry, puffer: pufferGeometry }[kind]();
    geo.setAttribute('aAct', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    const mesh = new THREE.InstancedMesh(geo, creatureMaterial(`way-${kind}`, MOVE[kind]), n);
    mesh.name = `sea-${kind}`; mesh.count = list.length; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
    list.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(COLOURS[kind][i % COLOURS[kind].length])));
    g.scene.add(mesh);
    return { kind, list, mesh };
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), size = new THREE.Vector3(), at = new THREE.Vector3(), body = new THREE.Vector3();
  /** Where a thing's body is drawn: an octopus sinks into its burrow as it hides. */
  const drawnAt = (c: WayThing, out: THREE.Vector3) => (c.kind === 'octopus' ? out.copy(c.pos).setY(c.pos.y - 0.45 * WAY_SIZE.octopus * (1 - c.k)) : out.copy(c.pos));
  return {
    herd, meshes: [props, ...kinds.map((k) => k.mesh)],
    update(dt) {
      herd.update(dt, g.started() ? g.hero.root.position : null);
      for (const k of kinds) {
        k.list.forEach((c, i) => {
          e.set(0, c.heading, k.kind === 'seahorse' ? c.k : 0, 'YXZ'); q.setFromEuler(e);
          const s = WAY_SIZE[k.kind] * (k.kind === 'puffer' ? 1 + 0.75 * c.k : 1);
          k.mesh.setMatrixAt(i, m.compose(drawnAt(c, at), q, size.setScalar(s)));
        });
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    // only while she is free to swim, as the creatures' taps
    tap(screenDist) {
      if (g.busy || !g.started()) return false;
      const c = herd.tap((c) => screenDist(drawnAt(c, body).setY(body.y + (c.kind === 'seahorse' ? 0.4 : 0.25) * WAY_SIZE[c.kind])), g.touch ? 70 : 46);
      if (!c) return false;
      g.sparks.burst(drawnAt(c, body).clone(), c.kind === 'puffer' ? '#fff2b8' : '#d6f6ff', 18, 2);
      sfx(c.kind === 'puffer' ? 'pop' : 'soft');
      return true;
    },
  };
}
