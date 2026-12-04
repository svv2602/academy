import { execFileSync } from 'node:child_process';
import { freemem, loadavg, totalmem } from 'node:os';

// Waiting for what the game does in its own time, by the game's clock (window.__game.time, ?debug only): on the slow CI
// runner a second of game time takes many of the wall clock, so a wait by the wall clock there failed while the game was
// right (tools/clock-waits.mjs lists the waits that may still count the wall clock).
// A frame counts at most 0.05 s of game time (src/game/loop.ts), so the game runs at min(1, 0.05 x frames a second):
// at 3 frames a second (the desktop sizes under software rendering on the CI runner) N s of game time take up to 6.7N s
// of the clock - set the limits with that in mind; a wait that may run to its limit on a normal path is a wait by the
// clock, not by the game.
//
//   const { gameUntil, gameFor } = gameWaits(page, { ceiling: T(600000) });   (clock: helper)
//   await gameFor(() => !__game.busy, null, 30);          // fails after 30 s of game time
//   if (!(await gameUntil(pred, arg, 5))) ...             // false after 5 s of game time
//
// A game that stands still - its time does not move for STALL_MS of the wall clock (a forgotten __game.still, a frozen
// frame, a pause) - fails at once with what holds it, instead of hanging until the wall-clock ceiling (the job of the CI
// would then end by its own limit and the cause would be lost).

/** Wall-clock ms with no step of the game's time that count as a game standing still (the slowest runner: a frame in 2-3 s). */
export const STALL_MS = 60000;

/** The waits of one page. `ceiling`: wall-clock ms for a game that keeps moving yet never comes to the condition. */
export function gameWaits(page, { ceiling = 600000, stall = STALL_MS } = {}) {
  let n = 0;
  /** Waits for `pred(arg)` in the page: true when it holds, false once `seconds` of game time have passed without it. */
  const gameUntil = async (pred, arg, seconds) => {
    const id = `__gw${++n}`;
    const t0 = await page.evaluate((id) => { window[id] = { t: __game.time, at: performance.now() }; return __game.time; }, id);
    const key = JSON.stringify(id);
    // The condition is read on every frame (polling by frames: a state that lasts one frame is seen). A page that draws
    // no frames at all would never read it, nor see the game stand still - and the walkthrough hung to the ceiling, its
    // cause lost (2026-12-04, the part "episodes" killed after 600 s twice). So a second watch, by the clock once a
    // second, sees what the first cannot: no step of the game's time - or no frame - for `stall` ms.
    const byFrames = page.waitForFunction(`(() => {
      const w = window[${key}];
      if (!w) return 'gone';
      const now = __game.time;
      w.frame = performance.now();
      if (now !== w.t) { w.t = now; w.at = performance.now(); }
      if ((${pred})(${JSON.stringify(arg)})) return 'yes';
      if (now - ${t0} > ${seconds}) return 'no';
      if (performance.now() - w.at > ${stall}) return 'stall';
      return false;
    })()`, null, { timeout: ceiling }).then((h) => h.jsonValue()); /* clock: ceiling */
    const byClock = page.waitForFunction(`(() => {
      const w = window[${key}];
      if (!w) return 'gone';
      return performance.now() - Math.max(w.at, w.frame ?? w.at) > ${stall} ? 'stall' : false;
    })()`, null, { timeout: ceiling, polling: 1000 }).then((h) => h.jsonValue()); /* clock: ceiling */
    // the one that loses ends as the record goes ('gone'), or at the ceiling - never an unhandled rejection
    byFrames.catch(() => {}); byClock.catch(() => {});
    const how = await Promise.race([byFrames, byClock.then((v) => (v === 'gone' ? new Promise(() => {}) : v))]);
    const frames = await page.evaluate((id) => { const w = window[id]; delete window[id]; return w ? Math.round(performance.now() - (w.frame ?? w.at)) : null; }, id).catch(() => null);
    if (how === 'stall') {
      const st = await page.evaluate(() => ({ time: __game.time, paused: !!__game.paused, still: !!__game.isStill, busy: __game.busy, hidden: document.hidden,
        world: __game.world, transitioning: __game.transitioning })).catch(() => null);
      const msg = `the game stands still: its time has not moved for ${stall / 1000} s of the clock (${JSON.stringify(st)}; the last frame read ${frames} ms ago)`;
      console.log(msg);   // in the log even where the caller's .catch() gives its own message
      throw new Error(msg);
    }
    return how === 'yes';
  };
  /** The same as a promise that fails once `seconds` of game time have passed without `pred` (for `.catch` and `.then`). */
  const gameFor = async (pred, arg, seconds) => {
    if (!(await gameUntil(pred, arg, seconds))) throw new Error(`not within ${seconds} s of game time`);
  };
  return { gameUntil, gameFor };
}

/**
 * `p` (a call into the page, a picture), failing with `message()` once PAGE_CALL_MS of the clock (scaled by `T`, E2E_SLOW) have passed without it: a
 * page.evaluate has no limit of its own, and a page that stopped answering held a part of the probe world to the end
 * of its limit with nothing said (2026-12-04). The clock is the right measure here: the page is not answering at all.
 */
export function answers(p, T, message) {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(message())), T(PAGE_CALL_MS)); }); /* clock: ceiling */
  late.catch(() => {});
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/**
 * The machine now, in one line: free memory, the load, the processes of Chrome and their memory (for a page that stopped
 * answering - a runner tired after a long part before, or a page of its own stuck; 2026-12-04, the part "episodes" after
 * "sky-grey" in one CI job killed at its limit three times, green alone six times).
 */
export function machineNow() {
  const mb = (b) => Math.round(b / 1048576);
  let chrome = 'unknown';
  try {
    const rows = execFileSync('ps', ['-eo', 'rss,comm'], { encoding: 'utf8', timeout: 5000 }).split('\n').filter((l) => /chrom/i.test(l));
    chrome = `${rows.length} process(es) of Chrome, ${mb(rows.reduce((a, l) => a + Number(l.trim().split(/\s+/)[0]) * 1024, 0))} MB`;
  } catch { /* no ps */ }
  return `memory ${mb(freemem())} of ${mb(totalmem())} MB free, load ${loadavg().map((v) => v.toFixed(1)).join(' ')}, ${chrome}`;
}
/** ms of the clock a call into the page may take: a page.evaluate has no limit of its own, and a page that stopped answering hung the part to its end. */
export const PAGE_CALL_MS = 120000;

