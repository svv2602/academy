// @vitest-environment happy-dom
/** The time a task was seen (src/core/seen.ts): the frames drawn, a long one counted short, a hidden page not at all. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FRAME_MS, frameMs, seenClock } from './seen';

let hidden = false;
const hide = (now: boolean) => { hidden = now; document.dispatchEvent(new Event('visibilitychange')); };
beforeEach(() => { vi.useFakeTimers(); hidden = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('the time a task was seen', () => {
  it('a frame adds the time since the one before, 50 ms at most; nothing on a hidden page', () => {
    expect(FRAME_MS).toBe(50);
    expect([frameMs(16, false), frameMs(50, false), frameMs(51, false), frameMs(1000, false), frameMs(60_000, false)]).toEqual([16, 50, 50, 50, 50]);
    expect([frameMs(16, true), frameMs(1000, true)]).toEqual([0, 0]);
    expect(frameMs(-5, false)).toBe(0);
  });

  it('counts the frames drawn: as the wall clock where they come one after another', () => {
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

  it('a page hidden from the start is away at once', () => {
    hidden = true;
    const c = seenClock(1000);
    expect(c.away()).toBe(true);
    c.stop();
  });

  it('a device that draws a frame a second: each counts 50 ms - its clock runs behind the wall, never ahead', () => {
    // frames by hand: the browser's own are not asked for
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => { frames.push(fn); return frames.length; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const c = seenClock(120_000);
    for (let i = 0; i < 40; i++) { vi.advanceTimersByTime(1000); frames.shift()!(); }
    expect(c.ms()).toBe(40 * FRAME_MS);
    c.stop();
    vi.unstubAllGlobals();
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
