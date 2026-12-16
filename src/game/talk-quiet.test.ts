import { describe, expect, it } from 'vitest';
import { QUIET_MAX_MS, createTalkQuiet } from './talk-quiet';

describe('the talk button while the resident talked to is heard (src/game/talk-quiet.ts)', () => {
  it('held back while a line sounds once she is free, back once it ends', () => {
    const q = createTalkQuiet();
    expect(q.hides(true, true, true, 0)).toBe(false);          // no talk was pressed: nothing is held
    q.arm();
    expect(q.hides(true, false, true, 10)).toBe(false);        // in the scene: the controls are taken anyway
    expect(q.hides(true, true, true, 100)).toBe(true);         // free, the last words sound
    expect(q.hides(true, true, true, 1500)).toBe(true);
    expect(q.hides(true, true, false, 1600)).toBe(false);      // it ended
  });
  it('never longer than QUIET_MAX_MS from the first line heard free, gaps between lines included; then for good', () => {
    const q = createTalkQuiet(); q.arm();
    expect(q.hides(true, true, true, 1000)).toBe(true);
    expect(q.hides(true, true, false, 2000)).toBe(false);      // a gap between two lines
    expect(q.hides(true, true, true, 1000 + QUIET_MAX_MS - 1)).toBe(true);   // the next line: the same window
    expect(q.hides(true, true, true, 1000 + QUIET_MAX_MS)).toBe(false);
    expect(q.hides(true, true, true, 1000 + QUIET_MAX_MS + 10)).toBe(false); // closed: the button stays
  });
  it('a task that ends gives the button at once and no later line takes it away; a new press opens a new window', () => {
    const q = createTalkQuiet(); q.arm();
    expect(q.hides(true, true, true, 0)).toBe(true);
    q.release();                                               // ✕ or solved
    expect(q.hides(true, true, true, 100)).toBe(false);
    expect(q.hides(true, true, false, 200)).toBe(false);
    expect(q.hides(true, true, true, 300)).toBe(false);        // the resident's words after the task
    q.arm();
    expect(q.hides(true, true, true, 400)).toBe(true);
  });
  it('walking out of its reach closes the window', () => {
    const q = createTalkQuiet(); q.arm();
    expect(q.hides(false, true, true, 0)).toBe(false);
    expect(q.hides(true, true, true, 10)).toBe(false);
  });
});
