/**
 * The course of a game of motion (src/game/motion/): a row of three targets on a stretch of level ground or water, the way
 * she moves along it and the judging of her step. A world gives the place (`Course`) and the way (`run`: she runs herself;
 * `drift`: the flow carries her on and she steers across; `hop`: she goes along the near edge and hops to the target she stays at); the engine (./play.ts) and the view (the world's) do the rest.
 * Pure: no Three.js, no page, no world's or resident's name (shared-code.test.ts).
 *
 * The axes: `a` across (to the right of the way), `d` along it. At `yaw` 0 the way runs along +z and `a` along +x.
 */
export type Way = 'run' | 'drift' | 'hop';

export interface Course {
  /** The world point of the arena's origin, and the yaw of its way (0: along +z). */
  x: number; z: number; yaw: number;
  way: Way;
  /** m from her start to the row of targets; between the centres of two targets; the opening of a target (between its posts). */
  rowD: number; gap: number; open: number;
  /** m her start is behind the origin line (and `startA` across: a drift starts between two targets, so that doing nothing chooses none); the bounds: across (± from the middle), back and forward. */
  startD: number; startA?: number; boundA: number; backD: number; fwdD: number;
  /** m/s she moves at: her run, or her steering across for a drift. */
  speed: number;
  /** m the row holds her off before the posts, how far a wrong target takes her back, s that lasts. */
  hold: number; springTo: number; springS: number;
  /** A drift: m/s the flow carries her along, m before the row where it stops and waits for her choice, s she must stay in one opening to choose it. */
  flow?: number; waitD?: number; dwellS?: number;
  /** A hop: s a hop lasts and m it rises (the edge is `rowD - waitD` along the way, the targets at `rowD`). */
  hop?: { s: number; h: number };
}

/** A place in the arena. */
export interface Spot { a: number; d: number }

/** Where the three targets stand across the row: -gap, 0, gap. */
export const centres = (c: Course): number[] => [-c.gap, 0, c.gap];

export function toWorld(c: Course, s: Spot): { x: number; z: number } {
  const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  return { x: c.x + s.a * cy + s.d * sy, z: c.z - s.a * sy + s.d * cy };
}
export function toArena(c: Course, x: number, z: number): Spot {
  const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z;
  return { a: dx * cy - dz * sy, d: dx * sy + dz * cy };
}

/** The target whose opening holds `a` (inside its posts with the posts' width kept clear), -1 - none. */
export function targetOf(c: Course, a: number): number {
  const m = centres(c);
  for (let i = 0; i < m.length; i++) if (Math.abs(a - m[i]) < c.open / 2 - 0.15) return i;
  return -1;
}

/** s: the longest step the movement of a game takes; a frame of a slow phone (1.5-8 s) is cut into steps of this size (`subSteps`). */
export const MAX_STEP = 0.1;
/** A frame of `dt` s as the steps the movement takes: equal, none longer than `max`; a frame that is long never jumps over a target or a dwell. */
export function subSteps(dt: number, max = MAX_STEP): number[] {
  if (!(dt > 0)) return [];
  const n = Math.max(1, Math.ceil(dt / max - 1e-9));
  return Array.from({ length: n }, () => dt / n);
}

/**
 * One step of her run: from `p` by `v` (m/s, in arena axes) for `dt`: kept in the bounds, and held off the row of targets
 * except in an opening. `through` - the target she has run into this step (its opening, past the row), else -1.
 */
export function run(c: Course, p: Spot, v: { a: number; d: number }, dt: number): { to: Spot; through: number } {
  const a = Math.max(-c.boundA, Math.min(c.boundA, p.a + v.a * dt));
  let d = Math.max(c.backD, Math.min(c.fwdD, p.d + v.d * dt));
  let through = -1;
  if (d > c.rowD - c.hold) {
    const g = targetOf(c, a);
    if (g < 0) {
      // the posts and the wall between the targets: along the row she slides, she does not go through
      d = Math.min(d, c.rowD - c.hold);
      if (p.d > c.rowD - c.hold) d = p.d;     // already past it (the spring has her back, a target she may stand in)
    } else if (d >= c.rowD) through = g;
  }
  return { to: { a, d }, through };
}

/**
 * The target a press stands for: `xs` are the screen columns (px) of the three targets, `x` where she pressed. The nearest
 * column wins, generously - anywhere within 0.6 of the spacing of two targets, so a thumb that is a little off the arch still
 * means the arch; a press far out to the side (further than that) means no target, only a stick.
 */
export function pickTarget(xs: readonly number[], x: number): number {
  let gap = Infinity;
  for (let i = 1; i < xs.length; i++) gap = Math.min(gap, Math.abs(xs[i] - xs[i - 1]));
  if (!Number.isFinite(gap) || gap < 40) gap = 40;
  let best = -1, bd = Infinity;
  xs.forEach((cx, i) => { const d = Math.abs(cx - x); if (d < bd) { bd = d; best = i; } });
  return bd <= gap * 0.6 ? best : -1;
}

/**
 * Her own way to the target `i` she was shown by a press (no finger moves her): a run goes diagonally to the opening and
 * through the row (the row's hold slides her in); a drift or a hop only steers across - the flow, or the dwell, does the rest.
 * m/s in arena axes, never more than the step to the middle (she does not overshoot and shake).
 */
export function goalVelocity(c: Course, p: Spot, i: number, dt: number): { a: number; d: number } {
  const mid = centres(c)[i], da = mid - p.a, step = Math.max(dt, 1e-6);
  if (c.way !== 'run') return { a: Math.max(-c.speed, Math.min(c.speed, da / step)), d: 0 };
  const dd = c.rowD + 0.4 - p.d, len = Math.hypot(da, dd), k = len < 1e-6 ? 0 : Math.min(c.speed, len / step) / len;
  return { a: da * k, d: dd * k };
}

/** The state of a drift between steps: the target she has stayed in, for how long, and the one she is carried through. */
export interface Drift { at: number; held: number; chosen: number; hopT: number; fromA: number }
export const freshDrift = (): Drift => ({ at: -1, held: 0, chosen: -1, hopT: 0, fromA: 0 });

/**
 * One step of a drift: the flow carries her along; `steer` (-1..1) moves her across. Before the row (`waitD`) the flow stops
 * and waits: staying in the opening of one target for `dwellS` is the choice, and then the flow carries her through it. The
 * sides and the back are kept; a target in `blocked` (tried) is no choice; nothing happens to her for missing: she steers on. `through` as for `run`.
 */
export function drift(c: Course, p: Spot, steer: number, dt: number, st: Drift, blocked: readonly boolean[] = []): { to: Spot; through: number } {
  const flow = c.flow ?? 2.4, waitD = c.waitD ?? 2.4, dwell = c.dwellS ?? 0.8;
  let a = p.a, d = p.d;
  if (st.chosen >= 0) {
    // carried through the chosen target: along the way, drawn to its middle
    const mid = centres(c)[st.chosen];
    a += Math.max(-1, Math.min(1, (mid - a) * 3)) * c.speed * dt;
    d += flow * 1.6 * dt;
    return { to: { a, d }, through: d >= c.rowD ? st.chosen : -1 };
  }
  a = Math.max(-c.boundA, Math.min(c.boundA, a + steer * c.speed * dt));
  const stop = c.rowD - waitD;
  if (d < stop) {
    // the flow slows as the row comes near: the last metres are easy
    const k = Math.max(0.25, Math.min(1, (stop - d) / 2));
    d = Math.min(stop, d + flow * k * dt);
  } else {
    d = stop;
    const at0 = targetOf(c, a), at = at0 >= 0 && blocked[at0] ? -1 : at0;   // a target that was tried holds nothing
    if (at >= 0 && at === st.at) st.held += dt; else { st.at = at; st.held = 0; }
    if (at >= 0 && st.held >= dwell) st.chosen = at;
  }
  return { to: { a, d }, through: -1 };
}

/**
 * One step of a hop: she goes along the edge (`steer` -1..1, the sides kept) and stays over the opening of a target for
 * `dwellS` to choose it; then she hops there over `hop.s` seconds, `st.hopT` counting. A target tried is no choice. `through`
 * is the target she has landed on (the hop over), else -1. Along the way she stands at the edge (`rowD - waitD`).
 */
export function hop(c: Course, p: Spot, steer: number, dt: number, st: Drift, blocked: readonly boolean[] = []): { to: Spot; through: number } {
  const edge = c.rowD - (c.waitD ?? 2.4), dwell = c.dwellS ?? 0.6, len = c.hop?.s ?? 0.7;
  if (st.chosen >= 0) {
    st.hopT += dt;
    const u = Math.min(1, st.hopT / len), mid = centres(c)[st.chosen];
    return { to: { a: st.fromA + (mid - st.fromA) * u, d: edge + (c.rowD - edge) * u }, through: u >= 1 ? st.chosen : -1 };
  }
  const a = Math.max(-c.boundA, Math.min(c.boundA, p.a + steer * c.speed * dt));
  const at0 = targetOf(c, a), at = at0 >= 0 && blocked[at0] ? -1 : at0;
  if (at >= 0 && at === st.at) st.held += dt; else { st.at = at; st.held = 0; }
  if (at >= 0 && st.held >= dwell) { st.chosen = at; st.hopT = 0; st.fromA = a; }
  return { to: { a, d: edge }, through: -1 };
}

/**
 * After the answer the frame goes on until the game is taken away: she is held where the course puts her when a hop is in the air
 * or when the view has a floor of its own (floorAt: a cloud, not the ground). Without this she dropped to the world's ground level
 * (the sea of cloud, 22 m down in the sky) and the winning frame showed no one.
 */
export function holdsHeroAfterEnd(view: { floorAt?: unknown }, inArc: boolean): boolean {
  return inArc || view.floorAt !== undefined;
}
