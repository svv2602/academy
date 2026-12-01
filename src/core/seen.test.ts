// @vitest-environment happy-dom
/** The time a task was seen (src/core/seen.ts): ticks of a quarter of a second, a late one counted as a frame, a hidden page not at all. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FRAME_MS, TICK_MS, seenClock, seenMs } from './seen';

let hidden = false;
const hide = (now: boolean) => { hidden = now; document.dispatchEvent(new Event('visibilitychange')); };
beforeEach(() => { vi.useFakeTimers(); hidden = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('the time a task was seen', () => {
  it('a stretch counts whole while a tick could come in it in time - a quarter of a second and a frame; a longer one counts as one frame', () => {
    expect([TICK_MS, FRAME_MS]).toEqual([250, 50]);
    expect([seenMs(0), seenMs(16), seenMs(250), seenMs(300)]).toEqual([0, 16, 250, 300]);
    expect([seenMs(301), seenMs(1000), seenMs(60_000)]).toEqual([50, 50, 50]);
    expect(seenMs(-5)).toBe(0);
  });

  it('counts as the wall clock where the ticks come in time', () => {
    const c = seenClock(120_000);
    vi.advanceTimersByTime(3000);
    expect(c.ms()).toBeGreaterThanOrEqual(2950);
    expect(c.ms()).toBeLessThanOrEqual(3050);
    expect(c.away()).toBe(false);
    c.stop();
  });

  it('leaves out the time the page was hidden, and says that it was', () => {
    const c = seenClock(120_000);
    vi.advanceTimersByTime(3000);
    hide(true);
    vi.advanceTimersByTime(60_000);
    expect(c.ms()).toBeLessThanOrEqual(3050);
    hide(false);
    vi.advanceTimersByTime(2000);
    expect(c.ms()).toBeGreaterThanOrEqual(4900);
    expect(c.ms()).toBeLessThanOrEqual(5100);
    expect(c.away()).toBe(true);
    c.stop();
  });

  it('a page hidden from the start is away at once, and no tick is asked for until it is seen', () => {
    hidden = true;
    const c = seenClock(1000);
    expect(c.away()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(c.ms()).toBe(0);
    hide(false);
    vi.advanceTimersByTime(500);
    expect(c.ms()).toBe(500);
    c.stop();
  });

  it('stopped while the page is hidden: the time she was away is not added at the end', () => {
    const c = seenClock(120_000);
    vi.advanceTimersByTime(2000);
    hide(true);
    vi.advanceTimersByTime(10_000);
    c.stop();
    expect(c.ms()).toBe(2000);
  });

  it('a device that draws a frame a second: every tick comes a second late and counts 50 ms - its clock runs behind the wall, never ahead', () => {
    // ticks by hand, as a thread busy drawing gives them: the timers of the test are not asked
    const ticks: (() => void)[] = [];
    vi.stubGlobal('setTimeout', (fn: () => void) => { ticks.push(fn); return ticks.length; });
    vi.stubGlobal('clearTimeout', () => {});
    const c = seenClock(120_000);
    for (let i = 0; i < 40; i++) { vi.advanceTimersByTime(1000); ticks.shift()!(); }
    expect(c.ms()).toBe(40 * FRAME_MS);
    c.stop();
    vi.unstubAllGlobals();
  });

  it('asks for no tick while the page is hidden, however long', () => {
    const c = seenClock(120_000);
    vi.advanceTimersByTime(1000);
    hide(true);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60 * 60 * 1000);
    hide(false);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(c.ms()).toBe(2000);
    c.stop();
  });

  it('stops at its ceiling and asks for no frame after it: a task left open for an hour costs nothing', () => {
    const c = seenClock(120_000);
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(c.ms()).toBe(120_000);
    expect(vi.getTimerCount()).toBe(0);
    c.stop();
  });

  it('stopped, it keeps its time and asks for no frame', () => {
    const c = seenClock(120_000);
    vi.advanceTimersByTime(2000);
    c.stop();
    const at = c.ms();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    hide(true);
    expect(c.ms()).toBe(at);
    expect(c.away()).toBe(false);
    c.stop();
  });
});
