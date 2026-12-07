/** The times of the frames (./frame-times.ts): what a block of them was - over 60 ms, the longest and when, the median. */
import { beforeEach, describe, expect, it } from 'vitest';
import { JANK_MS, RING, frameTimes } from './frame-times';

describe('the times of the frames', () => {
  beforeEach(() => frameTimes.reset());
  it('counts the frames over JANK_MS, the longest and when it came, the median', () => {
    for (let i = 0; i < 100; i++) frameTimes.push(i === 50 ? 250 : i % 10 === 0 ? JANK_MS + 1 : 16);
    expect(frameTimes.since(0)).toEqual({ n: 100, over: 10, longest: 250, at: Math.round((49 * 16 + 5 * (JANK_MS + 1 - 16)) / 100) / 10, median: 16 });
  });
  it('from a count on: only the frames after it; nothing - zeros', () => {
    for (let i = 0; i < 10; i++) frameTimes.push(100);
    const from = frameTimes.count;
    for (let i = 0; i < 5; i++) frameTimes.push(16);
    expect(frameTimes.since(from)).toMatchObject({ n: 5, over: 0, longest: 16 });
    expect(frameTimes.since(frameTimes.count).n).toBe(0);
  });
  it('a count from before a reload (higher than now): all of this page\'s', () => {
    for (let i = 0; i < 3; i++) frameTimes.push(20);
    expect(frameTimes.since(999).n).toBe(3);
  });
  it('keeps the last RING frames only', () => {
    for (let i = 0; i < RING + 500; i++) frameTimes.push(i < 500 ? 200 : 16);
    expect(frameTimes.since(0)).toMatchObject({ n: RING, over: 0 });
  });
});
