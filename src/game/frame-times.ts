/**
 * The times of the frames (the customer's «делаем все 4» of 2026-12-07, «без рывков»; the idea of 3DSceneRenderer's
 * frame sampler): under ?debug the frame (./loop.ts) writes how long each frame took, the last RING of them, and the
 * walkthrough reads them block by block - how many frames were over JANK_MS, the longest and when, the median.
 * Printed only (tools/shot.mjs `jank in …`): nothing fails on it yet.
 */

/** Frames kept; ms: a frame longer than this is a jank (under 17 fps for its moment). */
export const RING = 4000, JANK_MS = 60;

export interface FrameStats {
  /** Frames counted, over JANK_MS of them. */
  n: number; over: number;
  /** ms of the longest, and s from the first frame counted to it. */
  longest: number; at: number;
  /** ms: the median frame. */
  median: number;
}

const buf = new Float32Array(RING);
let count = 0;

/** The frames written since the page loaded (every frame, the ring keeping the last RING). */
export const frameTimes = {
  get count() { return count; },
  push(ms: number) { buf[count % RING] = ms; count++; },
  /** The frames since the count was `from` (those still in the ring; a count from a page before the reload - all of this page's). */
  since(from: number): FrameStats {
    const start = Math.max(from > count ? 0 : from, count - RING), n = count - start;
    if (n <= 0) return { n: 0, over: 0, longest: 0, at: 0, median: 0 };
    const all: number[] = [];
    let over = 0, longest = 0, at = 0, t = 0;
    for (let i = start; i < count; i++) {
      const ms = buf[i % RING];
      all.push(ms);
      if (ms > JANK_MS) over++;
      if (ms > longest) { longest = ms; at = t / 1000; }
      t += ms;
    }
    all.sort((a, b) => a - b);
    return { n, over, longest: Math.round(longest), at: Math.round(at * 10) / 10, median: Math.round(all[Math.floor(n / 2)]) };
  },
  /** The test's: forget all. */
  reset() { count = 0; },
};
