import { describe, expect, it } from 'vitest';
import { QUIET_MAX_MS, createTalkQuiet } from './talk-quiet';

describe('the talk button while the resident talked to is heard (src/game/talk-quiet.ts)', () => {
  it('held back while a line sounds, back once it ends', () => {
    const q = createTalkQuiet();
    expect(q.hides(true, false, 0)).toBe(false);          // nothing sounds: the button is there
    expect(q.hides(true, true, 100)).toBe(true);          // the hello sounds
    expect(q.hides(true, true, 1500)).toBe(true);
    expect(q.hides(true, false, 1600)).toBe(false);       // it ended
  });
  it('not for a resident not talked to, and never longer than QUIET_MAX_MS after she was free in the line', () => {
    const q = createTalkQuiet();
    expect(q.hides(false, true, 0)).toBe(false);          // the speech is of someone else
    expect(q.hides(true, true, 1000)).toBe(true);
    expect(q.hides(true, true, 1000 + QUIET_MAX_MS - 1)).toBe(true);
    expect(q.hides(true, true, 1000 + QUIET_MAX_MS)).toBe(false);   // a long speech: the button is back
    expect(q.hides(true, true, 1000 + QUIET_MAX_MS + 5000)).toBe(false);
  });
  it('a new line has a new wait', () => {
    const q = createTalkQuiet();
    q.hides(true, true, 0); expect(q.hides(true, true, QUIET_MAX_MS)).toBe(false);
    expect(q.hides(true, false, 5000)).toBe(false);
    expect(q.hides(true, true, 6000)).toBe(true);
  });
  it('a task that ends gives the button at once, even while the resident is still heard; the next line holds it again', () => {
    const q = createTalkQuiet();
    expect(q.hides(true, true, 0)).toBe(true);
    q.release();                                           // ✕ or solved
    expect(q.hides(true, true, 100)).toBe(false);
    expect(q.hides(true, true, 2000)).toBe(false);         // the speech goes on, the button stays
    expect(q.hides(true, false, 2500)).toBe(false);        // it ended
    expect(q.hides(true, true, 3000)).toBe(true);          // a new line: held anew
  });
});
