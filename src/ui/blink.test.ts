// @vitest-environment happy-dom
/** «Заплющ очі» (./blink.ts): dims for the time asked, then not; called again, starts again. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blink, blinkState } from './blink';

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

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
});
