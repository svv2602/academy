/**
 * The chase with the dolphin of the sea (the customer's word of 2026-12-18; ./dolphin-play.ts draws it, ./layout.ts
 * DOLPHIN_WAY is the water it goes through). Pure: the rules of one play. Nothing is lost, timed or counted against her.
 *
 *   - the first half she catches the dolphin: it swims ahead a little slower than she, waits when she is left behind, and
 *     a touch (0.9 m) makes it somersault: «Тепер тікай!»;
 *   - the second half the dolphin catches her: it swims after her between her pace and her boosted one; a touch of its
 *     nose takes nothing - it circles round her once and swims on;
 *   - at the end of the way it jumps in an arc and they are glad together.
 * The boost is free while the play lasts (it is asked of the running game, never stored: ./dolphin-play.ts `setCatRace`).
 */
import { DOLPHIN_WAY } from './layout';

export interface XZ { readonly x: number; readonly z: number }

export const DOLPHIN = {
  /** m/s of the dolphin ahead of her (she swims 5.4) and after her (between her swim and her boosted one, 8.6). */
  leadSpeed: 4.6, chaseSpeed: 6,
  /** m/s of the dolphin coming to the end to jump: it may be far behind a boosted swim. */
  gladSpeed: 11,
  /** m: the dolphin ahead waits when she is this far behind. */
  waitM: 10,
  /** m: a touch (the dolphin's middle to hers: its nose is at her hand; passM: overtaking it counts as one); m: far enough apart to be chased again. */
  catchM: 1.7, passM: 2.4, headM: 3,
  /** m along the way the dolphin has to have swum before a touch counts: a real chase first, not a touch at the start. */
  catchFromM: 18,
  /** m: this far off the way and the play is left, quietly. */
  leaveM: 11,
  /** m of the end of the way where it is reached. */
  endM: 2.5,
  /** s: before the dolphin sets off; the somersault; one round of her; the jump; the gladness at the end. */
  readyS: 1.2, flipS: 1.4, circleS: 2, jumpS: 2.2, cheerS: 4,
  /** m: the radius of the dolphin's round of her. */
  roundM: 1.7,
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

export type Phase = 'ready' | 'lead' | 'flip' | 'rest' | 'chase' | 'circle' | 'jump' | 'cheer' | 'over';
export type Event = 'go' | 'touch' | 'turn' | 'finish' | 'quit';

export interface Dolphin {
  x: number; z: number; yaw: number;
  /** 0…1 through a somersault, a round, a jump; 0 otherwise. */
  t: number;
}
export interface Chase {
  readonly phase: Phase;
  /** The first half (she catches) is over: the roles are swapped. */
  readonly swapped: boolean;
  readonly dolphin: Readonly<Dolphin>;
  /** m over the swimming height: the arc of the jump. */
  readonly lift: number;
  /** Where the dolphin jumps at the end (set once the jump begins), else null. */
  readonly jumpTo: XZ | null;
  /** One frame: where she is; `blocked` - a talk, a task, a scene took the game. */
  step(dt: number, her: XZ, blocked: boolean): Event[];
}

const gapOf = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);

export function createChase(): Chase {
  let phase: Phase = 'ready', t = 0, swapped = false, lift = 0, s = 0;
  const d: Dolphin = { x: WAY_START.x, z: WAY_START.z, yaw: wayAt(0).yaw, t: 0 };
  let from = { x: 0, z: 0 }, to = { x: 0, z: 0 }, round = { a: 0 };
  /** The somersault's place: ahead of her and a little aside, so that it is beside her hand and not through her. */
  let flipFrom = { x: 0, z: 0 }, flipTo = { x: 0, z: 0 };
  const face = (x: number, z: number) => { if (Math.hypot(x, z) > 1e-3) d.yaw = Math.atan2(x, z); };
  const go = (dt: number, tx: number, tz: number, speed: number) => {
    const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz);
    if (l < 1e-3) return;
    const k = Math.min(1, (speed * dt) / l);
    d.x += dx * k; d.z += dz * k; face(dx, dz);
  };
  return {
    get phase() { return phase; },
    get swapped() { return swapped; },
    get dolphin() { return d; },
    get lift() { return lift; },
    get jumpTo() { return phase === 'jump' || phase === 'cheer' ? to : null; },
    step(dt, her, blocked) {
      if (phase === 'over') return [];
      if (blocked || (phase !== 'jump' && phase !== 'cheer' && offWay(her) > DOLPHIN.leaveM)) {
        const said: Event[] = phase === 'cheer' || phase === 'jump' ? [] : ['quit'];
        phase = 'over';
        return said;
      }
      t += dt;
      const out: Event[] = [];
      const gap = gapOf(her, d);
      // the end of the way reached (whichever half she is in): the dolphin comes and jumps over the water just before it
      if (phase !== 'jump' && phase !== 'cheer' && phase !== 'ready' && gapOf(her, WAY_END) < DOLPHIN.endM) {
        phase = 'jump'; t = 0; from = { x: d.x, z: d.z };
        const fwd = wayAt(WAY_LEN).yaw;
        to = { x: WAY_END.x + Math.sin(fwd) * 3.5 + Math.cos(fwd) * 1.2, z: WAY_END.z + Math.cos(fwd) * 3.5 - Math.sin(fwd) * 1.2 };
        d.t = 0;
        return ['finish'];
      }
      switch (phase) {
        case 'ready':
          // the dolphin looks on at the start until she is near and a moment has passed
          if (t >= DOLPHIN.readyS) { phase = 'lead'; t = 0; out.push('go'); }
          break;
        case 'lead': {
          // a touch counts once it has swum a real stretch; a swim past it (she is faster) is a catch at once, once it has left the start
          const passed = projectWay(her).s > s;
          if ((passed && s >= DOLPHIN.headM && gap < DOLPHIN.passM) || (s >= DOLPHIN.catchFromM && gap < DOLPHIN.catchM)) { phase = 'flip'; t = 0; d.t = 0; swapped = true; out.push('touch'); flipFrom = { x: d.x, z: d.z }; { const y = projectWay(her).yaw; flipTo = { x: her.x + Math.sin(y) * 2.4 + Math.cos(y) * 1, z: her.z + Math.cos(y) * 2.4 - Math.sin(y) * 1 }; } break; }
          if (gap <= DOLPHIN.waitM && s < HALF_AT) {
            s = Math.min(HALF_AT, s + DOLPHIN.leadSpeed * dt);
            const p = wayAt(s); d.x = p.x; d.z = p.z; d.yaw = p.yaw;
          }
          break;
        }
        case 'flip':
          d.t = Math.min(1, t / DOLPHIN.flipS);
          { const f = Math.min(1, t / 0.6), e = f * f * (3 - 2 * f); d.x = flipFrom.x + (flipTo.x - flipFrom.x) * e; d.z = flipFrom.z + (flipTo.z - flipFrom.z) * e; face(her.x - d.x, her.z - d.z); }
          if (t >= DOLPHIN.flipS) { phase = 'rest'; t = 0; d.t = 0; out.push('turn'); }
          break;
        case 'rest':
          // it sits and looks on until she swims off: standing, she is never touched
          if (gap > DOLPHIN.headM) { phase = 'chase'; t = 0; }
          break;
        case 'chase':
          go(dt, her.x, her.z, DOLPHIN.chaseSpeed);
          if (gapOf(her, d) < DOLPHIN.catchM) { phase = 'circle'; t = 0; round.a = Math.atan2(d.x - her.x, d.z - her.z); out.push('touch'); }
          break;
        case 'circle': {
          d.t = Math.min(1, t / DOLPHIN.circleS);
          // one round of her, the angle running on from where the touch was; the way it looks is along the circle
          const a = round.a + d.t * Math.PI * 2;
          d.x = her.x + Math.sin(a) * DOLPHIN.roundM; d.z = her.z + Math.cos(a) * DOLPHIN.roundM;
          d.yaw = a + Math.PI / 2;
          if (t >= DOLPHIN.circleS) {
            // out of the round it swims off a little behind her: the way back along her own line
            phase = 'rest'; t = 0; d.t = 0;
          }
          break;
        }
        case 'jump': {
          // it swims to the place over the water first, then leaps there in an arc (`d.t`: 0…1 through the arc)
          const f = Math.min(1, t / DOLPHIN.jumpS), p = Math.min(1, f / 0.8), e = p * p * (3 - 2 * p), u = Math.max(0, (f - 0.3) / 0.7);
          d.x = from.x + (to.x - from.x) * e; d.z = from.z + (to.z - from.z) * e;
          face(to.x - from.x, to.z - from.z);
          d.t = u; lift = 3.2 * 4 * u * (1 - u);
          if (f >= 1) { phase = 'cheer'; t = 0; lift = 0; d.t = 0; }
          break;
        }
        case 'cheer':
          if (t >= DOLPHIN.cheerS) phase = 'over';
          break;
      }
      return out;
    },
  };
}

