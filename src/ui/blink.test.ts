// @vitest-environment happy-dom
/** «Заплющ очі» (./blink.ts): dims for the time asked, then not; called again, starts again. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blink, blinkState, releaseBlink } from './blink';

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; blinkState.hold = false; blinkState.on = false; });

describe('the soft dim of «заплющ очі»', () => {
  it('on for the time asked, nothing to press; then off; again - from the start', () => {
    vi.useFakeTimers();
    blink(1200);
    const el = document.getElementById('blink')!;
    expect([el.classList.contains('on'), blinkState.on, el.style.animationDuration, el.childElementCount]).toEqual([true, true, '1200ms', 0]);
    vi.advanceTimersByTime(800);
    blink(1200);
    vi.advanceTimersByTime(800);
    expect(blinkState.on).toBe(true);                  // started again: not over at the first one's end
    vi.advanceTimersByTime(500);
    expect([el.classList.contains('on'), blinkState.on]).toEqual([false, false]);
    expect(document.querySelectorAll('#blink')).toHaveLength(1);
  });

  it('held for a picture of the walkthrough: it stands at its middle past its time, until let go', () => {
    vi.useFakeTimers();
    blinkState.hold = true;
    blink(1200);
    const el = document.getElementById('blink')!;
    vi.advanceTimersByTime(5000);
    expect([el.classList.contains('held'), el.classList.contains('on'), blinkState.on]).toEqual([true, false, true]);
    releaseBlink();
    expect([el.classList.contains('held'), blinkState.on, blinkState.hold]).toEqual([false, false, false]);
    // the next one dims as ever
    blink(1200);
    expect(el.classList.contains('on')).toBe(true);
    vi.advanceTimersByTime(1300);
    expect(blinkState.on).toBe(false);
  });
});
