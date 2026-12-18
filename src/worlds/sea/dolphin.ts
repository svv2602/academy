/**
 * The chase with the dolphin of the sea (the customer's word of 2026-12-18; the second take the same day, «всё вместе, делай
 * по таблице»; ./dolphin-play.ts draws it, ./layout.ts DOLPHIN_WAY is the water it goes through). Pure: the rules of one play.
 * Nothing is lost, timed or counted against her.
 *
 *   - the first half she catches the dolphin: it swims ahead a little faster than her own swim (only the free ⚡ catches it),
 *     up and down in waves and weaving off the line, with a leap up at each bend of the way; left more than `teaseM` behind,
 *     it turns to her and teases on the spot until she is `comeM` near, then swims on; a touch makes it somersault:
 *     «Тепер тікай!»;
 *   - the second half the dolphin catches her: it keeps close behind (a little slower than her boosted swim, faster when it
 *     falls behind); a touch of its nose takes nothing - it tickles her (she spins, bubbles) and lets her swim off;
 *   - at the end of the way it leaps in an arc over her and they are glad together.
 * The boost is free while the play lasts (it is asked of the running game, never stored: ./dolphin-play.ts `setCatRace`).
 */
import { DOLPHIN_WAY } from './layout';

export interface XZ { readonly x: number; readonly z: number }

export const DOLPHIN = {
  /** m/s of the dolphin ahead of her (she swims 5.4, boosted 8.6: only the boost catches it). */
  leadSpeed: 5.9,
  /** m/s of the dolphin after her: close behind, a little slower than her boosted swim; and when it is `farM` behind. */
  chaseSpeed: 8.1, chaseFar: 9.6, farM: 7,
  /** m/s of the dolphin coming to its leap over her at the end: it may be far behind a boosted swim. */
  gladSpeed: 11,
  /** m: left this far behind, the dolphin turns to her and teases on the spot; it swims on when she is `comeM` near. */
  teaseM: 10, comeM: 6,
  /** m: a touch (the dolphin's middle to hers: its nose is at her hand; passM: overtaking it counts as one); m: far enough apart to be chased again. */
  catchM: 1.7, passM: 2.4, headM: 3,
  /** m along the way the dolphin has to have swum before a touch counts: a real chase first, not a touch at the start. */
  catchFromM: 18,
  /** m: this far off the way and the play is left, quietly. */
  leaveM: 11,
  /** m of the end of the way where it is reached. */
  endM: 2.5,
  /** The waves of its swim: m up and down (0 … 2 × waveA over her height), m of one wave; its weave: m aside, m of one weave. */
  waveA: 0.7, waveL: 9, weaveA: 1.4, weaveL: 15,
  /** rad: a bend of the way this sharp makes a leap up («свічка»); s of the leap; m high. */
  bendA: 0.4, candleS: 1.2, candleH: 2.6,
  /** s: before the dolphin sets off; the somersault; the tickle; the leap over her; the gladness at the end. */
  readyS: 1.2, flipS: 1.4, circleS: 1.8, jumpS: 2.6, cheerS: 4,
  /** m: the radius of the dolphin's round of her as it tickles; m high its leap over her goes; m before and after her it starts and lands. */
  roundM: 1.7, overH: 3.6, overM: 4.5,
  reward: 3,
  /** The camera of a play: so far and so steep that both of them are in the frame (m, rad). */
  camM: 8, camPitch: 0.4,
} as const;

/** m along the way at each of its points, and the length. */
export const WAY_AT: readonly number[] = DOLPHIN_WAY.reduce<number[]>((a, p, i) => { a.push(i ? a[i - 1] + Math.hypot(p.x - DOLPHIN_WAY[i - 1].x, p.z - DOLPHIN_WAY[i - 1].z) : 0); return a; }, []);
export const WAY_LEN = WAY_AT[WAY_AT.length - 1];
/** m along the way where the first half ends: the dolphin waits there for her. */
export const HALF_AT = WAY_LEN / 2;
export const WAY_START: XZ = DOLPHIN_WAY[0], WAY_END: XZ = DOLPHIN_WAY[DOLPHIN_WAY.length - 1];

/** The point `s` m along the way (clamped), and where the way looks there (yaw: atan2(dx, dz)). */
export function wayAt(s: number): { x: number; z: number; yaw: number } {
  const c = Math.max(0, Math.min(WAY_LEN, s));
  let i = 1;
  while (i < WAY_AT.length - 1 && WAY_AT[i] < c) i++;
  const a = DOLPHIN_WAY[i - 1], b = DOLPHIN_WAY[i], f = (c - WAY_AT[i - 1]) / ((WAY_AT[i] - WAY_AT[i - 1]) || 1);
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}

/** Where `p` stands against the way: m along it, m off it, and the way it looks there. */
export function projectWay(p: XZ): { s: number; off: number; yaw: number } {
  let best = { s: 0, off: Infinity, yaw: wayAt(0).yaw };
  for (let i = 1; i < DOLPHIN_WAY.length; i++) {
    const a = DOLPHIN_WAY[i - 1], b = DOLPHIN_WAY[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (len * len)));
    const off = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
    if (off < best.off) best = { s: WAY_AT[i - 1] + len * t, off, yaw: Math.atan2(dx, dz) };
  }
  return best;
}
/** m from `p` to the way. */
export const offWay = (p: XZ): number => projectWay(p).off;
/** m on each side of the way that nothing of the floor life grows in (./scenery.ts, ./spring-flowers.ts, ./summer-things.ts). */
export const DOLPHIN_KEEP = 5;
/** Whether a world point lies within `margin` m of the way: the floor life keeps off it (./scenery.ts). */
export const inDolphinWay = (x: number, z: number, margin = 0): boolean => offWay({ x, z }) <= margin;

/** m along the way of each of its bends sharp enough for a leap (DOLPHIN.bendA). */
export const BENDS: readonly number[] = DOLPHIN_WAY.flatMap((p, i) => {
  if (i === 0 || i === DOLPHIN_WAY.length - 1) return [];
  const a = DOLPHIN_WAY[i - 1], b = DOLPHIN_WAY[i + 1];
  const t = Math.atan2(b.x - p.x, b.z - p.z) - Math.atan2(p.x - a.x, p.z - a.z);
  return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) >= DOLPHIN.bendA ? [WAY_AT[i]] : [];
});

export type Phase = 'ready' | 'lead' | 'tease' | 'flip' | 'rest' | 'chase' | 'circle' | 'jump' | 'cheer' | 'over';
export type Event = 'go' | 'touch' | 'turn' | 'tease' | 'leap' | 'finish' | 'land' | 'quit';

export interface Dolphin {
  x: number; z: number; yaw: number;
  /** 0…1 through a somersault, a tease, a round, a jump; 0 otherwise. */
  t: number;
}
export interface Chase {
  readonly phase: Phase;
  /** The first half (she catches) is over: the roles are swapped. */
  readonly swapped: boolean;
  readonly dolphin: Readonly<Dolphin>;
  /** m over the swimming height: its waves, its leaps up at the bends, the arc over her at the end. */
  readonly lift: number;
  /** rad: its nose up (+) or down along its waves and leaps. */
  readonly pitch: number;
  /** m along the way the dolphin has come in the first half (the trail of stars behind it is laid up to here). */
  readonly led: number;
  /** Where the dolphin lands its leap at the end (set once the leap begins), else null. */
  readonly jumpTo: XZ | null;
  /** Where she was as the leap over her began (set with jumpTo), else null. */
  readonly jumpOver: XZ | null;
  /** One frame: where she is; `blocked` - a talk, a task, a scene took the game. */
  step(dt: number, her: XZ, blocked: boolean): Event[];
}

const gapOf = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = (f: number) => { const c = Math.max(0, Math.min(1, f)); return c * c * (3 - 2 * c); };

export function createChase(): Chase {
  let phase: Phase = 'ready', t = 0, swapped = false, s = 0, swum = 0, lift = 0, pitch = 0;
  /** s of the current leap up (−1: none) and the bends already leapt; her place along the way a frame ago (the bends she passes in the second half). */
  let leapT = -1, leapt = 0, herWas = 0;
  const d: Dolphin = { x: WAY_START.x, z: WAY_START.z, yaw: wayAt(0).yaw, t: 0 };
  let from = { x: 0, z: 0 }, pre = { x: 0, z: 0 }, to = { x: 0, z: 0 }, over = { x: 0, z: 0 };
  const round = { a: 0 };
  /** The somersault's place: ahead of her and a little aside, so that it is beside her hand and not through her. */
  let flipFrom = { x: 0, z: 0 }, flipTo = { x: 0, z: 0 };
  const face = (x: number, z: number) => { if (Math.hypot(x, z) > 1e-3) d.yaw = Math.atan2(x, z); };
  const go = (dt: number, tx: number, tz: number, speed: number) => {
    const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz);
    if (l < 1e-3) return 0;
    const k = Math.min(1, (speed * dt) / l);
    d.x += dx * k; d.z += dz * k; face(dx, dz);
    return l * k;
  };
  /** Its place on the way at `s`, weaving off the line (less near the ends of the way: the start and the bends stay where they are). */
  const onWay = (at: number) => {
    const p = wayAt(at), w = DOLPHIN.weaveA * Math.sin((at / DOLPHIN.weaveL) * Math.PI * 2) * Math.min(1, at / 6);
    const x = p.x + Math.cos(p.yaw) * w, z = p.z - Math.sin(p.yaw) * w;
    face(x - d.x, z - d.z);
    d.x = x; d.z = z;
  };
  /** The waves of its swim: up and down by the metres swum; the leap up at a bend on top of them. */
  const waves = (dt: number) => {
    const k = (swum / DOLPHIN.waveL) * Math.PI * 2;
    lift = DOLPHIN.waveA * (1 - Math.cos(k));
    pitch = 0.35 * Math.sin(k);
    if (leapT >= 0) {
      leapT += dt;
      const u = Math.min(1, leapT / DOLPHIN.candleS);
      lift += DOLPHIN.candleH * 4 * u * (1 - u); pitch = 1.1 * (1 - 2 * u);
      if (u >= 1) leapT = -1;
    }
  };
  const leapAt = (at: number, was: number): boolean => {
    while (leapt < BENDS.length && BENDS[leapt] <= was) leapt++;
    if (leapt < BENDS.length && BENDS[leapt] <= at && leapT < 0) { leapt++; leapT = 0; return true; }
    return false;
  };
  return {
    get phase() { return phase; },
    get swapped() { return swapped; },
    get dolphin() { return d; },
    get lift() { return lift; },
    get pitch() { return pitch; },
    get led() { return s; },
    get jumpTo() { return phase === 'jump' || phase === 'cheer' ? to : null; },
    get jumpOver() { return phase === 'jump' || phase === 'cheer' ? over : null; },
    step(dt, her, blocked) {
      if (phase === 'over') return [];
      if (blocked || (phase !== 'jump' && phase !== 'cheer' && offWay(her) > DOLPHIN.leaveM)) {
        const said: Event[] = phase === 'cheer' || phase === 'jump' ? [] : ['quit'];
        phase = 'over'; lift = 0; pitch = 0;
        return said;
      }
      t += dt;
      const out: Event[] = [];
      const gap = gapOf(her, d), herS = projectWay(her).s;
      // the end of the way reached (whichever half she is in): the dolphin comes from behind her and leaps over her
      if (phase !== 'jump' && phase !== 'cheer' && phase !== 'ready' && gapOf(her, WAY_END) < DOLPHIN.endM) {
        phase = 'jump'; t = 0; from = { x: d.x, z: d.z }; leapT = -1;
        const fwd = wayAt(WAY_LEN).yaw;
        over = { x: her.x, z: her.z };
        pre = { x: her.x - Math.sin(fwd) * DOLPHIN.overM, z: her.z - Math.cos(fwd) * DOLPHIN.overM };
        to = { x: her.x + Math.sin(fwd) * DOLPHIN.overM, z: her.z + Math.cos(fwd) * DOLPHIN.overM };
        d.t = 0;
        return ['finish'];
      }
      switch (phase) {
        case 'ready':
          // the dolphin looks on at the start until a moment has passed
          lift = 0; pitch = 0;
          if (t >= DOLPHIN.readyS) { phase = 'lead'; t = 0; out.push('go'); }
          break;
        case 'lead':
        case 'tease': {
          // a touch counts once it has swum a real stretch; a swim past it is a catch at once, once it has left the start
          const passed = herS > s;
          if ((passed && s >= DOLPHIN.headM && gap < DOLPHIN.passM) || (s >= DOLPHIN.catchFromM && gap < DOLPHIN.catchM)) {
            phase = 'flip'; t = 0; d.t = 0; swapped = true; leapT = -1; out.push('touch'); flipFrom = { x: d.x, z: d.z };
            const y = projectWay(her).yaw;
            flipTo = { x: her.x + Math.sin(y) * 2.4 + Math.cos(y) * 1, z: her.z + Math.cos(y) * 2.4 - Math.sin(y) * 1 };
            break;
          }
          if (phase === 'lead') {
            // left far behind (or the middle reached): it turns to her and teases
            if ((gap > DOLPHIN.teaseM && s > 6) || s >= HALF_AT) { phase = 'tease'; t = 0; d.t = 0; out.push('tease'); break; }
            const was = s;
            s = Math.min(HALF_AT, s + DOLPHIN.leadSpeed * dt); swum += s - was;
            onWay(s);
            if (leapAt(s, was)) out.push('leap');
            waves(dt);
          } else {
            // the tease: nose to her, a wriggle on the spot (d.t runs round), a little bob; she near - it swims on
            face(her.x - d.x, her.z - d.z);
            d.t = (t / 1.2) % 1;
            lift += (DOLPHIN.waveA * 0.6 - lift) * Math.min(1, dt * 4); pitch = 0.25 * Math.sin(t * 6);
            if (gap < DOLPHIN.comeM && s < HALF_AT) { phase = 'lead'; t = 0; d.t = 0; }
          }
          break;
        }
        case 'flip':
          d.t = Math.min(1, t / DOLPHIN.flipS);
          lift += (0.6 - lift) * Math.min(1, dt * 4); pitch = 0;
          { const e = smooth(t / 0.6); d.x = flipFrom.x + (flipTo.x - flipFrom.x) * e; d.z = flipFrom.z + (flipTo.z - flipFrom.z) * e; face(her.x - d.x, her.z - d.z); }
          if (t >= DOLPHIN.flipS) { phase = 'rest'; t = 0; d.t = 0; out.push('turn'); herWas = herS; }
          break;
        case 'rest':
          // it bobs and looks on until she swims off: standing, she is never touched
          face(her.x - d.x, her.z - d.z);
          lift += (0.4 + 0.25 * Math.sin(t * 2) - lift) * Math.min(1, dt * 4); pitch = 0;
          if (gap > DOLPHIN.headM) { phase = 'chase'; t = 0; }
          break;
        case 'chase': {
          swum += go(dt, her.x, her.z, gap > DOLPHIN.farM ? DOLPHIN.chaseFar : DOLPHIN.chaseSpeed);
          // she swims past a bend of the way: it leaps up behind her
          if (leapAt(herS, herWas)) out.push('leap');
          herWas = Math.max(herWas, herS);
          waves(dt);
          if (gapOf(her, d) < DOLPHIN.catchM) { phase = 'circle'; t = 0; leapT = -1; round.a = Math.atan2(d.x - her.x, d.z - her.z); out.push('touch'); }
          break;
        }
        case 'circle': {
          d.t = Math.min(1, t / DOLPHIN.circleS);
          // the tickle: one round of her, the angle running on from where the touch was; the way it looks is along the circle
          const a = round.a + d.t * Math.PI * 2;
          d.x = her.x + Math.sin(a) * DOLPHIN.roundM; d.z = her.z + Math.cos(a) * DOLPHIN.roundM;
          d.yaw = a + Math.PI / 2;
          lift = 0.5 + 0.5 * Math.sin(d.t * Math.PI * 4); pitch = 0;
          if (t >= DOLPHIN.circleS) { phase = 'rest'; t = 0; d.t = 0; herWas = Math.max(herWas, herS); }
          break;
        }
        case 'jump': {
          // it swims round behind her first, then leaps in an arc over her (`d.t`: 0…1 through the arc); the arc goes with her
          // if she swims on (she may reach the very end of the way a moment later)
          const fwd = wayAt(WAY_LEN).yaw;
          over = { x: her.x, z: her.z };
          pre = { x: her.x - Math.sin(fwd) * DOLPHIN.overM, z: her.z - Math.cos(fwd) * DOLPHIN.overM };
          to = { x: her.x + Math.sin(fwd) * DOLPHIN.overM, z: her.z + Math.cos(fwd) * DOLPHIN.overM };
          const f = Math.min(1, t / DOLPHIN.jumpS), A = 0.35;
          if (f < A) {
            const e = smooth(f / A);
            d.x = from.x + (pre.x - from.x) * e; d.z = from.z + (pre.z - from.z) * e;
            face(over.x - d.x, over.z - d.z);
            lift *= 1 - Math.min(1, dt * 4); pitch = 0; d.t = 0;
          } else {
            const u = (f - A) / (1 - A);
            d.x = pre.x + (to.x - pre.x) * u; d.z = pre.z + (to.z - pre.z) * u;
            face(to.x - pre.x, to.z - pre.z);
            d.t = u; lift = DOLPHIN.overH * 4 * u * (1 - u); pitch = 1.1 * (1 - 2 * u);
          }
          if (f >= 1) { phase = 'cheer'; t = 0; lift = 0; pitch = 0; d.t = 0; out.push('land'); }
          break;
        }
        case 'cheer':
          lift = 0.3 * Math.abs(Math.sin(t * 3)); pitch = 0;
          if (t >= DOLPHIN.cheerS) phase = 'over';
          break;
      }
      return out;
    },
  };
}
