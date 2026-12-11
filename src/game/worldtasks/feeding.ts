/**
 * The feeding clock of the reserve (WORLD-33, docs/13-worlds.md; docs/worlds/world-6.md «Задания, разыгранные в мире»
 * item 3): Babtsia Povilna names the time of a feeding, and the heroine sets the clock to it - of four little clocks before
 * the big one she takes the one that shows that time, and it goes up onto the big face: its hands are set. Three steps
 * by the row «Час» of the skill «Час» (../tasks/time.ts): 1 - a whole hour (level 2), 2 - half past, «пів на …» (level 3),
 * 3 - the time two hours later than the big clock shows now (level 4). Each step is recorded in «Час» as a panel task
 * would be (the world does it, src/worlds/reserve/feeding.ts); the clock as a whole in none.
 *
 * The show is the frame of the Sky Islands' clock (./clock.ts `choiceShow`): the choices in a row toward the child, a tap
 * on one by its distance on the screen; the right one flies onto the face, a wrong one rocks and stays; the course of a
 * mistake and the end are the frame's (./core.ts). No line of the clock is recorded: the first two rungs of the hint say
 * the shared "look once more" (h_simon, as the rink) and show on the big face - the numbers to look at lit (the hour, the next one and the half's 6), or the short
 * hand stepping on hour by hour; the third lights the right clock.
 *
 * Like every show of a task it draws no random numbers. The world opens it, wires the close button, calls `update`.
 */
import * as THREE from 'three';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import type { Rng } from '../../core/rng';
import { randInt, shuffle } from '../../core/util';
import { t as text, type Key } from '../../ui/strings';
import { digits, halfKey, next } from '../tasks/time';
import type { Cond, Hint } from '../tasks/types';
import type { TaskHooks } from '../taskviews/panel';
import { choiceShow, type ClockPlace, type WorldChoices, type WorldClockOptions } from './clock';

export interface FeedTime { h: number; m: number }
export interface FeedingBody {
  /** The time the big clock shows when the step opens: noon at steps 1 and 2, the time now at step 3. */
  now: FeedTime;
  /** The time of the feeding: the one to find. */
  want: FeedTime;
  /** Step 3: how many hours later. */
  n?: number;
  /** The four little clocks, in their row; `answer` - the index of the one that shows `want`. */
  choices: FeedTime[];
  answer: number;
}
export interface FeedingSpec { type: 'feeding'; step: number; level: number; prompt: Key; cond: Cond; hint: Hint; body: FeedingBody }

/** The steps of the clock: whole hours, half past, hours later. */
export const FEED_STEPS = 3;
/** The level of «Час» of each step (1-3): the row's 2, 3, 4. */
export const feedLevel = (step: number) => Math.min(FEED_STEPS, Math.max(1, Math.round(step))) + 1;
/** Step 3's hours later: the row's «через 2 години». */
export const FEED_LATER = 2;

const same = (a: FeedTime, b: FeedTime) => a.h === b.h && a.m === b.m;

/** The hint: "look once more" on the first two mistakes (no line of the clock is recorded), the big face shows; the third lights. */
const hintOf = (steps: Hint['rungs'][1]['steps']): Hint => ({ rungs: [{ key: 'h_simon', steps: [] }, { key: 'h_simon', steps }, { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] }] });

/**
 * The task of `step` (1-3): every random choice from `rng`, in this order - the hour, the order of the clocks. The
 * mistakes offered: an hour beside it; at a whole hour the hands taken one for the other; at half past the hour the
 * short hand has passed named instead of the next one («пів на» the wrong hour) and the whole hour; later - the time now.
 */
export function generateFeeding(step: number, rng: Rng): FeedingSpec {
  const s = Math.min(FEED_STEPS, Math.max(1, Math.round(step))), level = feedLevel(s);
  let h = randInt(1, 11, rng);
  let now: FeedTime = { h: 12, m: 0 }, want: FeedTime, others: FeedTime[], cond: Cond, steps: Hint['rungs'][1]['steps'];
  if (s === 1) {
    if (h === 12 || h === 6) h = 3;
    want = { h, m: 0 };
    // the hands taken one for the other: the short one at 12, the long one at h
    others = [{ h: next(h), m: 0 }, { h: next(h, -1), m: 0 }, { h: 12, m: h * 5 }];
    cond = { key: 'cond_feed_hour', vars: { t: digits(h, 0) } };
    steps = [{ do: 'hands' }];
  } else if (s === 2) {
    want = { h, m: 30 };
    others = [{ h: next(h), m: 30 }, { h: next(h), m: 0 }, { h, m: 0 }];
    cond = { key: 'cond_feed_half', vars: { t: text(halfKey(next(h))) } };
    steps = [{ do: 'hands' }];
  } else {
    now = { h, m: 0 };
    want = { h: next(h, FEED_LATER), m: 0 };
    others = [{ h: next(h, FEED_LATER + 1), m: 0 }, { h: next(h, FEED_LATER - 1), m: 0 }, { h, m: 0 }];
    cond = { key: 'cond_feed_later', vars: { t: digits(h, 0), n: FEED_LATER } };
    steps = [{ do: 'tick' }];
  }
  const choices = shuffle([want, ...others.filter((o, i, a) => !same(o, want) && a.findIndex((x) => same(x, o)) === i)].slice(0, 4), rng);
  return { type: 'feeding', step: s, level, prompt: 't_feed', cond, hint: hintOf(steps), body: { now, want, n: s === 3 ? FEED_LATER : undefined, choices, answer: choices.findIndex((c) => same(c, want)) } };
}

/** The answer of a step's description: the index of the clock that shows the time of the feeding. */
export const feedingAnswer = (spec: FeedingSpec, v: number) => (v === spec.body.answer ? 'right' as const : 'wrong' as const);

// ---------- the show ----------

const FACE_Y = 0.95;      // m: the middle of the big face over the clock's place
const FACE_R = 0.72;      // m: its radius
const TILE = 0.95;        // m: a little clock of the row, its side (on a phone at least a finger: ./frames.test.ts)
const GAP = 1.3;          // m between two little clocks
const FRONT = 1.7;        // m from the big face to the row, toward the child
const LOOK_UP = 0.7;      // m the camera looks over the middle (./core.ts lookUp): the big face out from under the cat's bubble
const SIZE = 256;         // px: the side of a face's picture

/** The turn of the short and the long hand of `t`, as parts of a full turn from 12. */
const turns = (t: FeedTime) => ({ hour: ((t.h % 12) + t.m / 60) / 12, minute: t.m / 60 });

/**
 * A clock face as a picture: a warm dial (not near-white: it would blur under the bloom), the twelve numbers or only
 * 12, 3, 6, 9 on a little clock, the numbers of `lit` in pink, and - unless `bare` - the hands of `t`. Null with no canvas.
 */
export function faceTexture(t: FeedTime | null, small: boolean, lit: readonly number[] = []): THREE.Texture | null {
  const font = canvasFont(800, small ? 46 : 30);
  return labelTexture(SIZE, SIZE, font, '0123456789', (x) => {
    const c = SIZE / 2, r = SIZE / 2 - 8;
    x.fillStyle = '#f5e3b3'; x.beginPath(); x.arc(c, c, r, 0, Math.PI * 2); x.fill();
    x.lineWidth = 8; x.strokeStyle = '#8a6a2a'; x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let n = 1; n <= 12; n++) {
      const a = (n / 12) * Math.PI * 2, show = !small || n % 3 === 0;
      x.fillStyle = lit.includes(n) ? '#e0568e' : '#3a2f5a';
      if (show) x.fillText(String(n), c + Math.sin(a) * r * 0.74, c - Math.cos(a) * r * 0.74 + 2);
      else { x.beginPath(); x.arc(c + Math.sin(a) * r * 0.78, c - Math.cos(a) * r * 0.78, 6, 0, Math.PI * 2); x.fill(); }
    }
    if (!t) return;
    const { hour, minute } = turns(t);
    const hand = (turn: number, len: number, w: number, colour: string) => {
      x.strokeStyle = colour; x.lineWidth = w; x.lineCap = 'round';
      x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.sin(turn * Math.PI * 2) * len, c - Math.cos(turn * Math.PI * 2) * len); x.stroke();
    };
    hand(hour, r * 0.48, small ? 16 : 12, '#3a2f5a');
    hand(minute, r * 0.78, small ? 10 : 8, '#6a3fb8');
    x.fillStyle = '#3a2f5a'; x.beginPath(); x.arc(c, c, small ? 12 : 9, 0, Math.PI * 2); x.fill();
  });
}

export interface WorldFeeding extends WorldChoices {
  /** The time the big clock shows now. */
  readonly shows: FeedTime;
}

/**
 * Step `spec.step` of the feeding clock at `at`: the big face on its post with the time it shows now, the four little
 * clocks lying before it. The right one flies onto the big face, and the big hands go to its time.
 */
export function showFeedingInWorld(scene: THREE.Scene, spec: FeedingSpec, at: ClockPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldClockOptions): WorldFeeding {
  const { now, want, choices: times, answer } = spec.body;
  const group = new THREE.Group();
  // unnamed, as every task's group: a named thing on the task's place is a thing of the world (tools/world-pass.mjs ON_THE_PLACE)
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), sx = -Math.cos(at.facing), sz = Math.sin(at.facing);
  const yaw = at.facing;
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void } | null>(x: T) => { if (x) disposables.push(x); return x; };
  // the big face: a disc with its picture, two hands of their own that turn, a wooden post under it
  const faceY = at.y + FACE_Y;
  const face = new THREE.Group();
  face.position.set(at.x, faceY, at.z); face.rotation.y = yaw + Math.PI;
  const dialMat = own(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, map: own(faceTexture(null, false)) }));
  face.add(new THREE.Mesh(own(new THREE.CircleGeometry(FACE_R, 40)), dialMat));
  const handMat = (c: string) => own(new THREE.MeshStandardMaterial({ color: c, emissive: '#ffe27a', emissiveIntensity: 0 }));
  const hourHand = new THREE.Mesh(own(new THREE.BoxGeometry(0.09, FACE_R * 0.5, 0.03).translate(0, FACE_R * 0.25, 0.03)), handMat('#3a2f5a'));
  const minHand = new THREE.Mesh(own(new THREE.BoxGeometry(0.06, FACE_R * 0.78, 0.03).translate(0, FACE_R * 0.39, 0.05)), handMat('#6a3fb8'));
  face.add(hourHand, minHand);
  const post = new THREE.Mesh(own(new THREE.CylinderGeometry(0.08, 0.1, FACE_Y - FACE_R + 0.1, 8)), own(new THREE.MeshStandardMaterial({ color: '#a8794f', roughness: 0.7 })));
  post.position.set(at.x, at.y + (FACE_Y - FACE_R + 0.1) / 2, at.z);
  group.add(face, post);
  let shows: FeedTime = { ...now };
  const setHands = (t: FeedTime) => {
    const { hour, minute } = turns(t);
    hourHand.rotation.z = -hour * Math.PI * 2; minHand.rotation.z = -minute * Math.PI * 2;
  };
  setHands(now);
  const lightNumbers = (lit: number[]) => {
    const old = dialMat.map;
    dialMat.map = own(faceTexture(null, false, lit)); dialMat.needsUpdate = true;
    old?.dispose();
  };
  // the little clocks: a plank each, its face standing on it toward the child
  const plank = own(new THREE.BoxGeometry(TILE, 0.12, 0.5));
  const choices = times.map((t, j) => {
    const m = new THREE.Mesh(plank, own(new THREE.MeshStandardMaterial({ color: '#c99a5a', emissive: '#ffc21a', emissiveIntensity: 0, roughness: 0.8 })));
    const off = (j - (times.length - 1) / 2) * GAP;
    m.position.set(at.x + sx * off - fx * FRONT, at.y + 0.06, at.z + sz * off - fz * FRONT);
    m.rotation.y = yaw;
    m.userData = { v: j };
    const tex = own(faceTexture(t, true));
    const s = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: tex, color: tex ? '#e4e4e4' : '#f5e3b3', depthTest: false, toneMapped: false, fog: false })));
    s.scale.set(TILE, TILE, 1); s.position.y = TILE / 2 + 0.1; s.renderOrder = 2;
    m.add(s);
    group.add(m);
    return m;
  });
  scene.add(group);
  hooks.prompt(spec.prompt, spec.cond);
  // the hint's ticking hour hand, step 3: from now on hour by hour to the time of the feeding
  let ticking: { t: number } | null = null, time = 0, solved = false;
  // the little clock's face (its sprite, over its plank) flies onto the big one, grown to its size
  const grow = (FACE_R * 2) / TILE;
  const placeAt = new THREE.Vector3(at.x - fx * 0.05, faceY - (TILE / 2 + 0.1) * grow, at.z - fz * 0.05);
  const center = new THREE.Vector3(at.x - fx * FRONT / 2, at.y + 0.9, at.z - fz * FRONT / 2);
  const show = choiceShow(scene, group, 'feeding', at, o, hooks, spec, choices, answer, placeAt,
    (v) => feedingAnswer(spec, v as number),
    {
      // the numbers to look at: the hour (and the next one with the half's 6), the long hand's 12
      hands: () => lightNumbers(want.m === 30 ? [want.h, next(want.h), 6] : [want.h, 12]),
      tick: () => { ticking = { t: time }; },
    },
    // landed on the big face: the little clock goes into it, and the big hands show its time
    () => { solved = true; shows = { ...want }; setHands(want); for (const c of choices) if (c.userData.v === answer) c.visible = false; },
    center, [new THREE.Vector3(at.x, faceY + FACE_R + 0.2, at.z), new THREE.Vector3(at.x, at.y, at.z)],
    () => { scene.remove(group); for (const d of disposables) d?.dispose(); },
    (t) => {
      time = t;
      if (ticking && !solved) {
        const k = Math.min(FEED_LATER, Math.floor((t - ticking.t) / 0.8));
        shows = { h: next(now.h, k), m: 0 }; setHands(shows);
        if (k >= FEED_LATER && t - ticking.t > FEED_LATER * 0.8 + 1.2) { ticking = null; shows = { ...now }; setHands(now); }
      }
    }, grow, () => [{ pos: face.position.clone(), r: FACE_R }]);
  return Object.defineProperty(Object.assign(show, { lookUp: LOOK_UP }), 'shows', { get: () => shows }) as WorldFeeding;
}
