/**
 * Places to sit up high (the customer's words of 2026-12-07 21:58: «места посидеть» for the flight on bought wings;
 * 2026-12-08 06:4x: the poses of the Universal Animation Library, not by code - the pose by code was «невнятная»).
 * Standing on a top higher than PERCH_MIN over the relief (a roof, a rock, a tier of the cake: WorldGround.support), she
 * gets the button «Посидіти»: she turns to the nearest edge of the top, steps to it and sits down on it (Sitting_Enter,
 * then Sitting_Idle_Loop), her legs over the edge; the camera draws back and up over the world. Any move, a jump, or
 * something taking the controls - she gets up (Sitting_Exit) and is free. Nothing is saved.
 *
 * The library's sitting is on a chair: its pelvis comes down only to the height of a seat. On a top she sits on its
 * edge, so her body goes down with the pelvis of the clip, by as much as the seat is high (`sinkOf`).
 */

/** m over the relief: a top she stands on this high is a place to sit. */
export const PERCH_MIN = 1.5;
/** The camera while she sits: its distance (m) and its least pitch (rad) - back and up, over the world. */
export const PERCH_CAM = { dist: 8.5, pitch: 0.55 } as const;
/** m: how far she looks for an edge of the top round her, and in steps of how much. */
export const EDGE_FAR = 4, EDGE_STEP = 0.05;
/** m: a drop this deep past the top is its edge (a ledge, not the slope of a round roof); she sits this far in from it. */
export const EDGE_DROP = 1, EDGE_IN = 0.18;
/**
 * m: an edge of the relief itself this deep is a place to sit in a world of ledges (WorldGround.ledges: the islands of the
 * sky, 22 m over the sea of clouds; the customer's «1,2,3,4 - да» of 2026-12-09) - a hill's step is not one.
 */
export const LEDGE_DROP = 3;
/**
 * m: a ledge is a place to sit only when its edge is this near - she has walked up to the rail on the rim (the sky keeps
 * her 1.2 m and her radius inside it): not all the band along an island's edge, where its mailbox and signposts stand.
 */
export const LEDGE_NEAR = 1.9;
/** m: her pelvis over the top when sitting on it. */
export const SEAT = 0.06;
/** The speed the getting up plays at: quick, the child asked to move. */
export const UP_SPEED = 1.6;

/**
 * The nearest edge of a top round (x, z): the direction (rad, as her heading: atan2(dx, dz)) and the distance to it,
 * looked for in 16 directions; null - none within EDGE_FAR. `topAt(x, z)` - the height she would stand at there.
 */
export function edgeOf(topAt: (x: number, z: number) => number, x: number, z: number, top: number, drop = EDGE_DROP): { dir: number; d: number } | null {
  let best: { dir: number; d: number } | null = null;
  for (let k = 0; k < 16; k++) {
    const dir = (k / 16) * Math.PI * 2, sx = Math.sin(dir), sz = Math.cos(dir);
    const off = (d: number) => topAt(x + sx * d, z + sz * d) < top - drop;
    for (let n = 1; n * EDGE_STEP <= EDGE_FAR; n++) {
      if (!off(n * EDGE_STEP)) continue;
      // the edge itself, between the last step on the top and the first off it: directions a step apart are told apart
      let lo = (n - 1) * EDGE_STEP, hi = n * EDGE_STEP;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (off(mid)) hi = mid; else lo = mid; }
      if (!best || hi < best.d) best = { dir, d: hi };
      break;
    }
  }
  return best;
}

/**
 * How far down her body goes now (m, from the model's place standing): with the pelvis of the clip, from 0 standing
 * (`zNow` = `zStand`, the pelvis's height in its clips) to all of `sink` seated (`zNow` = `zSit`).
 */
export function sinkOf(zNow: number, zStand: number, zSit: number, sink: number): number {
  const frac = (zStand - zNow) / (zStand - zSit || 1);
  return Math.min(1, Math.max(0, frac)) * sink;
}

/** Whether she stands on a place to sit: on the ground of a top (`ground`) that high over the relief under her. */
export const perched = (grounded: boolean, ground: number, relief: number, feet: number) =>
  grounded && ground - relief >= PERCH_MIN && Math.abs(feet - ground) < 0.05;

/**
 * Whether she stands by a ledge of the relief (a world of ledges, WorldGround.ledges): on the relief itself, an edge
 * LEDGE_DROP deep within EDGE_FAR round her. `topAt` - the ground she would stand at there.
 */
export function onLedge(grounded: boolean, ground: number, relief: number, feet: number, topAt: (x: number, z: number) => number, x: number, z: number): boolean {
  if (!grounded || Math.abs(ground - relief) >= 0.05 || Math.abs(feet - ground) >= 0.05) return false;
  // asked each frame: eight looks at LEDGE_NEAR first (past a ledge the void goes on), the edge itself only by one
  let past = false;
  for (let k = 0; k < 8 && !past; k++) { const a = (k / 8) * Math.PI * 2; past = topAt(x + Math.sin(a) * LEDGE_NEAR, z + Math.cos(a) * LEDGE_NEAR) < ground - LEDGE_DROP; }
  const e = past ? edgeOf(topAt, x, z, ground, LEDGE_DROP) : null;
  return !!e && e.d <= LEDGE_NEAR;
}

/**
 * Whether she floats over a place to sit in the water (the customer's «да» of 2026-12-09 to sitting under water): a top
 * that high over the floor under her (a rock, the lookout of the whale), and she is not rising (`rise` m over her height
 * of swimming, ./swim.ts).
 */
export const perchedSwim = (ground: number, relief: number, rise: number) => ground - relief >= PERCH_MIN && rise < 0.05;
