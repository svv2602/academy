/**
 * The time a task was seen by the child (the parents' report and the level rule, src/game/answers.ts): counted in
 * ticks of TICK_MS while the page is seen.
 *
 * Not the wall clock, for two reasons. On a hidden page nothing is counted, so the time she was away is left out. And
 * a device that draws slowly (a weak phone, the software drawing of the walkthrough's runner - a frame a second) shows
 * her the task late and answers her taps late: there a tick comes late too, held back by the frame being drawn, and a
 * late tick counts as one frame, FRAME_MS. Its long frames are the device's time, not hers, and the doubt is the
 * child's - this clock runs behind the wall on such a device, never ahead of it.
 */

/** ms between two ticks. */
export const TICK_MS = 250;
/** ms: what a late tick counts as, and how late a tick may be and still count whole - the game's own longest frame (src/game/loop.ts). */
export const FRAME_MS = 50;

export interface SeenClock {
  /** ms seen so far; never more than the `max` it was made with. */
  ms(): number;
  /** The page was hidden at some moment since the start. */
  away(): boolean;
  /** Ends the count: no tick is asked for any more. */
  stop(): void;
}

/** ms a stretch of `since` ms adds: itself when a tick could come in it in time, one frame when it is longer than that. */
export const seenMs = (since: number) => (since <= TICK_MS + FRAME_MS ? Math.max(0, since) : FRAME_MS);

/** Counts from now, until `stop()` or `max` ms seen (a task left open for an hour asks for no tick after that). */
export function seenClock(max: number): SeenClock {
  let ms = 0, last = performance.now(), timer: ReturnType<typeof setTimeout> | undefined, on = true, away = document.hidden;
  /** What was seen since the last count is added; `from now on` starts at this moment. */
  const count = () => { const now = performance.now(); if (!document.hidden) ms = Math.min(max, ms + seenMs(now - last)); last = now; };
  const arm = () => { timer = on && !document.hidden && ms < max ? setTimeout(tick, TICK_MS) : undefined; };
  const tick = () => { count(); arm(); };
  // hidden: what was seen up to now is counted and the ticks stop; back: the count starts from this moment
  const onVis = () => {
    clearTimeout(timer);
    if (document.hidden) { away = true; const now = performance.now(); ms = Math.min(max, ms + seenMs(now - last)); last = now; timer = undefined; }
    else { last = performance.now(); arm(); }
  };
  document.addEventListener('visibilitychange', onVis);
  arm();
  return {
    ms: () => (on && !document.hidden ? Math.min(max, ms + seenMs(performance.now() - last)) : ms),
    away: () => away,
    stop() {
      if (!on) return;
      count();
      on = false; clearTimeout(timer); timer = undefined;
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
