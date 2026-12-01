/**
 * The time a task was seen by the child (the parents' report and the level rule, src/game/answers.ts): the frames the
 * browser drew while the task was open, each counted FRAME_MS at most.
 *
 * Not the wall clock, for two reasons. A hidden page draws no frame, so the time she was away is left out by itself.
 * And a device that draws slowly (a weak phone, the software drawing of the walkthrough's runner - a frame a second)
 * shows her the task late and answers her taps late: its long frames are the device's time, not hers, and the doubt is
 * the child's - on such a device this clock runs behind the wall, never ahead of it.
 */

/** ms: the most one frame adds - as long as the game's own longest frame (src/game/loop.ts). */
export const FRAME_MS = 50;

export interface SeenClock {
  /** ms seen so far; never more than the `max` it was made with. */
  ms(): number;
  /** The page was hidden at some moment since the start. */
  away(): boolean;
  /** Ends the count: the frames are asked for no more. */
  stop(): void;
}

/** ms one more frame adds: the time since the frame before, FRAME_MS at most; nothing on a hidden page. */
export const frameMs = (since: number, hidden: boolean) => (hidden ? 0 : Math.max(0, Math.min(since, FRAME_MS)));

/** Counts from now, until `stop()` or `max` ms seen (a task left open for an hour asks for no frame after that). */
export function seenClock(max: number): SeenClock {
  let ms = 0, last = performance.now(), frame = 0, on = true, away = document.hidden;
  const onVis = () => { if (document.hidden) away = true; };
  const tick = () => {
    const now = performance.now();
    ms = Math.min(max, ms + frameMs(now - last, document.hidden));
    last = now;
    frame = on && ms < max ? requestAnimationFrame(tick) : 0;
  };
  document.addEventListener('visibilitychange', onVis);
  frame = requestAnimationFrame(tick);
  return {
    ms: () => Math.min(max, ms + (on ? frameMs(performance.now() - last, document.hidden) : 0)),
    away: () => away,
    stop() {
      if (!on) return;
      ms = Math.min(max, ms + frameMs(performance.now() - last, document.hidden));
      on = false; if (frame) cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
