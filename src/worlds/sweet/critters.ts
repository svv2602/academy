import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { mulberry32 } from '../../core/util';
import type { Game } from '../../game/context';
import { DARK, creatureMaterial, shape, type Bit } from './creatures';
import { groundFree } from './life';
import { BRIDGE, ZONES, type Place } from './layout';
import { riverCourse } from './scenery';
import { colliders, height, pathDist, type Collider } from './terrain';

/**
 * More sweet creatures of no task (WORLD-30, the life of the worlds; after ./creatures.ts, PLAY-11): marshmallow bunnies
 * hop about the meadows and nibble the sugar grass, chocolate fish swim in the river with their backs out and leap from
 * it once it flows, gummy snails crawl along the ways' edges. A tap on one starts its own reaction - a bunny jumps with
 * its ears up, a fish splashes out of the chocolate, a snail hides in its shell -, with sparkles and a sound. Nothing is
 * recorded and nothing is given. With no magic the land is quiet (docs/worlds/world-4.md): the bunnies hop lower, the
 * fish only show their backs (the river stands); the magic (`life`) livens them as it does the bears.
 *
 * The behaviour (`createCritterHerd`) is plain data stepped in time, so the unit test runs it without a screen; the
 * world's part (`createSweetCritters`) draws each kind as one instanced mesh of our own faceted shape, casting no
 * shadow: three draw calls.
 */

export type CritterKind = 'bunny' | 'fish' | 'snail';
/** The two actions of each kind, in the order they take turns. */
export const CRITTER_ACTIONS = { bunny: ['hop', 'nibble'], fish: ['swim', 'leap'], snail: ['crawl', 'rest'] } as const;
/** What a tap starts: each kind its own. */
export const CRITTER_REACTION = { bunny: 'ears', fish: 'splash', snail: 'hide' } as const;
/** The action a creature is held in (`CritterHerd.hold`). */
export const CRITTER_CALM = { bunny: 'nibble', fish: 'swim', snail: 'crawl' } as const;
export type CritterState = (typeof CRITTER_ACTIONS)[CritterKind][number] | (typeof CRITTER_REACTION)[CritterKind];
/** s each reaction lasts. */
export const CRITTER_REACTION_TIME = { bunny: 1.3, fish: 1.1, snail: 2.4 } as const;

export interface Critter {
  readonly kind: CritterKind;
  /** A bunny's middle of its meadow, a fish's middle of its stretch of the river, a snail's middle of its stretch of edge. */
  readonly home: THREE.Vector3;
  state: CritterState;
  readonly pos: THREE.Vector3;
  heading: number; pitch: number;
  t: number; dur: number;
  /** A second clock: a bunny's hop, a fish's leap, a snail's way along its edge (m from its home, -SNAIL_SPAN..SNAIL_SPAN). */
  u: number;
  /** A fish's place along the river (m along its course), a snail's direction along its edge (1 / -1). */
  s: number; dir: number;
  taps: number;
  readonly from: THREE.Vector3; readonly to: THREE.Vector3;
  back: CritterState;
  /** How much the reaction shows now, 0-1 (a bunny's ears up, a snail in its shell): the drawing reads it. */
  act: number;
  held: THREE.Vector3 | null;
}

/** A point of the river's course: its middle, its surface's height, the unit across it. */
export interface CoursePoint { x: number; z: number; y: number; nx: number; nz: number }
/** A snail's stretch: its middle on the ground and the direction along the way's edge there (a unit). */
export interface SnailEdge { home: THREE.Vector3; dx: number; dz: number }
export interface CritterHabitat {
  ground(x: number, z: number): number;
  /** Whether a bunny may hop to x, z. */
  free(x: number, z: number): boolean;
  bunnies: readonly THREE.Vector3[];
  /** The river's course (riverCourse of ./scenery.ts) and the middle of each fish's stretch (m along it). */
  course: readonly CoursePoint[];
  fish: readonly number[];
  snails: readonly SnailEdge[];
}

export interface CritterHerd {
  readonly all: Critter[];
  update(dt: number, onEvent?: (c: Critter, e: 'splash') => void): void;
  /** The creature a tap at `dist` hits (within `reach`), its reaction started; null - none. */
  tap(dist: (c: Critter) => number, reach: number): Critter | null;
  /** Debug: holds `c` at `at` in its calm action until a tap; null lets it go. */
  hold(c: Critter, at: THREE.Vector3 | null): void;
  /** How lively the land is, 0-1 (the magic's `alive`): the bunnies' hops, the fish's leaps. */
  share(lively: number): void;
}

/** m: a bunny hops this far from its home at most; a hop's length, height (all the magic), s it takes. */
export const BUNNY_ROAM = 2.5;
const HOP_STEP = 0.5, HOP_HIGH = 0.28, HOP_T = 0.42;
/** How high the bunnies hop with no magic, of HOP_HIGH. */
export const BUNNY_QUIET = 0.5;
/** m: how high a bunny jumps when tapped. */
const EARS_JUMP = 0.55;
/** m: a fish swims this far each way along the river from its middle; how deep its middle is under the surface; m/s. */
export const FISH_SPAN = 4, FISH_DEEP = 0.07;
const FISH_SPEED = 0.9;
/** m: a leap's length along the river and its height; s it takes. */
export const LEAP_LONG = 1.6, LEAP_HIGH = 0.7;
const LEAP_T = 0.9;
/** The magic under which a fish never leaps by itself (the river stands with none of it). */
export const LEAP_FROM = 0.05;
/** m: a snail crawls this far each way from its home along its edge; m/s. */
export const SNAIL_SPAN = 0.9;
const SNAIL_SPEED = 0.06;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The point `s` m along the course (clamped to its ends), on the surface. */
export function alongCourse(course: readonly CoursePoint[], s: number, out = new THREE.Vector3()): { at: THREE.Vector3; dx: number; dz: number } {
  let left = Math.max(0, s);
  for (let i = 1; i < course.length; i++) {
    const a = course[i - 1], b = course[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6;
    if (left <= l || i === course.length - 1) {
      const k = Math.min(1, left / l);
      out.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
      return { at: out, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
    }
    left -= l;
  }
  const p = course[course.length - 1];
  return { at: out.set(p.x, p.y, p.z), dx: 1, dz: 0 };
}
/** m: how long the course is. */
export const courseLength = (course: readonly CoursePoint[]) => course.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - course[i].x, p.z - course[i].z), 0);

export function createCritterHerd(h: CritterHabitat, seed = 83): CritterHerd {
  const rnd = mulberry32(seed);
  const range = (lo: number, hi: number) => lo + rnd() * (hi - lo);
  const all: Critter[] = [];
  let lively = 0;
  const make = (kind: CritterKind, home: THREE.Vector3, state: CritterState): Critter => ({
    kind, home: home.clone(), state, pos: home.clone(), heading: rnd() * 6.28, pitch: 0, t: 0, dur: range(2, 5), u: 0, s: 0, dir: 1,
    taps: 0, from: home.clone(), to: home.clone(), back: state, act: 0, held: null,
  });
  for (const b of h.bunnies) all.push(make('bunny', b, 'nibble'));
  const length = courseLength(h.course), v = new THREE.Vector3();
  for (const s of h.fish) {
    const c = make('fish', alongCourse(h.course, s, v).at, 'swim');
    c.s = s; c.u = s; c.dir = rnd() < 0.5 ? -1 : 1; c.dur = range(3, 7);
    all.push(c);
  }
  for (const e of h.snails) {
    const c = make('snail', e.home, 'crawl');
    c.u = range(-SNAIL_SPAN, SNAIL_SPAN); c.dir = rnd() < 0.5 ? -1 : 1; c.dur = range(6, 12);
    all.push(c);
  }
  const fishHome = new Map(all.filter((c) => c.kind === 'fish').map((c) => [c, c.s]));
  const snailEdge = new Map(all.filter((c) => c.kind === 'snail').map((c, i) => [c, h.snails[i]]));

  /** A bunny's next hop: HOP_STEP toward a free point within its roam (or back toward its home). */
  const nextHop = (c: Critter) => {
    for (let k = 0; k < 8; k++) {
      const a = k < 6 ? rnd() * Math.PI * 2 : Math.atan2(c.home.x - c.pos.x, c.home.z - c.pos.z);
      const x = c.pos.x + Math.sin(a) * HOP_STEP, z = c.pos.z + Math.cos(a) * HOP_STEP;
      if (Math.hypot(x - c.home.x, z - c.home.z) > BUNNY_ROAM || !h.free(x, z)) continue;
      c.from.copy(c.pos); c.to.set(x, h.ground(x, z), z); c.heading = a;
      return;
    }
    c.from.copy(c.pos); c.to.copy(c.pos);
  };
  const fishAt = (c: Critter, s: number) => {
    const { at, dx, dz } = alongCourse(h.course, Math.max(0, Math.min(length, s)), v);
    c.pos.set(at.x, at.y - FISH_DEEP, at.z);
    return { dx, dz };
  };

  const start = (c: Critter, state: CritterState) => {
    c.state = state; c.t = 0;
    if (c.kind === 'bunny') {
      c.dur = state === 'hop' ? range(2.5, 5) : state === 'nibble' ? range(2, 4.5) : CRITTER_REACTION_TIME.bunny;
      c.u = HOP_T; c.from.copy(c.pos); c.to.copy(c.pos);
    } else if (c.kind === 'fish') {
      c.dur = state === 'swim' ? range(4, 8) : state === 'leap' ? LEAP_T : CRITTER_REACTION_TIME.fish;
      c.u = c.s;
    } else {
      c.dur = state === 'crawl' ? range(6, 12) : state === 'rest' ? range(2, 4) : CRITTER_REACTION_TIME.snail;
    }
  };

  const step = (c: Critter, dt: number, onEvent?: (c: Critter, e: 'splash') => void) => {
    c.t += dt;
    if (c.held) {
      c.pos.copy(c.held); c.act = Math.max(0, c.act - dt * 3);
      return;
    }
    if (c.kind === 'bunny') {
      const reacting = c.state === 'ears';
      c.act = reacting ? clamp01(c.act + dt * 6) : Math.max(0, c.act - dt * 2.5);
      if (reacting) {
        const k = clamp01(c.t / CRITTER_REACTION_TIME.bunny);
        c.pos.y = h.ground(c.pos.x, c.pos.z) + Math.sin(Math.PI * k) * EARS_JUMP;
        c.heading += dt * 5;
      } else if (c.state === 'hop') {
        c.u += dt;
        if (c.u >= HOP_T) { c.pos.copy(c.to); c.u = 0; nextHop(c); }
        const k = clamp01(c.u / HOP_T), high = HOP_HIGH * (BUNNY_QUIET + (1 - BUNNY_QUIET) * lively);
        c.pos.lerpVectors(c.from, c.to, k);
        c.pos.y = h.ground(c.pos.x, c.pos.z) + Math.sin(Math.PI * k) * high;
      } else {
        c.pos.y = h.ground(c.pos.x, c.pos.z);
      }
      if (c.t >= c.dur) {
        if (reacting) { c.pos.y = h.ground(c.pos.x, c.pos.z); start(c, c.back); }
        else start(c, c.state === 'hop' ? 'nibble' : 'hop');
      }
    } else if (c.kind === 'fish') {
      const home = fishHome.get(c)!;
      const leaping = c.state === 'leap' || c.state === 'splash';
      c.act = c.state === 'splash' ? clamp01(c.act + dt * 6) : Math.max(0, c.act - dt * 2);
      if (leaping) {
        const k = clamp01(c.t / c.dur), s = c.u + c.dir * LEAP_LONG * k;
        const { dx, dz } = fishAt(c, s);
        c.pos.y += Math.sin(Math.PI * k) * LEAP_HIGH;
        c.heading = Math.atan2(dx * c.dir, dz * c.dir);
        c.pitch = -Math.cos(Math.PI * k) * 0.9;
        if (c.t >= c.dur) {
          c.s = s; c.pitch = 0;
          onEvent?.(c, 'splash');
          start(c, c.state === 'splash' ? c.back : 'swim');
        }
      } else {
        // the swim: back and forth along its stretch, the back breaking the surface; a flowing river moves it on
        c.s += c.dir * FISH_SPEED * dt;
        if (Math.abs(c.s - home) > FISH_SPAN) { c.s = home + Math.sign(c.s - home) * FISH_SPAN; c.dir = -c.dir; }
        const { dx, dz } = fishAt(c, c.s);
        c.pos.y += Math.sin(c.t * 3 + home) * 0.02;
        c.heading = Math.atan2(dx * c.dir, dz * c.dir); c.pitch = 0;
        // with no magic it never leaps: the river stands, only its back is seen
        if (c.t >= c.dur) {
          if (lively > LEAP_FROM && rnd() < 0.35 + 0.65 * lively) { if (Math.abs(c.s + c.dir * LEAP_LONG - home) > FISH_SPAN) c.dir = -c.dir; start(c, 'leap'); }
          else start(c, 'swim');
        }
      }
    } else {
      const e = snailEdge.get(c)!;
      const hiding = c.state === 'hide';
      c.act = hiding ? clamp01(c.act + dt * 3) : Math.max(0, c.act - dt * 0.8);
      if (c.state === 'crawl') {
        c.u += c.dir * SNAIL_SPEED * dt;
        if (Math.abs(c.u) > SNAIL_SPAN) { c.u = Math.sign(c.u) * SNAIL_SPAN; c.dir = -c.dir; }
      }
      const x = e.home.x + e.dx * c.u, z = e.home.z + e.dz * c.u;
      c.pos.set(x, h.ground(x, z), z);
      c.heading = Math.atan2(e.dx * c.dir, e.dz * c.dir);
      if (c.t >= c.dur) {
        if (hiding) start(c, c.back);
        else start(c, c.state === 'crawl' ? 'rest' : 'crawl');
      }
    }
  };

  return {
    all,
    update(dt, onEvent) { for (const c of all) step(c, Math.min(dt, 0.1), onEvent); },
    tap(dist, reach) {
      let best: Critter | null = null, bd = reach;
      for (const c of all) {
        const d = dist(c);
        if (d < bd) { bd = d; best = c; }
      }
      if (!best) return null;
      const c = best;
      const reaction = CRITTER_REACTION[c.kind];
      if (c.state !== reaction) {
        c.back = CRITTER_CALM[c.kind];
        if (c.kind === 'bunny') { c.from.copy(c.pos); c.to.copy(c.pos); }
        if (c.kind === 'fish') { c.u = c.s; if (Math.abs(c.s + c.dir * LEAP_LONG - fishHome.get(c)!) > FISH_SPAN) c.dir = -c.dir; }
        c.held = null;
        c.state = reaction; c.t = 0; c.dur = CRITTER_REACTION_TIME[c.kind];
      }
      c.taps++;
      return c;
    },
    hold(c, at) {
      c.held = at ? at.clone() : null;
      if (at) { c.state = CRITTER_CALM[c.kind]; c.t = 0; c.pitch = 0; c.pos.copy(at); }
    },
    share(k) { lively = clamp01(k); },
  };
}

/** The places of the bunnies' meadows: two by the candy garden, two by the square, two by the mill (m from the zone's middle, before the free spot). */
const BUNNY_ZONES: readonly Place[] = [ZONES.garden, ZONES.garden, ZONES.square, ZONES.square, ZONES.mill, ZONES.mill];
/** m: the bunnies' homes from their zone's middle at most; their clearance from the colliders (their roam and a little). */
const BUNNY_FROM = 13, BUNNY_CLEAR = BUNNY_ROAM + 0.5;
/**
 * The fish: how many; m every point of a fish's reach (its span and a leap) keeps from the bridge - Kakao's tiles float
 * upstream of it, three rows deep, and his task's place must be free of them (the walkthrough, 2026-12-06) -; m its reach
 * keeps from the river's ends (the waterfall at the mill, its south end).
 */
export const FISH = 5;
export const FISH_OFF_BRIDGE = 9;
const FISH_OFF_END = FISH_SPAN + LEAP_LONG + 2;
/** The snails: on these zones' ways (one each), m off a way's middle line: on its edge, off its walking part. */
const SNAIL_ZONES: readonly Place[] = [ZONES.garden, ZONES.market, ZONES.town, ZONES.mill];
export const SNAIL_EDGE = 1.6;

/** Where the Sweet Land's critters live (`blocked` - the colliders of the land and the characters, built before). */
export function critterHabitat(blocked: readonly Collider[] = colliders): CritterHabitat {
  const rnd = mulberry32(89);
  const free = (x: number, z: number) => groundFree(x, z, blocked);
  // a bunny's home: its whole roam free (a few points round it), and 6 m from every other bunny
  const bunnies: THREE.Vector3[] = [];
  for (const z0 of BUNNY_ZONES) {
    for (let tries = 0; tries < 800; tries++) {
      const a = rnd() * Math.PI * 2, d = 4 + rnd() * (BUNNY_FROM - 4), x = z0.x + Math.cos(a) * d, z = z0.z + Math.sin(a) * d;
      if (!free(x, z) || bunnies.some((b) => Math.hypot(b.x - x, b.z - z) < 6)) continue;
      if (!Array.from({ length: 6 }, (_, k) => k).every((k) => free(x + Math.cos(k) * BUNNY_CLEAR * 0.6, z + Math.sin(k) * BUNNY_CLEAR * 0.6))) continue;
      bunnies.push(new THREE.Vector3(x, height(x, z), z));
      break;
    }
  }
  // the fish: along the river from its north end, each as soon as its whole reach is off the bridge and the one before it
  // (Kakao's tiles leave 3 + 2 places on the two sides of the bridge: a scan finds them, a scatter did not)
  const course = riverCourse(), length = courseLength(course), fish: number[] = [];
  const v = new THREE.Vector3(), reach = FISH_SPAN + LEAP_LONG;
  const offBridge = (s: number) => {
    for (let d = -reach; d <= reach; d += 0.5) {
      const { at } = alongCourse(course, s + d, v);
      if (Math.hypot(at.x - BRIDGE.x, at.z - BRIDGE.z) < FISH_OFF_BRIDGE) return false;
    }
    return true;
  };
  for (let s = FISH_OFF_END; fish.length < FISH && s <= length - FISH_OFF_END; s += 0.25) {
    if ((fish.length === 0 || s - fish[fish.length - 1] >= 2 * FISH_SPAN + 1) && offBridge(s)) fish.push(s);
  }
  // the snails: on a way's edge near a zone, crawling along it (the way's direction: across the slope of pathDist)
  const snails: SnailEdge[] = [];
  for (const z0 of SNAIL_ZONES) {
    for (let tries = 0; tries < 2000; tries++) {
      const a = rnd() * Math.PI * 2, d = 5 + rnd() * 10, x = z0.x + Math.cos(a) * d, z = z0.z + Math.sin(a) * d;
      if (Math.abs(pathDist(x, z) - SNAIL_EDGE) > 0.15) continue;
      const e = 0.2, gx = pathDist(x + e, z) - pathDist(x - e, z), gz = pathDist(x, z + e) - pathDist(x, z - e), gl = Math.hypot(gx, gz) || 1;
      const dx = -gz / gl, dz = gx / gl;
      const ends = [-1, 1].map((sgn) => ({ x: x + dx * SNAIL_SPAN * sgn, z: z + dz * SNAIL_SPAN * sgn }));
      if (![{ x, z }, ...ends].every((p) => free(p.x, p.z))) continue;
      snails.push({ home: new THREE.Vector3(x, height(x, z), z), dx, dz });
      break;
    }
  }
  return { ground: height, free, bunnies, course, fish, snails };
}

// ---- the shapes: positions, a colour, which part moves (`part`) ----

/** A marshmallow bunny, 0.34 m tall, sitting on y 0, its front +z: a round body and head (white: its colour), long ears (part 1), dark eyes, a pink nose, a puff of a tail. */
export function bunnyGeometry(): THREE.BufferGeometry {
  const w = '#ffffff', bits: Bit[] = [
    { geo: new THREE.IcosahedronGeometry(0.11, 1).scale(1, 0.9, 1.15).translate(0, 0.1, 0), colour: w },
    { geo: new THREE.IcosahedronGeometry(0.075, 1).translate(0, 0.21, 0.08), colour: w },
    { geo: new THREE.IcosahedronGeometry(0.04, 0).translate(0, 0.12, -0.12), colour: w },
    { geo: new THREE.OctahedronGeometry(0.014, 0).translate(0, 0.205, 0.155), colour: '#ff8fb1' },
  ];
  for (const s of [1, -1]) {
    bits.push({ geo: new THREE.OctahedronGeometry(0.03, 0).scale(0.8, 2.6, 0.5).translate(0.035 * s, 0.31, 0.06), colour: w, part: 1 });
    bits.push({ geo: new THREE.OctahedronGeometry(0.016, 0).scale(0.6, 2, 0.4).translate(0.035 * s, 0.31, 0.075), colour: '#ffc2d6', part: 1 });
    bits.push({ geo: new THREE.OctahedronGeometry(0.013, 0).translate(0.032 * s, 0.225, 0.14), colour: DARK });
    bits.push({ geo: new THREE.OctahedronGeometry(0.035, 0).scale(1, 0.7, 1.4).translate(0.06 * s, 0.025, 0.05), colour: w });
  }
  return shape(bits);
}

/** A chocolate fish, 0.28 m long, its middle at y 0, its front +z: a brown body with white chips, white eyes, a tail fin (part 1) that wags. */
export function fishGeometry(): THREE.BufferGeometry {
  const brown = '#7a4a2a', bits: Bit[] = [
    { geo: new THREE.OctahedronGeometry(0.07, 1).scale(0.55, 0.85, 1.9), colour: brown },
    { geo: new THREE.ConeGeometry(0.05, 0.1, 4).rotateX(-Math.PI / 2).scale(0.3, 1, 1).translate(0, 0, -0.16), colour: '#5a321a', part: 1 },
    { geo: new THREE.ConeGeometry(0.025, 0.06, 3).translate(0, 0.07, -0.01), colour: '#5a321a' },
  ];
  for (const s of [1, -1]) {
    bits.push({ geo: new THREE.OctahedronGeometry(0.012, 0).translate(0.03 * s, 0.015, 0.08), colour: '#fffaf2' });
    bits.push({ geo: new THREE.OctahedronGeometry(0.009, 0).translate(0.037 * s, 0.022, -0.02), colour: '#fff1d6' });
  }
  return shape(bits);
}

/** A gummy snail, 0.2 m long, on y 0, its front +z: a soft body (white: its colour) with two eye stalks, a striped candy shell on its back (part 1). */
export function snailGeometry(): THREE.BufferGeometry {
  const w = '#ffffff', bits: Bit[] = [
    { geo: new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.7, 3).translate(0, 0.02, 0.02), colour: w },
    { geo: new THREE.OctahedronGeometry(0.026, 0).translate(0, 0.03, 0.1), colour: w },
  ];
  for (const s of [1, -1]) {
    bits.push({ geo: new THREE.CylinderGeometry(0.005, 0.005, 0.05, 3).rotateX(-0.4).translate(0.015 * s, 0.05, 0.1), colour: w });
    bits.push({ geo: new THREE.OctahedronGeometry(0.008, 0).translate(0.015 * s, 0.075, 0.11), colour: DARK });
  }
  // the shell: rings of pink and white round its middle, standing on the back
  for (let k = 0; k < 2; k++) {
    bits.push({ geo: new THREE.TorusGeometry(0.05 - k * 0.022, 0.018, 3, 7).rotateY(Math.PI / 2).translate(0, 0.075, -0.02), colour: k % 2 ? '#fffaf2' : '#ff8fb1', part: 1 });
  }
  bits.push({ geo: new THREE.IcosahedronGeometry(0.012, 0).translate(0, 0.075, -0.02), colour: '#ff8fb1', part: 1 });
  return shape(bits);
}

const MOVE = {
  // the ears: folded a little back at rest, straight up with aAct; the whole bunny breathes
  bunny: `float earUp = 0.6 + 0.4 * aAct;
      vec2 ear = vec2(position.z - 0.06, position.y - 0.26);
      float ang = -0.6 * (1.0 - aAct) + sin(uTime * 7.0 + ph) * 0.08;
      vec2 er = vec2(ear.x * cos(ang) - ear.y * sin(ang), ear.x * sin(ang) + ear.y * cos(ang));
      transformed.z = mix(transformed.z, 0.06 + er.x, p1);
      transformed.y = mix(transformed.y, 0.26 + er.y * earUp, p1);
      transformed.y *= 1.0 + sin(uTime * 4.0 + ph) * 0.02;`,
  // the tail wags, harder in a splash
  fish: `float tail = max(0.0, -position.z - 0.06);
      transformed.x += sin(uTime * (10.0 + 10.0 * aAct) + ph) * tail * (0.6 + 0.6 * aAct) + p1 * sin(uTime * 10.0 + ph) * 0.03;`,
  // the body goes into the shell with aAct; the stalks sway
  snail: `float into = aAct * (1.0 - p1);
      transformed.xz = mix(transformed.xz, vec2(0.0, -0.02), into * 0.8);
      transformed.y = mix(transformed.y, 0.06, into * 0.7);
      transformed.x += (1.0 - p1) * step(0.08, position.z) * sin(uTime * 2.0 + ph) * 0.006;`,
} as const;

/** Colours per instance: marshmallow bunnies white, pink, mint, cream; milk and white chocolate fish; gummy snails. */
const BUNNY = ['#ffffff', '#ffd9e8', '#d8f5e4', '#fff0c8'];
const FISH_TINT = ['#ffffff', '#f2dcc6', '#ffe6d6'];
const SNAIL = ['#a6e05a', '#ffb3c8', '#ffd84a', '#a8e4ff'];
const SPARK = { bunny: '#ffe0ec', fish: '#d9a45b', snail: '#fff4d6' } as const;
/** The game's sounds (src/core/audio.ts sfx): the land has no recorded creature voice. */
const SOUND = { bunny: 'jump', fish: 'pop', snail: 'soft' } as const;
/**
 * How much larger than its shape each kind is drawn: by the heroine's 1.53 m, a bunny 0.58 m tall, a fish 0.56 m long,
 * a snail 0.5 m long - each reads on a phone from the usual camera, as the customer asked of the bears (2026-11-24).
 */
export const CRITTER_SIZE = { bunny: 1.7, fish: 2, snail: 2.5 } as const;
/** m above a creature's point where its drawn body's middle is. */
const BODY = { bunny: 0.14 * CRITTER_SIZE.bunny, fish: 0, snail: 0.05 * CRITTER_SIZE.snail } as const;

/** The world's part of the critters: stepped by the frame; a tap passed to them after the other creatures; the magic's share. */
export interface SweetCritters {
  readonly herd: CritterHerd;
  update(dt: number): void;
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  bodyOf(c: Critter): number;
  /** The magic (./magic.ts `alive`, 0-1): how lively the bunnies and the fish are. */
  life(k: number): void;
  readonly meshes: readonly THREE.InstancedMesh[];
}

export function createSweetCritters(g: Pick<Game, 'scene' | 'sparks' | 'busy' | 'started' | 'touch'>, habitat: CritterHabitat = critterHabitat()): SweetCritters {
  const { scene } = g;
  const herd = createCritterHerd(habitat);
  const kinds: { kind: CritterKind; list: Critter[]; mesh: THREE.InstancedMesh; act: THREE.InstancedBufferAttribute }[] = [];
  const add = (kind: CritterKind, geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, colours: readonly string[]) => {
    const list = herd.all.filter((c) => c.kind === kind), n = Math.max(1, list.length);
    const act = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    geo.setAttribute('aAct', act);
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.name = `sweet-${kind}`; mesh.count = list.length; mesh.frustumCulled = false;
    mesh.castShadow = false; mesh.receiveShadow = false;
    list.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(colours[i % colours.length])));
    scene.add(mesh);
    kinds.push({ kind, list, mesh, act });
  };
  add('bunny', bunnyGeometry(), creatureMaterial('bunny', MOVE.bunny, { roughness: 0.7 }), BUNNY);
  add('fish', fishGeometry(), creatureMaterial('fish', MOVE.fish, { roughness: 0.3 }), FISH_TINT);
  add('snail', snailGeometry(), creatureMaterial('snail', MOVE.snail, { transparent: true, opacity: 0.92, roughness: 0.25 }), SNAIL);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), size = new THREE.Vector3(), body = new THREE.Vector3();
  const bodyOf = (c: Critter) => BODY[c.kind];
  const sparks = g.sparks;
  return {
    herd, bodyOf, meshes: kinds.map((k) => k.mesh),
    life: (k) => herd.share(k),
    update(dt) {
      herd.update(dt, (c, ev) => { if (ev === 'splash') sparks.burst(c.pos, SPARK.fish, 10, 1.2); });
      for (const k of kinds) {
        k.list.forEach((c, i) => {
          e.set(c.pitch, c.heading, 0, 'YXZ'); q.setFromEuler(e);
          k.mesh.setMatrixAt(i, m.compose(c.pos, q, size.setScalar(CRITTER_SIZE[k.kind])));
          k.act.setX(i, c.act);
        });
        k.mesh.instanceMatrix.needsUpdate = true; k.act.needsUpdate = true;
      }
    },
    // only while she is free to walk: in a conversation or a cut-scene a tap is not the creatures'
    tap(screenDist) {
      if (g.busy || !g.started()) return false;
      const c = herd.tap((c) => screenDist(body.copy(c.pos).setY(c.pos.y + bodyOf(c))), g.touch ? 70 : 46);
      if (!c) return false;
      sparks.burst(c.pos, SPARK[c.kind], 18, 2);
      sfx(SOUND[c.kind]);
      return true;
    },
  };
}
